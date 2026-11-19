const KST = 'Asia/Seoul'

const dateTimeFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: KST,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: KST,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function parts(format: Intl.DateTimeFormat, value: Date): Record<string, string> {
  return Object.fromEntries(format.formatToParts(value).map((p) => [p.type, p.value]))
}

export function formatKstDateTime(iso: string | Date): string {
  const p = parts(dateTimeFormat, new Date(iso))
  return `${p['year']}-${p['month']}-${p['day']} ${p['hour']}:${p['minute']}`
}

export function formatKstDate(iso: string | Date): string {
  const p = parts(dateFormat, new Date(iso))
  return `${p['year']}-${p['month']}-${p['day']}`
}
