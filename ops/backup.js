import { backup, DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
const target = process.argv[2]
if (!target || existsSync(target)) throw Error('Podaj nową ścieżkę kopii')
const db = new DatabaseSync(process.env.DK_DB || 'dziennik.sqlite', {
  readOnly: true,
})
await backup(db, target)
db.close()
const copy = new DatabaseSync(target, { readOnly: true })
if (copy.prepare('pragma integrity_check').get().integrity_check !== 'ok')
  throw Error('Uszkodzona kopia')
copy.close()
