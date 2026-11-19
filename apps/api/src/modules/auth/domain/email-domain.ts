const EMAIL_PATTERN = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase()
}

export function emailDomain(email: string): string | null {
  const match = EMAIL_PATTERN.exec(normalizeEmail(email))
  return match?.[1] ?? null
}

export function isCompanyEmail(email: string, allowedDomains: readonly string[]): boolean {
  const domain = emailDomain(email)
  return domain !== null && allowedDomains.includes(domain)
}
