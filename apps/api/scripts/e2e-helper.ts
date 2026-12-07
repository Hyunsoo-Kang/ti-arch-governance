// E2E 보조 프로세스. Playwright 워커가 하나씩 띄워 두고 표준 입력으로 한 줄짜리 JSON 요청을 보낸다.
// 요청마다 pnpm·node를 새로 띄우지 않고(호출당 약 1초) DB 연결 하나로 처리한다. 동작은 dev:* 스크립트와 같은 dev-tools.ts.
// 요청: {"id":1,"op":"user","args":["a@b.c","이름","DTI","010-1234-5678"]}
// 응답: {"id":1,"ok":true,"result":...} 또는 {"id":1,"ok":false,"error":"..."}
// 표준 입력이 닫히면(워커 종료) 연결을 닫고 끝난다.
import { createInterface } from 'node:readline'
import {
  assertNotProduction,
  type Db,
  grant,
  lastMail,
  lastSms,
  openDb,
  resetCodes,
  upsertUser,
} from './dev-tools.js'

type Request = { id: number; op: string; args: string[] }

const ops: Record<string, (db: Db, args: string[]) => Promise<unknown>> = {
  user: (db, [email = '', name, teamCode, phone]) => upsertUser(db, email, name, teamCode, phone),
  grant: (db, args) => grant(db, args),
  resetCodes: (db, [prefix = 'e2e-', consumed]) => resetCodes(db, prefix, consumed === 'consumed'),
  lastMail: (db, [to = '']) => lastMail(db, to),
  lastSms: (db, [phone = '']) => lastSms(db, phone),
}

async function handle(db: Db, line: string): Promise<string> {
  let id = 0
  try {
    const request = JSON.parse(line) as Request
    id = request.id
    const op = ops[request.op]
    if (!op) throw new Error(`모르는 요청: ${request.op}`)
    return JSON.stringify({ id, ok: true, result: (await op(db, request.args)) ?? null })
  } catch (error) {
    return JSON.stringify({ id, ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}

async function main(): Promise<void> {
  assertNotProduction()
  const db = openDb()
  const pending = new Set<Promise<void>>()
  try {
    for await (const line of createInterface({ input: process.stdin })) {
      if (!line.trim()) continue
      const job = handle(db, line).then((reply) => {
        process.stdout.write(`${reply}\n`)
      })
      pending.add(job)
      void job.finally(() => pending.delete(job))
    }
    await Promise.all(pending)
  } finally {
    await db.$disconnect()
  }
}

void main()
