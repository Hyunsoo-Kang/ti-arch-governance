/**
 * 054 제안 본문 토큰(`⟦ADR-0002@v1⟧`·`⟦RFP p.3⟧`·`⟦가정 A-1⟧`·055 `⟦확인 Q-1⟧`)을 마크다운 링크로 바꿔
 * 렌더러가 칩으로 그리게 한다. 링크 주소는 `#tok=` + 인코딩한 토큰 안쪽 글이라 바깥으로 새지 않는다.
 */

const TOKEN = /⟦([^⟦⟧]*)⟧/g
export const TOKEN_HREF = '#tok='

export type ProposalToken =
  | { kind: 'citation'; ref: string; label: string }
  | { kind: 'rfp'; page: number; label: string }
  | { kind: 'assumption'; key: string; label: string }
  | { kind: 'answer'; key: string; label: string }

export function classifyToken(inner: string): ProposalToken {
  const value = inner.trim()
  const rfp = /^RFP p\.(\d{1,4})$/.exec(value)
  if (rfp) return { kind: 'rfp', page: Number(rfp[1]), label: `RFP p.${rfp[1]}` }
  const assumption = /^가정 (A-\d{1,2})$/.exec(value)
  if (assumption?.[1]) return { kind: 'assumption', key: assumption[1], label: assumption[1] }
  // 055 고객 답: ⟦확인 Q-1⟧
  const answer = /^확인 (Q-\d{1,2})$/.exec(value)
  if (answer?.[1]) return { kind: 'answer', key: answer[1], label: `${answer[1]} ✓` }
  return { kind: 'citation', ref: value, label: value.replace(/@v\d+/, '') }
}

/** 본문 → 칩 링크가 든 마크다운. 코드 블록 안의 토큰은 그대로 둔다 */
export function withTokenLinks(markdown: string): string {
  return markdown
    .split(/(```[\s\S]*?```)/g)
    .map((part) =>
      part.startsWith('```')
        ? part
        : part.replace(TOKEN, (_, inner: string) => {
            const token = classifyToken(inner)
            return ` [${token.label}](${TOKEN_HREF}${encodeURIComponent(inner.trim())})`
          }),
    )
    .join('')
}

export function tokenOfHref(href: string | undefined): ProposalToken | null {
  if (!href?.startsWith(TOKEN_HREF)) return null
  try {
    return classifyToken(decodeURIComponent(href.slice(TOKEN_HREF.length)))
  } catch {
    return null
  }
}
