import { lastMail, withDb } from './dev-tools.js'

const to = process.argv[2]
if (!to) throw new Error('사용법: pnpm --filter api mail:last <이메일>')
void withDb(async (db) => console.log(await lastMail(db, to)))
