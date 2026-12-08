import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import ko from '@/messages/ko.json'

const API_SRC = resolve(__dirname, '../../../../api/src')

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts') ? [path] : []
  })
}

/** API가 감사 기록에 남기는 동작(`action: 'x.y'` 또는 `record('x.y', …)`, 삼항식 포함) */
function recordedActions(): string[] {
  const found = new Set<string>()
  for (const file of sources(API_SRC)) {
    const text = readFileSync(file, 'utf8')
    for (const [, expr = ''] of text.matchAll(/(?:action:|\brecord\()\s*([^,\n]+)/g))
      for (const [, action = ''] of expr.matchAll(/'([a-z_]+\.[a-z_]+)'/g)) found.add(action)
  }
  return [...found].sort()
}

describe('감사 기록 동작 이름', () => {
  it('API가 남기는 동작은 모두 화면 이름이 있다(없으면 영문 코드가 그대로 보인다)', () => {
    const labels = ko.audit.actions as Record<string, string>
    const actions = recordedActions()
    expect(actions.length).toBeGreaterThan(50)
    expect(actions.filter((a) => !(a.replaceAll('.', '_') in labels))).toEqual([])
  })
})
