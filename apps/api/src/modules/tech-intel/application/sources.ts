import { Injectable } from '@nestjs/common'
import { defaultFetcher } from '../../../shared/http/fetcher.js'
import { type EolProductRef, type ReleaseCycle, type Severity, severityOf } from '../domain/intel.js'

const TIMEOUT_MS = 15_000
const EOL_API = 'https://endoflife.date/api/v1'
const OSV_API = 'https://api.osv.dev/v1'

async function getJson(url: string, init?: { method: string; body: string }): Promise<unknown> {
  const headers: Record<string, string> = {
    accept: 'application/json',
    'user-agent': 'ti-arch-governance/tech-intel',
    ...(init ? { 'content-type': 'application/json' } : {}),
  }
  const res = await defaultFetcher(url, {
    method: init?.method ?? 'GET',
    headers,
    ...(init ? { body: init.body } : {}),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`)
  return res.json()
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null)
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

export interface EolProductDetail {
  cycles: ReleaseCycle[]
  identifiers: { type: string; id: string }[]
}

export interface OsvVulnerability {
  id: string
  cve: string | null
  severity: Severity | null
  summary: string
  publishedAt: string | null
}

/** endoflife.date(공식 릴리스·지원 종료)와 OSV.dev(알려진 취약점). 둘 다 공개 API, 키 없음 */
@Injectable()
export class IntelSources {
  async eolProducts(): Promise<EolProductRef[]> {
    const body = obj(await getJson(`${EOL_API}/products/`))
    return arr(body['result']).flatMap((raw) => {
      const p = obj(raw)
      const name = str(p['name'])
      return name
        ? [{ name, label: str(p['label']) ?? name, aliases: arr(p['aliases']).flatMap((a) => str(a) ?? []) }]
        : []
    })
  }

  async eolProduct(slug: string): Promise<EolProductDetail> {
    const result = obj(obj(await getJson(`${EOL_API}/products/${encodeURIComponent(slug)}/`))['result'])
    const cycles = arr(result['releases']).flatMap((raw): ReleaseCycle[] => {
      const r = obj(raw)
      const name = str(r['name'])
      if (!name) return []
      const latest = obj(r['latest'])
      const latestName = str(latest['name'])
      return [
        {
          name,
          releaseDate: str(r['releaseDate']),
          eolFrom: str(r['eolFrom']),
          isEol: r['isEol'] === true,
          isLts: r['isLts'] === true,
          latest: latestName ? { name: latestName, date: str(latest['date']) } : null,
        },
      ]
    })
    const identifiers = arr(result['identifiers']).flatMap((raw) => {
      const i = obj(raw)
      const type = str(i['type'])
      const id = str(i['id'])
      return type && id ? [{ type, id }] : []
    })
    return { cycles, identifiers }
  }

  /** 그 패키지의 그 버전에 해당하는 취약점(OSV가 버전 범위로 가려 준다) */
  async vulnerabilities(purl: string, version: string): Promise<OsvVulnerability[]> {
    const body = obj(
      await getJson(`${OSV_API}/query`, {
        method: 'POST',
        body: JSON.stringify({ package: { purl }, version }),
      }),
    )
    return arr(body['vulns']).flatMap((raw): OsvVulnerability[] => {
      const v = obj(raw)
      const id = str(v['id'])
      if (!id) return []
      const aliases = arr(v['aliases']).flatMap((a) => str(a) ?? [])
      const summary = str(v['summary']) ?? str(v['details'])?.split('\n')[0] ?? id
      return [
        {
          id,
          cve: aliases.find((a) => a.startsWith('CVE-')) ?? (id.startsWith('CVE-') ? id : null),
          severity: severityOf(obj(v['database_specific'])['severity']),
          summary: summary.slice(0, 300),
          publishedAt: str(v['published']),
        },
      ]
    })
  }
}
