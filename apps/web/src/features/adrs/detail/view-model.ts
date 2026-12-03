import type { Schemas } from '@tig/api-client'

type Detail = Schemas['AdrDetailDto']
type Version = Schemas['AdrVersionDto']
type CodeTitle = { code: string; title: string }

export function supersededByOf(version: Version, detail: Detail): CodeTitle | null {
  return version.supersededBy ?? (detail.supersededBy ? { code: detail.supersededBy, title: '' } : null)
}

/** 이 버전이 선언한 대체 + 승인으로 실제 대체된 것(중복 없이) */
export function predecessorsOf(version: Version, detail: Detail): CodeTitle[] {
  return [
    ...version.supersedes.map((s) => ({ code: s.code, title: s.title })),
    ...detail.supersededByOthers,
  ].filter((item, i, all) => all.findIndex((x) => x.code === item.code) === i)
}
