/** 요구사항·추출 텍스트의 개인정보 가림(007 research R8, FR-011). 결정적 규칙만 쓴다(AI로 판별하지 않음) */

export type RedactionKind = 'phone' | 'email' | 'rrn' | 'card' | 'account'
export type Redactions = Record<RedactionKind, number>

const LABEL: Record<RedactionKind, string> = {
  phone: '전화',
  email: '이메일',
  rrn: '주민번호',
  card: '카드',
  account: '계좌',
}

export const emptyRedactions = (): Redactions => ({ phone: 0, email: 0, rrn: 0, card: 0, account: 0 })

export const totalRedactions = (r: Redactions): number => Object.values(r).reduce((a, b) => a + b, 0)

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
// 주민·외국인등록번호: 생년월일(월 01~12, 일 01~31) + 성별 자리 1~8 + 6자리
const RRN = /(?<!\d)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[- ]?[1-8]\d{6}(?!\d)/g
// 카드: 13~19자리(공백·하이픈 허용), Luhn 통과만
const CARD = /(?<![\d-])\d(?:[ -]?\d){12,18}(?![\d-])/g
// 계좌: 은행·계좌 낱말 가까이(15자 안)의 숫자·하이픈 10~16자리
const ACCOUNT = /((?:계좌|은행|입금|송금|account|bank)[^\d\n]{0,15})(\d(?:-?\d){9,15})(?![\d-])/gi
// 전화: 휴대폰 01x, 지역번호 02·0[3-6][1-5], 대표번호 070·080, 국제 +82
const PHONE =
  /(?<![\d-])(?:\+82[- ]?(?:10|2|[3-6][1-5]|70)|01[016789]|02|0[3-6][1-5]|0[78]0)[- ]?\d{3,4}[- ]?\d{4}(?![\d-])/g

function luhn(digits: string): boolean {
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
  }
  return sum % 10 === 0
}

const mark = (kind: RedactionKind) => `[가림:${LABEL[kind]}]`

/** 가린 텍스트와 종류별 개수. 원문은 돌려주지 않는다 */
export function redact(text: string): { text: string; redactions: Redactions } {
  const counts = emptyRedactions()
  let out = text.replace(EMAIL, () => {
    counts.email++
    return mark('email')
  })
  out = out.replace(RRN, () => {
    counts.rrn++
    return mark('rrn')
  })
  out = out.replace(CARD, (match) => {
    const digits = match.replace(/\D/g, '')
    if (digits.length < 13 || !luhn(digits)) return match
    counts.card++
    return mark('card')
  })
  out = out.replace(ACCOUNT, (_match, lead: string) => {
    counts.account++
    return `${lead}${mark('account')}`
  })
  out = out.replace(PHONE, () => {
    counts.phone++
    return mark('phone')
  })
  return { text: out, redactions: counts }
}

export function addRedactions(a: Redactions, b: Redactions): Redactions {
  return {
    phone: a.phone + b.phone,
    email: a.email + b.email,
    rrn: a.rrn + b.rrn,
    card: a.card + b.card,
    account: a.account + b.account,
  }
}

/** 글·객체·배열 안의 모든 문자열을 가린다(011 판정 전송 전). 키는 그대로 둔다(답의 이름·보기 이름) */
export function redactDeep<T>(value: T): { value: T; redactions: Redactions } {
  let counts = emptyRedactions()
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') {
      const r = redact(v)
      counts = addRedactions(counts, r.redactions)
      return r.text
    }
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object')
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]))
    return v
  }
  return { value: walk(value) as T, redactions: counts }
}
