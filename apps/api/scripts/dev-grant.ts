import { grant, withDb } from './dev-tools.js'

void withDb((db) => grant(db, process.argv.slice(2)))
