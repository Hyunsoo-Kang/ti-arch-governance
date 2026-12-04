#!/usr/bin/env node
// 마이그레이션 규칙(둘 이상이 함께 작업할 때 운영 DB와 어긋나지 않게):
//  1. 기준 브랜치(기본 origin/main)에 이미 있는 마이그레이션은 고치거나 지우거나 이름을 바꾸지 않는다 — 운영에 적용됐을 수 있다
//  2. 폴더 이름은 NNNN_snake_case, 번호는 겹치지 않는다
//  3. 새 마이그레이션 번호는 기준 브랜치의 마지막 번호보다 커야 한다 — 다른 사람 것이 먼저 들어왔으면 rebase 뒤 번호를 올린다
// 스키마와 마이그레이션이 어긋나는지(drift)는 CI의 prisma migrate diff가 따로 본다.
import { execFileSync } from 'node:child_process'
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const DIR = 'apps/api/prisma/migrations'
const NAME = /^(\d{4})_[a-z0-9_]+$/
const base = process.env.MIGRATION_BASE ?? 'origin/main'
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()

const folders = (names) => names.filter((n) => n !== 'migration_lock.toml')
const local = folders(readdirSync(DIR).filter((n) => statSync(join(DIR, n)).isDirectory()))
let baseNames
try {
  baseNames = folders(git('ls-tree', '--name-only', `${base}:${DIR}`).split('\n').filter(Boolean))
} catch {
  console.error(`기준 ${base}를 읽을 수 없습니다 — git fetch origin main 뒤 다시 실행하세요`)
  process.exit(2)
}

const errors = []
const inBase = new Set(baseNames)

for (const line of git('diff', '--name-status', `${base}...HEAD`, '--', DIR).split('\n').filter(Boolean)) {
  const [status, ...paths] = line.split('\t')
  for (const path of paths) {
    const folder = path.slice(DIR.length + 1).split('/')[0]
    if (inBase.has(folder) && status !== 'A')
      errors.push(
        `${folder}: ${base}에 이미 있는 마이그레이션을 바꿨습니다(${status}) — 되돌리고 새 마이그레이션을 만드세요`,
      )
  }
}

const seen = new Map()
for (const name of local) {
  const m = NAME.exec(name)
  if (!m) {
    errors.push(`${name}: 이름은 NNNN_snake_case여야 합니다`)
    continue
  }
  // 이미 기준 브랜치에 같이 들어간 중복(규칙 도입 전 0034 두 개)은 운영에 적용됐을 수 있어 그대로 둔다
  if (seen.has(m[1]) && !(inBase.has(name) && inBase.has(seen.get(m[1]))))
    errors.push(`${name}: 번호 ${m[1]}이 ${seen.get(m[1])}와 겹칩니다`)
  seen.set(m[1], name)
}

const baseMax = Math.max(0, ...baseNames.map((n) => Number(NAME.exec(n)?.[1] ?? 0)))
for (const name of local.filter((n) => !inBase.has(n))) {
  const no = Number(NAME.exec(name)?.[1] ?? 0)
  if (no <= baseMax)
    errors.push(
      `${name}: ${base}의 마지막 번호(${String(baseMax).padStart(4, '0')})보다 커야 합니다 — rebase 뒤 폴더 번호를 올리세요`,
    )
}

for (const name of baseNames.filter((n) => !local.includes(n)))
  errors.push(`${name}: ${base}에 있는 마이그레이션이 이 브랜치에 없습니다 — rebase 하세요`)

if (errors.length > 0) {
  console.error(`마이그레이션 규칙 위반 ${errors.length}건\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
console.log(
  `마이그레이션 규칙 통과(기준 ${base}, 마지막 ${String(baseMax).padStart(4, '0')}, 새로 ${local.length - baseNames.length}개)`,
)
