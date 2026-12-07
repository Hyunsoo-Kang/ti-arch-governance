import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { Provider } from '../domain/provider.js'
import { cleanSamples, type Samples } from '../domain/samples.js'

const ROW = 1
/** 모델에 보여 줄 재료 수(종류마다) — 예시가 실제 이름을 쓰게 할 만큼만 */
const TAKE = { technologies: 25, projects: 10, systems: 10 } as const

export interface SamplePool {
  samples: Samples
  generatedAt: Date | null
}

/**
 * 예시 문장 재료: 누구에게나 보이는 이름(부문·기술·프로젝트·시스템)만. 산출물 제목·본문·사람은 보내지 않는다 —
 * 예시는 모든 사용자에게 같은 것이 보이므로. 외부 전송이 막힌 부문의 것은 뺀다
 */
export interface SampleMaterial {
  divisions: string[]
  technologies: string[]
  projects: string[]
  systems: string[]
}

/** 매번 같은 재료가 앞에 오지 않게 섞는다 */
function shuffle<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const a = out[i] as T
    out[i] = out[j] as T
    out[j] = a
  }
  return out
}

@Injectable()
export class SampleStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async read(): Promise<SamplePool> {
    const row = await this.db.client.aiSamplePool.findUnique({ where: { id: ROW } })
    return { samples: cleanSamples(row?.samples ?? null), generatedAt: row?.generatedAt ?? null }
  }

  async save(samples: Samples, by: { provider: Provider; model: string }, at: Date): Promise<void> {
    const data = { samples: samples as unknown as Prisma.InputJsonValue, ...by, generatedAt: at }
    await this.db.client.aiSamplePool.upsert({
      where: { id: ROW },
      update: data,
      create: { id: ROW, ...data },
    })
  }

  async material(blocked: (divisionCodes: string[]) => boolean): Promise<SampleMaterial> {
    const client = this.db.client
    const [divisions, technologies, projects, systems] = await Promise.all([
      client.division.findMany({ select: { code: true, name: true } }),
      client.technology.findMany({ where: { active: true }, select: { name: true }, take: 200 }),
      client.project.findMany({
        where: { status: 'active' },
        select: { name: true, division: { select: { code: true } } },
        take: 200,
      }),
      client.system.findMany({
        where: { active: true },
        select: { name: true, division: { select: { code: true } } },
        take: 200,
      }),
    ])
    const open = (code: string) => !blocked([code])
    return {
      divisions: divisions.filter((d) => open(d.code)).map((d) => d.name),
      technologies: shuffle(technologies.map((t) => t.name)).slice(0, TAKE.technologies),
      projects: shuffle(projects.filter((p) => open(p.division.code)).map((p) => p.name)).slice(
        0,
        TAKE.projects,
      ),
      systems: shuffle(systems.filter((s) => open(s.division.code)).map((s) => s.name)).slice(
        0,
        TAKE.systems,
      ),
    }
  }
}
