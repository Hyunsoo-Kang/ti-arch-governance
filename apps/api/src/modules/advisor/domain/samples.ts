import { z } from 'zod'

/**
 * 047 AI 예시 문장 묶음. 하루 한 번 실제 데이터(기술·프로젝트·결정 제목)로 만들고, 화면은 볼 때마다 무작위로 고른다.
 * 형식 안내 placeholder(날짜·코드 등)는 여기 없다 — 예시가 바뀌면 오히려 헷갈린다
 */
export const SAMPLE_SLOTS = [
  'chatGeneral',
  'chatArtifact',
  'chatProject',
  'chatSystem',
  'chatAdvice',
  'chatPlaceholder',
  'presalesRequirement',
  'rfpRequirement',
] as const
export type SampleSlot = (typeof SAMPLE_SLOTS)[number]
export type Samples = Record<SampleSlot, string[]>

/** 칸마다 글 길이·개수 */
export const SAMPLE_LIMITS: Record<SampleSlot, { max: number; chars: number }> = {
  chatGeneral: { max: 10, chars: 80 },
  chatArtifact: { max: 6, chars: 80 },
  chatProject: { max: 6, chars: 80 },
  chatSystem: { max: 6, chars: 80 },
  chatAdvice: { max: 6, chars: 80 },
  chatPlaceholder: { max: 6, chars: 40 },
  presalesRequirement: { max: 4, chars: 400 },
  rfpRequirement: { max: 4, chars: 400 },
}

/** 하루가 지나면 새로 만든다(조금 넉넉히 — 매일 배치와 겹치지 않게) */
export const SAMPLE_TTL_MS = 26 * 60 * 60 * 1000

/** 빠진 칸은 빈 칸으로 — 한 칸이 빠졌다고 묶음 전체를 버리지 않는다(화면은 그 칸만 고정 예시) */
const list = (slot: SampleSlot, what: string) =>
  z
    .array(z.string().min(4).max(SAMPLE_LIMITS[slot].chars))
    .max(SAMPLE_LIMITS[slot].max)
    .default([])
    .describe(what)

export const samplesSubmission = z.object({
  chatGeneral: list('chatGeneral', '아무 화면에서 물어볼 만한 예시 질문(실제 기술·부문 이름을 넣어)'),
  chatArtifact: list('chatArtifact', '원칙·ADR·기준선 화면을 보며 "이 결정/원칙"을 가리켜 묻는 질문'),
  chatProject: list('chatProject', '프로젝트 화면을 보며 "이 프로젝트"를 가리켜 묻는 질문'),
  chatSystem: list('chatSystem', '시스템 화면을 보며 "이 시스템"을 가리켜 묻는 질문'),
  chatAdvice: list('chatAdvice', 'AI 권고·사전영업 브리프 결과를 보며 묻는 질문(질문 n번, 방향 B 등)'),
  chatPlaceholder: list('chatPlaceholder', '채팅 입력창 안내 문구(짧게, 질문 예시 한 마디)'),
  presalesRequirement: list('presalesRequirement', '사전영업 미팅 메모 예시(고객 상황·관심사, 2~4줄)'),
  rfpRequirement: list('rfpRequirement', 'RFP 요구사항 발췌 예시(범위·비기능 요구, 2~4줄)'),
})

const empty = (): Samples =>
  Object.fromEntries(SAMPLE_SLOTS.map((s) => [s, [] as string[]])) as unknown as Samples

/** 저장값·제출값을 화면에 줄 모양으로: 앞뒤 공백·중복·한도 밖을 걸러 낸다 */
export function cleanSamples(raw: unknown): Samples {
  const out = empty()
  if (typeof raw !== 'object' || raw === null) return out
  const record = raw as Record<string, unknown>
  for (const slot of SAMPLE_SLOTS) {
    const value = record[slot]
    if (!Array.isArray(value)) continue
    const { max, chars } = SAMPLE_LIMITS[slot]
    const seen = new Set<string>()
    for (const item of value) {
      if (typeof item !== 'string') continue
      const text = item.replace(/[ \t]+/g, ' ').trim()
      if (text.length < 4 || text.length > chars || seen.has(text)) continue
      seen.add(text)
      if (seen.size >= max) break
    }
    out[slot] = [...seen]
  }
  return out
}
