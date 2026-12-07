import { resetCodes, withDb } from './dev-tools.js'

const prefix = process.argv[2] ?? 'e2e-'
const consumedOnly = process.argv.includes('--consumed')
void withDb(async (db) => {
  const count = await resetCodes(db, prefix, consumedOnly)
  if (!consumedOnly) console.log(`${prefix}* 인증 코드 ${count}건 삭제`)
})
