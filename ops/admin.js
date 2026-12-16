import '../server.js'
import { run } from '../lib/db.js'
const [op, email] = process.argv.slice(2)
if (!['grant', 'revoke'].includes(op) || !email)
  throw Error('admin.js grant|revoke email')
const result = run(
  'UPDATE users SET admin=? WHERE email=? AND active=1',
  Number(op === 'grant'),
  email.toLowerCase(),
)
if (!result.changes) throw Error('Brak aktywnego konta')
