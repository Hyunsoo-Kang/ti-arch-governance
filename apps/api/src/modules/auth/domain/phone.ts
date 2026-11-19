const KOREAN_MOBILE = /^01[016789]\d{7,8}$/

export function normalizeKoreanMobile(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, '')
  const local = digits.startsWith('+82')
    ? `0${digits.slice(3)}`
    : digits.startsWith('82')
      ? `0${digits.slice(2)}`
      : digits
  if (!KOREAN_MOBILE.test(local)) return null
  return `+82${local.slice(1)}`
}

export function maskPhone(e164: string): string {
  const local = e164.startsWith('+82') ? `0${e164.slice(3)}` : e164
  return `${local.slice(0, 3)}-****-${local.slice(-4)}`
}

export function maskFromLast4(last4: string): string {
  return `010-****-${last4}`
}
