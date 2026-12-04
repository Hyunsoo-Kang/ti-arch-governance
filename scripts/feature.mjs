#!/usr/bin/env node
// 기능 브랜치 번호 규칙(둘 이상이 함께 작업할 때 001, 002, 003… 순서대로, 겹치지 않게):
//   feature/NNN-slug — NNN은 지금까지 쓴 번호(main의 specs/NNN-*, origin의 브랜치)의 다음 번호
//   브랜치마다 specs/NNN-slug/ 폴더를 둔다 — main에 들어가면 그 번호가 영구히 '쓴 번호'로 남는다
//
//   node scripts/feature.mjs new <slug>   origin/main에서 다음 번호 브랜치와 specs 폴더를 만들고 push해 번호를 잡는다
//   node scripts/feature.mjs check        지금 브랜치가 규칙에 맞는지(CI가 push마다 돌린다)
//   node scripts/feature.mjs next         다음 번호만 보인다
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'

/** 규칙 도입 전 번호(NNN-slug 이름, 빈 번호 포함)는 그대로 둔다 */
const LEGACY_MAX = 21
const BRANCH = /^feature\/(\d{3})-([a-z0-9]+(?:-[a-z0-9]+)*)$/
const LEGACY_BRANCH = /^(\d{3})-([a-z0-9]+(?:-[a-z0-9]+)*)$/
const NUMBERED = /^(?:feature\/)?(\d{3})-[a-z0-9-]+$/
const SPEC_DIR = /^(\d{3})-[a-z0-9-]+$/

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const pad = (n) => String(n).padStart(3, '0')
const fail = (message) => {
  console.error(message)
  process.exit(1)
}

function currentBranch() {
  return (
    process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || git('rev-parse', '--abbrev-ref', 'HEAD')
  )
}

/** 쓴 번호: main의 specs 폴더와 origin의 번호 붙은 브랜치(except 브랜치는 뺀다). 번호 → 이름들 */
function usedNumbers(except) {
  const used = new Map()
  const add = (no, name) => used.set(no, [...(used.get(no) ?? []), name])
  for (const dir of git('ls-tree', '--name-only', 'origin/main:specs').split('\n')) {
    const m = SPEC_DIR.exec(dir)
    if (m) add(Number(m[1]), `main specs/${dir}`)
  }
  for (const line of git('ls-remote', '--heads', 'origin').split('\n').filter(Boolean)) {
    const name = line.split('refs/heads/')[1]
    const m = NUMBERED.exec(name ?? '')
    if (m && name !== except) add(Number(m[1]), `origin/${name}`)
  }
  return used
}

const nextNumber = (used) => Math.max(LEGACY_MAX, ...used.keys()) + 1

function check() {
  const branch = currentBranch()
  if (branch === 'main') return console.log('main — 기능 브랜치 규칙 대상 아님')
  const legacy = LEGACY_BRANCH.exec(branch)
  if (legacy && Number(legacy[1]) <= LEGACY_MAX)
    return console.log(`${branch} — 규칙 도입 전 번호(≤${pad(LEGACY_MAX)})라 그대로 둡니다`)
  const m = BRANCH.exec(branch)
  if (!m)
    fail(
      `${branch}: 기능 브랜치 이름은 feature/NNN-slug입니다 — node scripts/feature.mjs new <slug>로 만드세요`,
    )
  const [, no3, slug] = m
  const no = Number(no3)
  const used = usedNumbers(branch)
  const errors = []
  if (no <= LEGACY_MAX) errors.push(`번호는 ${pad(LEGACY_MAX + 1)}부터입니다`)
  const own = `main specs/${no3}-${slug}` // 이미 병합된 자기 브랜치를 다시 push한 경우
  const others = (used.get(no) ?? []).filter((n) => n !== own)
  if (others.length > 0) errors.push(`번호 ${no3}을 이미 씁니다: ${others.join(', ')} — 다음 번호로 바꾸세요`)
  const othersMax = Math.max(LEGACY_MAX, ...[...used.keys()].filter((n) => n !== no))
  if (no > othersMax + 1)
    errors.push(
      `번호를 건너뛰었습니다 — 지금까지 마지막이 ${pad(othersMax)}라 ${pad(othersMax + 1)}이어야 합니다`,
    )
  if (!existsSync(`specs/${no3}-${slug}`))
    errors.push(`specs/${no3}-${slug}/ 폴더가 없습니다(번호를 main에 남기는 자리)`)
  const sameNo = existsSync('specs')
    ? readdirSync('specs').filter((d) => d.startsWith(`${no3}-`) && d !== `${no3}-${slug}`)
    : []
  if (sameNo.length > 0) errors.push(`specs에 같은 번호 폴더가 또 있습니다: ${sameNo.join(', ')}`)
  if (errors.length > 0) fail(`기능 브랜치 규칙 위반(${branch})\n- ${errors.join('\n- ')}`)
  console.log(
    `${branch} — 규칙 통과(다음 새 번호는 ${pad(Math.max(no, nextNumber(usedNumbers(null)) - 1) + 1)})`,
  )
}

function create(slug) {
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    fail('사용법: node scripts/feature.mjs new <slug> (소문자·숫자·하이픈)')
  if (git('status', '--porcelain')) fail('작업 중인 변경이 있습니다 — 커밋하거나 치운 뒤 다시 실행하세요')
  git('fetch', '--prune', 'origin')
  const no3 = pad(nextNumber(usedNumbers(null)))
  const branch = `feature/${no3}-${slug}`
  git('switch', '-c', branch, 'origin/main')
  const dir = `specs/${no3}-${slug}`
  mkdirSync(dir, { recursive: true })
  writeFileSync(`${dir}/spec.md`, `# ${no3} ${slug}\n\n<!-- /speckit-specify로 채운다 -->\n`)
  git('add', dir)
  git('commit', '-m', `docs: ${no3} ${slug} 명세 자리`)
  // push해서 번호를 잡는다 — 동시에 같은 번호를 잡았으면 CI check가 둘 다 알린다
  git('push', '-u', 'origin', branch)
  console.log(`${branch} 를 만들고 push했습니다. 다음: /speckit-specify`)
}

const [command, arg] = process.argv.slice(2)
if (command === 'check') check()
else if (command === 'new') create(arg)
else if (command === 'next') {
  git('fetch', '--prune', 'origin')
  console.log(pad(nextNumber(usedNumbers(null))))
} else fail('사용법: node scripts/feature.mjs <new <slug>|check|next>')
