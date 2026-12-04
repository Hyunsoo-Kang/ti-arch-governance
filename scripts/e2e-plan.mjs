#!/usr/bin/env node
// E2E 실행 계획: 바뀐 파일로 돌릴 spec을 고르고, 걸린 시간으로 샤드에 고르게 나눈다.
//   node scripts/e2e-plan.mjs [--full] [--base origin/main]
// 출력(JSON 한 줄): { "run": bool, "reason": string, "matrix": [{ "shard": 1, "specs": "e2e/a.spec.ts e2e/b.spec.ts" }] }
//   - 화면에 닿지 않는 변경(문서·명세·CI 보조 스크립트)만 있으면 run=false
//   - 영역 화면(apps/web/src/features/<영역>)·API 영역 모듈(apps/api/src/modules/<모듈>)·그 spec만 바뀌면 그 spec + shell
//   - 그 밖(웹 공통·API·패키지·설정·E2E 지원 코드)이 바뀌면 전부
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'

const E2E_DIR = 'apps/web/e2e'
/** 지난 실행에서 잰 spec별 시간(초). 새 spec은 DEFAULT_SECONDS로 본다 — 크게 어긋나면 고친다 */
const SECONDS = {
  'principles.spec.ts': 376,
  'compliance.spec.ts': 186,
  'baselines.spec.ts': 166,
  'a11y.spec.ts': 161,
  'adrs.spec.ts': 126,
  'reviews.spec.ts': 114,
  'advisor.spec.ts': 88,
  'chat.spec.ts': 85,
  'auth.spec.ts': 72,
  'shell.spec.ts': 69,
  'advice-surface.spec.ts': 64,
  'projects.spec.ts': 52,
  'users.spec.ts': 50,
  'audit.spec.ts': 33,
  'taxonomy.spec.ts': 27,
}
const DEFAULT_SECONDS = 90
/** 샤드 하나가 맡을 목표 시간(초)과 최대 샤드 수 */
const TARGET_PER_SHARD = 330
const MAX_SHARDS = 6

/** 웹 영역 폴더 → 그 화면을 지나는 spec */
const AREA_SPECS = {
  adrs: ['adrs'],
  advisor: ['advisor', 'advice-surface'],
  audit: ['audit'],
  auth: ['auth'],
  baselines: ['baselines'],
  chat: ['chat'],
  comments: ['principles', 'adrs'],
  compliance: ['compliance'],
  dashboard: ['shell'],
  inbox: ['shell'],
  principles: ['principles'],
  projects: ['projects'],
  reviews: ['reviews'],
  taxonomy: ['taxonomy'],
  users: ['users'],
}
/** API 영역 모듈 → 그 흐름을 지나는 spec. 공통 커널(artifacts·reviews·auth·inbox·search)·shared는 전부 */
const API_MODULE_SPECS = {
  advisor: ['advisor', 'advice-surface', 'chat'],
  audit: ['audit'],
  baselines: ['baselines'],
  compliance: ['compliance'],
  decisions: ['adrs'],
  'gate-reviews': ['reviews'],
  principles: ['principles'],
  projects: ['projects'],
  taxonomy: ['taxonomy', 'baselines'],
  users: ['users', 'auth'],
}
const ALWAYS = ['shell']

/** 화면 동작에 닿지 않는 변경 */
const IRRELEVANT = [
  /^docs\//,
  /^specs\//,
  /\.md$/,
  /^\.specify\//,
  /^\.claude\//,
  /^\.github\/workflows\/(notify|db-migrate)\.yml$/,
  /^scripts\/(check-migrations|feature|e2e-plan)\.mjs$/,
  /^apps\/api\/test\//,
  /^apps\/api\/scripts\//,
  /\.spec\.tsx?$/, // 단위 시험(E2E spec은 아래에서 먼저 잡는다)
  /^apps\/web\/public\/bot\//,
]

const args = process.argv.slice(2)
const full = args.includes('--full')
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'origin/main'

const allSpecs = readdirSync(E2E_DIR)
  .filter((f) => f.endsWith('.spec.ts'))
  .sort()

function plan() {
  if (full) return { specs: allSpecs, reason: '전체 실행' }
  const changed = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
  const picked = new Set()
  const fullBecause = []
  for (const file of changed) {
    const spec =
      file.startsWith(`${E2E_DIR}/`) && file.endsWith('.spec.ts') ? file.slice(E2E_DIR.length + 1) : null
    if (spec) {
      picked.add(spec)
      continue
    }
    if (IRRELEVANT.some((re) => re.test(file))) continue
    const area = /^apps\/web\/src\/features\/([^/]+)\//.exec(file)?.[1]
    if (area && AREA_SPECS[area]) {
      for (const name of AREA_SPECS[area]) picked.add(`${name}.spec.ts`)
      continue
    }
    const apiModule = /^apps\/api\/src\/modules\/([^/]+)\//.exec(file)?.[1]
    if (apiModule && API_MODULE_SPECS[apiModule]) {
      for (const name of API_MODULE_SPECS[apiModule]) picked.add(`${name}.spec.ts`)
      continue
    }
    fullBecause.push(file)
  }
  if (fullBecause.length > 0)
    return {
      specs: allSpecs,
      reason: `전체 실행 — 공통 변경: ${fullBecause.slice(0, 3).join(', ')}${fullBecause.length > 3 ? ' 외' : ''}`,
    }
  if (picked.size === 0) return { specs: [], reason: '화면에 닿는 변경 없음 — E2E 생략' }
  for (const name of ALWAYS) picked.add(`${name}.spec.ts`)
  const specs = [...picked].filter((s) => allSpecs.includes(s)).sort()
  return { specs, reason: `바뀐 영역만: ${specs.join(', ')}` }
}

/** 오래 걸리는 것부터 가장 한가한 샤드에 넣는다(LPT) */
function shard(specs) {
  const cost = (s) => SECONDS[s] ?? DEFAULT_SECONDS
  const total = specs.reduce((sum, s) => sum + cost(s), 0)
  const count = Math.max(1, Math.min(MAX_SHARDS, Math.ceil(total / TARGET_PER_SHARD), specs.length))
  const shards = Array.from({ length: count }, () => ({ seconds: 0, specs: [] }))
  for (const s of [...specs].sort((a, b) => cost(b) - cost(a))) {
    const lightest = shards.reduce((min, x) => (x.seconds < min.seconds ? x : min))
    lightest.specs.push(s)
    lightest.seconds += cost(s)
  }
  return shards.map((x, i) => ({
    shard: i + 1,
    seconds: x.seconds,
    specs: x.specs.map((s) => `e2e/${s}`).join(' '),
  }))
}

const { specs, reason } = plan()
const matrix = shard(specs)
console.log(JSON.stringify({ run: specs.length > 0, reason, matrix: specs.length > 0 ? matrix : [] }))
