/** 서버 구성 한 줄(구성 요소 하나) */
export interface InstallRow {
  technology: { id: string; name: string }
  version: string
  system: { id: string; name: string; division: { code: string; name: string } }
  /** 그 서버 묶음의 대수 */
  servers: number
  environment: string
}

/** 시스템 하나에 깔린 한 버전 — 서버 묶음 여럿에 깔려 있어도 하나로 */
export interface UsageInstall {
  technologyId: string
  version: string
  system: InstallRow['system']
  servers: number
  /** 운영·스테이징·개발 순 */
  environments: string[]
}

const ENV_ORDER = ['prod', 'stage', 'dev']

/**
 * 049 기술별 사용 현황: 같은 시스템·같은 버전은 한 설치로 묶고 대수를 더한다.
 * 기술은 이름순, 설치는 시스템 이름 → 버전 순
 */
export function groupUsage(rows: readonly InstallRow[]): {
  technology: InstallRow['technology']
  systems: number
  installs: UsageInstall[]
}[] {
  const byTech = new Map<
    string,
    { technology: InstallRow['technology']; installs: Map<string, UsageInstall> }
  >()
  for (const row of rows) {
    const tech = byTech.get(row.technology.id) ?? {
      technology: row.technology,
      installs: new Map<string, UsageInstall>(),
    }
    byTech.set(row.technology.id, tech)
    const key = `${row.system.id}|${row.version}`
    const install: UsageInstall = tech.installs.get(key) ?? {
      technologyId: row.technology.id,
      version: row.version,
      system: row.system,
      servers: 0,
      environments: [],
    }
    install.servers += row.servers
    if (!install.environments.includes(row.environment)) install.environments.push(row.environment)
    tech.installs.set(key, install)
  }
  return [...byTech.values()]
    .map(({ technology, installs }) => {
      const list = [...installs.values()]
        .map((i) => ({
          ...i,
          environments: [...i.environments].sort((a, b) => ENV_ORDER.indexOf(a) - ENV_ORDER.indexOf(b)),
        }))
        .sort(
          (a, b) =>
            a.system.name.localeCompare(b.system.name, 'ko') ||
            a.version.localeCompare(b.version, undefined, { numeric: true }),
        )
      return { technology, systems: new Set(list.map((i) => i.system.id)).size, installs: list }
    })
    .sort((a, b) => a.technology.name.localeCompare(b.technology.name, 'ko'))
}
