import '../server.js'
import { db, run } from '../lib/db.js'
import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'
const rows = parse(readFileSync(process.argv[2] || 0), {
  bom: true,
  columns: true,
  trim: true,
  skip_empty_lines: true,
})
if (!rows.length) throw Error('Pusty katalog')
const put =
  db.prepare(`INSERT INTO schools(rspo,name,city,address,kind,region,site,email,phone,closed)
 VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(rspo) DO UPDATE SET
 name=excluded.name,city=excluded.city,address=excluded.address,kind=excluded.kind,region=excluded.region,
 site=coalesce(nullif(schools.site,''),excluded.site),email=coalesce(nullif(schools.email,''),excluded.email),
 phone=coalesce(nullif(schools.phone,''),excluded.phone),closed=coalesce(?,schools.closed),
 aliases=CASE WHEN schools.name<>excluded.name THEN trim(schools.aliases||' '||schools.name) ELSE schools.aliases END`)
db.exec('BEGIN IMMEDIATE')
try {
  for (const [id, rspo, match] of [
    [1, '56095', '%Batorego'],
    [2, '7713', '%Nowodworskiego'],
    [3, '27081', '%Sobieskiego'],
  ])
    run(
      'UPDATE schools SET rspo=? WHERE id=? AND rspo IS NULL AND name LIKE ? AND owner IS NULL',
      rspo,
      id,
      match,
    )
  const seen = new Set()
  for (const s of rows) {
    if (!/^\d+$/.test(s.rspo) || !s.city || !s.name || seen.has(s.rspo))
      throw Error('Niepoprawny wpis RSPO ' + s.rspo)
    seen.add(s.rspo)
    const url =
      s.site && /^https?:\/\//i.test(s.site)
        ? s.site
        : 'https://' + (s.site || '')
    const site = URL.canParse(url) && !new URL(url).username ? url : ''
    const values = [
      s.rspo,
      s.name,
      s.city,
      s.address || '',
      s.kind || '',
      s.region || '',
      site,
      s.email || '',
      s.phone || '',
      Number(s.closed === '1'),
      s.closed === '0' || s.closed === '1' ? Number(s.closed) : null,
    ]
    try {
      put.run(...values)
    } catch (e) {
      if (!e.message.includes('UNIQUE constraint failed: schools.name')) throw e
      values[1] += ' (RSPO ' + s.rspo + ')'
      put.run(...values)
    }
  }
  db.exec('COMMIT')
  console.log('Zaimportowano', seen.size)
} catch (e) {
  db.exec('ROLLBACK')
  throw e
}
