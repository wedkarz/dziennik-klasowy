import { removeGroupAccount } from './groups.js'
import { providerConfig } from './oauth.js'
import { one, run } from './db.js'
import {
  randomBytes,
  randomInt,
  createHash,
  timingSafeEqual,
  scrypt,
} from 'node:crypto'
import { promisify } from 'node:util'
import { createTransport } from 'nodemailer'
const hash = promisify(scrypt)
const digest = (value) => createHash('sha256').update(value).digest('hex')
const prod = process.env.NODE_ENV === 'production'
const origin = process.env.ORIGIN || 'http://localhost:3000'
if (
  prod &&
  (!origin.startsWith('https://') ||
    !process.env.SMTP_URL ||
    !process.env.MAIL_FROM)
)
  throw Error('Skonfiguruj HTTPS i SMTP')
const mailer = process.env.SMTP_URL
  ? createTransport(process.env.SMTP_URL)
  : null
export async function verifyEmail(email, code, check) {
  if (
    !prod &&
    !process.env.VERIFY_EMAIL &&
    !Object.keys(providerConfig()).length
  )
    return true
  if (!code) {
    const pin = randomInt(10000000, 100000000).toString()
    run('DELETE FROM verification WHERE expires<?', Date.now())
    run(
      'INSERT OR REPLACE INTO verification VALUES(?,?,?,0)',
      email,
      digest(pin),
      Date.now() + 900000,
    )
    try {
      if (!mailer && !prod) {
        console.log('Kod lokalny Dziennika:', pin)
        return false
      }
      await mailer.sendMail({
        from: process.env.MAIL_FROM,
        to: { address: email },
        subject: 'Dziennik Klasowy — potwierdzenie adresu',
        text: 'Twój kod rejestracji jest ważny 15 minut. ' + pin,
      })
    } catch {
      check(false, 'Nie udało się wysłać kodu. Spróbuj ponownie.', 503)
    }
    return false
  }
  const row = one(
    'UPDATE verification SET attempts=attempts+1 WHERE email=? AND attempts<5 AND expires>? RETURNING digest',
    email,
    Date.now(),
  )
  check(
    row && row.digest === digest(String(code)),
    'Kod wygasł lub jest błędny. Wyczyść pole, by uzyskać nowy kod.',
  )
  run('DELETE FROM verification WHERE email=?', email)
  return true
}
const buckets = new Map()
export function limit(req, check) {
  const path = req.url
  if (!path.startsWith('/api/') && !path.startsWith('/auth/')) return
  if (
    req.method === 'POST' &&
    req.headers.origin &&
    (prod || process.env.ORIGIN)
  )
    check(req.headers.origin === origin, 'Niedozwolone źródło.', 403)
  const auth =
    path.startsWith('/auth/') ||
    /^\/api\/(login|register|forgot|reset|erase)$/.test(path)
  const key =
    (prod
      ? req.headers['x-real-ip'] || req.socket?.remoteAddress
      : req.socket?.remoteAddress) +
    ':' +
    auth
  if (!req.socket) return
  const now = Date.now()
  if (buckets.size > 1000)
    for (const [k, v] of buckets) if (v.until < now) buckets.delete(k)
  if (!buckets.has(key) || buckets.get(key).until < now)
    buckets.set(key, { until: now + 60000, count: 0 })
  check(++buckets.get(key).count <= (auth ? 15 : 300), 'Odczekaj minutę.', 429)
}
export async function account({ action, uid, b, field, check, transaction }) {
  if (action === 'forgot') {
    const user = one(
      'SELECT id,email FROM users WHERE email=? AND active=1',
      field('email', 254).toLowerCase(),
    )
    if (user) {
      const code = randomBytes(32).toString('hex')
      run(
        'INSERT OR REPLACE INTO resets VALUES(?,?,?)',
        user.id,
        digest(code),
        Date.now() + 1800000,
      )
      const text = 'Zmień hasło w ciągu 30 minut. ' + origin + '/#reset/' + code
      if (process.env.SMTP_URL)
        mailer
          .sendMail({
            from: process.env.MAIL_FROM,
            to: { address: user.email },
            subject: 'Dziennik Klasowy — zmiana hasła',
            text,
          })
          .catch(() => console.error('Błąd wysyłki SMTP'))
      else if (!prod) console.log(text)
    }
    return { message: 'Jeżeli konto istnieje, otrzymasz link do zmiany hasła.' }
  }
  if (action === 'reset') {
    check(
      typeof b.password === 'string' &&
        b.password.length >= 8 &&
        b.password.length <= 256,
    )
    const salt = randomBytes(16).toString('hex')
    const password = await hash(b.password, salt, 64)
    return transaction(() => {
      const reset = one(
        'SELECT uid FROM resets WHERE digest=? AND expires>?',
        digest(field('code')),
        Date.now(),
      )
      check(reset, 'Link wygasł lub został wykorzystany.')
      run(
        'UPDATE users SET password=?,salt=? WHERE id=?',
        password,
        salt,
        reset.uid,
      )
      run('DELETE FROM sessions WHERE uid=?', reset.uid)
      run('DELETE FROM resets WHERE uid=?', reset.uid)
      return { message: 'Hasło zmienione. Zaloguj się.', path: 'home' }
    })
  }
  check(uid, 'Zaloguj się.', 401)
  if (action === 'edit') {
    check(b.searchable === undefined || ['yes', 'no'].includes(b.searchable))
    check(['members', 'friends', 'private'].includes(b.privacy))
    run(
      'UPDATE users SET name=?,former=?,city=?,hometown=?,bio=?,today=?,privacy=?,searchable=coalesce(?,searchable),nickname=coalesce(?,nickname) WHERE id=?',
      field('name', 80),
      ...['former', 'city', 'hometown', 'bio', 'today'].map((k) =>
        field(k, 500, true),
      ),
      b.privacy,
      b.searchable === undefined ? null : Number(b.searchable === 'yes'),
      b.nickname === undefined ? null : field('nickname', 60, true),
      uid,
    )
    return {}
  }
  const u = one('SELECT * FROM users WHERE id=?', uid)
  check(
    u.password &&
      typeof b.password === 'string' &&
      b.password.length <= 256 &&
      timingSafeEqual(await hash(b.password, u.salt, 64), u.password),
    'Błędne hasło.',
  )
  return transaction(() => {
    check(
      one(
        'SELECT id FROM users WHERE id=? AND salt=? AND active=1',
        uid,
        u.salt,
      ),
    )
    run(
      "UPDATE users SET active=0,admin=0,name='Konto usunięte',email=NULL,password=NULL,salt=NULL,former='',nickname='',city='',hometown='',bio='',today='',avatar=NULL,childhood=NULL,seen=0 WHERE id=?",
      uid,
    )
    run(
      'UPDATE classes SET owner=(SELECT uid FROM members WHERE cid=classes.id AND uid<>? ORDER BY rowid LIMIT 1) WHERE owner=?',
      uid,
      uid,
    )
    removeGroupAccount(uid)
    run('UPDATE schools SET owner=NULL WHERE owner=?', uid)
    run('UPDATE staff SET account=NULL WHERE account=?', uid)
    run('DELETE FROM invitations WHERE creator=?', uid)
    run("DELETE FROM posts WHERE scope='profile' AND target=?", uid)
    run(
      'DELETE FROM tags WHERE target=? OR photo IN (SELECT id FROM photos WHERE uid=?)',
      uid,
      uid,
    )
    run('DELETE FROM relations WHERE other=?', uid)
    run('DELETE FROM notices WHERE actor=?', uid)
    run('DELETE FROM messages WHERE recipient=?', uid)
    run(
      "DELETE FROM posts WHERE scope='photo' AND target IN(SELECT id FROM photos WHERE uid=?)",
      uid,
    )
    run(
      'UPDATE photos SET album=NULL WHERE album IN(SELECT id FROM albums WHERE uid=? AND event IS NOT NULL)',
      uid,
    )
    for (const table of [
      'photos',
      'sessions',
      'identities',
      'topic_watches',
      'members',
      'alumni',
      'requests',
      'messages',
      'posts',
      'tags',
      'receipts',
      'notices',
      'resets',
      'attending',
      'votes',
      'relations',
      'albums',
    ])
      run('DELETE FROM ' + table + ' WHERE uid=?', uid)
    return { path: 'home' }
  })
}
