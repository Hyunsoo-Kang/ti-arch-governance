import { upsertUser, withDb } from './dev-tools.js'

const [email, name, teamCode, phone] = process.argv.slice(2)
if (!email) throw new Error('사용법: pnpm --filter api dev:user <이메일> [이름] [팀코드] [휴대폰]')
void withDb((db) => upsertUser(db, email, name, teamCode, phone))
