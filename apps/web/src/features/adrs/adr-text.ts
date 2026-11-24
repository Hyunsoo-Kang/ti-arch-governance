import type { Schemas } from '@tig/api-client'

type Version = Schemas['AdrVersionDto']

/** 비교·인쇄용 글 표현(줄 단위). 버전 비교는 이 글을 줄 단위로 대조한다 */
export function linesText(lines: readonly string[]): string {
  return lines.map((l) => `- ${l}`).join('\n')
}

export function optionsText(
  version: Version,
  labels: { pros: string; cons: string; chosen: string },
): string {
  return version.options
    .map((o) =>
      [
        `${o.no}. ${o.name}${o.no === version.decision?.optionNo ? ` (${labels.chosen})` : ''}`,
        o.description.trim(),
        o.pros.length > 0 ? `${labels.pros}\n${linesText(o.pros)}` : '',
        o.cons.length > 0 ? `${labels.cons}\n${linesText(o.cons)}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n\n')
}

export function decisionText(version: Version): string {
  return version.decision ? `${version.decision.optionName}\n${version.decision.rationale}`.trim() : ''
}

export function consequencesText(
  version: Version,
  labels: { positive: string; negative: string; risks: string },
): string {
  const { positive, negative, risks } = version.consequences
  return [
    positive.length > 0 ? `${labels.positive}\n${linesText(positive)}` : '',
    negative.length > 0 ? `${labels.negative}\n${linesText(negative)}` : '',
    risks.length > 0 ? `${labels.risks}\n${linesText(risks)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
}
