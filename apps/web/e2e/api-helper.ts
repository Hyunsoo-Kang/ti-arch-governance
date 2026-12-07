import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'

/**
 * 워커마다 하나 띄워 두는 API 보조 프로세스(apps/api/scripts/e2e-helper.ts).
 * 사용자 만들기·역할 주기·받은 코드 읽기를 `pnpm --filter api dev:*`와 같은 코드로 하되, 호출마다
 * pnpm·node를 새로 띄우지 않는다(호출당 약 1초 → 수 ms). Playwright가 워커를 끝내면 표준 입력이 닫혀 함께 끝난다.
 */
type Reply = { id: number; ok: boolean; result?: unknown; error?: string }
type Waiter = { resolve: (value: unknown) => void; reject: (error: Error) => void; op: string }

const apiDir = fileURLToPath(new URL('../../api/', import.meta.url))

let child: ChildProcessWithoutNullStreams | null = null
let nextId = 1
const waiting = new Map<number, Waiter>()
let stderr = ''

function failAll(error: Error): void {
  for (const waiter of waiting.values()) waiter.reject(error)
  waiting.clear()
}

function start(): ChildProcessWithoutNullStreams {
  const proc = spawn(
    'node',
    [
      '--import',
      '@swc-node/register/esm-register',
      '--env-file-if-exists=.env.local',
      'scripts/e2e-helper.ts',
    ],
    { cwd: apiDir, stdio: ['pipe', 'pipe', 'pipe'] },
  )
  proc.stderr.on('data', (chunk: Buffer) => {
    stderr = (stderr + chunk.toString()).slice(-4000)
  })
  createInterface({ input: proc.stdout }).on('line', (line) => {
    const reply = JSON.parse(line) as Reply
    const waiter = waiting.get(reply.id)
    if (!waiter) return
    waiting.delete(reply.id)
    if (reply.ok) waiter.resolve(reply.result)
    else waiter.reject(new Error(`API 보조 ${waiter.op}: ${reply.error ?? ''}`))
  })
  proc.on('exit', (code) => {
    child = null
    failAll(new Error(`API 보조 프로세스가 끝났다(code ${code}): ${stderr}`))
  })
  proc.on('error', (error) => {
    child = null
    failAll(error)
  })
  return proc
}

export function apiHelper(op: string, ...args: string[]): Promise<unknown> {
  child ??= start()
  const id = nextId++
  const result = new Promise<unknown>((resolve, reject) => waiting.set(id, { resolve, reject, op }))
  child.stdin.write(`${JSON.stringify({ id, op, args })}\n`)
  return result
}
