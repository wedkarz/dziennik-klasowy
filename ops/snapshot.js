import { execFileSync } from 'node:child_process'
import { readdirSync, unlinkSync, renameSync, statSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const folder = '/backups/'
const copies = () =>
  readdirSync(folder)
    .filter((name) => /^dk-\d{13}\.sqlite$/.test(name))
    .sort()
if (process.argv.includes('--check')) {
  const last = copies().at(-1)
  process.exit(
    last && Date.now() - statSync(folder + last).mtimeMs < 26 * 3600000 ? 0 : 1,
  )
}
for (;;) {
  const last = copies().at(-1)
  if (!last || Date.now() - statSync(folder + last).mtimeMs >= 24 * 3600000) {
    const file = folder + 'dk-' + Date.now() + '.sqlite'
    execFileSync(process.execPath, ['ops/backup.js', file + '.tmp'])
    renameSync(file + '.tmp', file)
    for (const copy of copies().slice(0, -14)) unlinkSync(folder + copy)
    console.log('Zapisano kopię', file)
  }
  await delay(15 * 60000)
}
