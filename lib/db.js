import { DatabaseSync } from 'node:sqlite'
export const db = new DatabaseSync(process.env.DK_DB || 'dziennik.sqlite')
db.exec(
  'PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON',
)
export const run = (sql, ...args) => db.prepare(sql).run(...args)
export const all = (sql, ...args) => db.prepare(sql).all(...args)
export const one = (sql, ...args) => db.prepare(sql).get(...args)

db.function('fold', { deterministic: true }, (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll('ł', 'l'),
)
