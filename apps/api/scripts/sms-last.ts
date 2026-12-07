import { lastSms, withDb } from './dev-tools.js'

void withDb(async (db) => console.log(await lastSms(db, process.argv[2] ?? '')))
