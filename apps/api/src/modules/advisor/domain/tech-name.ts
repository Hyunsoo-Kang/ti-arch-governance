/** 버전처럼 보이는 낱말: 8, 11g, 19c, 3.5, 3.x, v2 */
const VERSION = String.raw`v?\d{1,6}(?:\.(?:\d{1,6}|x)){0,3}[a-z]{0,2}`
const TRAILING = new RegExp(String.raw`^(.+?)\s+(${VERSION})\s*(?:\+|이상|이하|LTS)?$`, 'i')

export const isVersionToken = (token: string): boolean => new RegExp(`^${VERSION}\\+?$`, 'i').test(token)

/**
 * 기술 이름 끝의 버전을 떼어 낸다(047): "Oracle Database 11g" → Oracle Database / 11g, "Kafka 3.5+" → Kafka / 3.5.
 * 버전이 없거나 이름 전체가 숫자뿐이면 version은 null. 카탈로그 이름에 숫자가 들어 있는 경우(Windows Server 2019)는
 * 부르는 쪽이 전체 이름을 먼저 찾아 본다.
 */
export function splitTechVersion(raw: string): { name: string; version: string | null } {
  const text = raw.trim()
  const m = TRAILING.exec(text)
  if (!m?.[1] || !m[2]) return { name: text, version: null }
  return { name: m[1].trim(), version: m[2].replace(/^v/i, '') }
}
