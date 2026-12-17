import { groupAction } from './lib/groups.js'
import { federation, normalizeEmail } from './lib/oauth.js'
import { moderate } from './lib/moderation.js'
import { events } from './lib/events.js'
import { chat, attachment } from './lib/chat.js'
import { mark } from './lib/activity.js'
import { post } from './lib/discussion.js'
import { media, imageData } from './lib/media.js'
import { community, relate } from './lib/community.js'
import { member, state, photoAccess, blocked } from './lib/state.js'
import { account, limit, verifyEmail } from './lib/account.js'
import { migrate } from './lib/migrate.js'
import { db, run, one, all } from './lib/db.js'
import { createServer } from 'node:http'
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { readFileSync, realpathSync } from 'node:fs'

const hash = promisify(scrypt)
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,salt TEXT,password BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS schools(id INTEGER PRIMARY KEY,name TEXT,city TEXT,address TEXT,site TEXT,email TEXT,phone TEXT,UNIQUE(name,city,address));
CREATE TABLE IF NOT EXISTS classes(id INTEGER PRIMARY KEY,school INTEGER REFERENCES schools,name TEXT,start INTEGER,end INTEGER,UNIQUE(school,name,start,end));
CREATE TABLE IF NOT EXISTS members(cid INTEGER REFERENCES classes,uid INTEGER REFERENCES users,PRIMARY KEY(cid,uid));
CREATE TABLE IF NOT EXISTS teachers(id INTEGER PRIMARY KEY,cid INTEGER,name TEXT,subject TEXT);
CREATE TABLE IF NOT EXISTS photos(id INTEGER PRIMARY KEY,uid INTEGER,cid INTEGER,school INTEGER,title TEXT,year INTEGER,data BLOB);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,cid INTEGER,uid INTEGER,title TEXT,place TEXT,date TEXT);
CREATE TABLE IF NOT EXISTS attending(event INTEGER REFERENCES events,uid INTEGER,PRIMARY KEY(event,uid));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,uid INTEGER,cid INTEGER,recipient INTEGER,body TEXT,time INTEGER);
`)
if (!one('SELECT id FROM schools')) {
  for (const row of [
    [
      'II Liceum Ogólnokształcące im. Stefana Batorego',
      'Warszawa',
      'Myśliwiecka 6',
      'https://batory.edu.pl/sekretariat/',
      'sekretariat@batory.edu.pl',
      '22 628 21 01',
    ],
    [
      'I Liceum Ogólnokształcące im. Bartłomieja Nowodworskiego',
      'Kraków',
      'Plac Na Groblach 9',
      'https://www.nowodworek.krakow.pl/contact/',
      'listy@nowodworek.krakow.pl',
      '12 422 96 79',
    ],
    [
      'II Liceum Ogólnokształcące im. Króla Jana III Sobieskiego',
      'Kraków',
      'Jana Sobieskiego 9',
      'https://www.sobieski.krakow.pl/kontakt/',
      'lo2@mjo.krakow.pl',
      '12 633 73 92',
    ],
  ])
    run(
      'INSERT INTO schools(name,city,address,site,email,phone) VALUES(?,?,?,?,?,?)',
      ...row,
    )
}

migrate()
function check(ok, message = 'Sprawdź dane formularza.', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}
function transaction(work) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
function issueSession(id, token) {
  const key = randomBytes(32).toString('hex')
  run('DELETE FROM sessions WHERE expires<=? OR token=?', Date.now(), token)
  run('INSERT INTO sessions VALUES(?,?,?)', key, id, Date.now() + 2592000000)
  return (
    'dk=' +
    key +
    '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000' +
    (process.env.SECURE_COOKIE || process.env.NODE_ENV === 'production'
      ? '; Secure'
      : '')
  )
}
const sessionKey = (req) =>
  req.headers.cookie?.match(/(?:^|; *)dk=([a-f0-9]{64})/)?.[1] || ''
const social = federation({
  db,
  table: 'users',
  origin: process.env.ORIGIN || 'http://localhost:3000',
  home: '/',
  create: (email, name) =>
    run('INSERT INTO users(name,email) VALUES(?,?)', name, email)
      .lastInsertRowid,
  enter: (id, req) => issueSession(id, sessionKey(req)),
})
async function api(action, b, token, res) {
  const uid =
    one(
      'SELECT uid FROM sessions JOIN users ON users.id=sessions.uid WHERE active=1 AND token=? AND expires>?',
      token,
      Date.now(),
    )?.uid || 0
  function field(key, max = 150, optional = false) {
    const value = String(b[key] ?? '').trim()
    check((optional || value) && value.length <= max)
    return value
  }
  function number(key, min = 1, max = Number.MAX_SAFE_INTEGER) {
    const n = Number(b[key])
    check(Number.isSafeInteger(n) && n >= min && n <= max)
    return n
  }
  if (['edit', 'erase', 'reset', 'forgot'].includes(action))
    return account({ uid, b, field, action, check, transaction })
  if (action === 'state')
    return {
      ...state(uid, b),
      providers: social.enabled,
      hasPassword:
        !!uid &&
        !!one('SELECT password IS NOT NULL AS ok FROM users WHERE id=?', uid)
          .ok,
    }
  if (action === 'setPassword') {
    check(
      uid &&
        typeof b.password === 'string' &&
        b.password.length >= 8 &&
        b.password.length <= 256,
    )
    const salt = randomBytes(16).toString('hex')
    const pw = await hash(b.password, salt, 64)
    check(
      run(
        'UPDATE users SET password=?,salt=? WHERE id=? AND active=1 AND password IS NULL AND EXISTS (SELECT 1 FROM sessions WHERE token=? AND uid=? AND expires>?)',
        pw,
        salt,
        uid,
        token,
        uid,
        Date.now(),
      ).changes,
      'Hasło jest już ustawione lub sesja wygasła.',
    )
    return { message: 'Hasło ustawione.' }
  }
  if (action === 'register' || action === 'login') {
    const email = normalizeEmail(field('email', 254))
    check(email)
    check(
      typeof b.password === 'string' &&
        b.password.length >= 8 &&
        b.password.length <= 256,
      'Hasło musi mieć od 8 do 256 znaków.',
    )
    if (action === 'register') {
      field('name', 80)
      if (!(await verifyEmail(email, b.code, check)))
        return { verification: true }
    }
    const user = one('SELECT * FROM users WHERE email=?', email)
    const salt = user?.salt || randomBytes(16).toString('hex')
    const password = await hash(b.password, salt, 64)
    let id = user?.id
    if (action === 'register') {
      id = run(
        'INSERT INTO users(name,email,salt,password) VALUES(?,?,?,?)',
        field('name', 80),
        email,
        salt,
        password,
      ).lastInsertRowid
    } else
      check(
        user?.active &&
          user.password &&
          timingSafeEqual(password, user.password) &&
          one(
            'SELECT 1 FROM users WHERE id=? AND salt=? AND active=1',
            user.id,
            salt,
          ),
        'Błędny e-mail lub hasło.',
      )
    res.setHeader('Set-Cookie', issueSession(id, token))
    return { id }
  }
  if (action === 'attachment') return attachment(uid, number('id'), check)
  if (action === 'photo') {
    const photo = one(
      'SELECT id,uid,cid,school,album FROM photos WHERE id=?',
      number('id'),
    )
    check(
      photoAccess(uid, photo) ||
        (photo &&
          one(
            "SELECT 1 FROM reports JOIN users ON users.id=? WHERE users.admin=1 AND kind='photo' AND target=? AND decision IS NULL",
            uid,
            photo.id,
          )),
      'Brak dostępu.',
      403,
    )
    return one('SELECT data FROM photos WHERE id=?', photo.id).data
  }
  check(uid, 'Zaloguj się.', 401)
  if (action === 'mark') return mark(uid, b.ids, check)
  const school = b.school ? number('school') : null
  const cid = b.cid ? number('cid') : null
  const recipient = b.recipient ? number('recipient') : null
  if (school) check(one('SELECT id FROM schools WHERE id=?', school))
  if (action === 'logout') {
    run('DELETE FROM sessions WHERE token=?', token)
    return {}
  }
  if (action === 'relate')
    return transaction(() => relate({ uid, b, number, check }))
  const ctx = { action, b, uid, school, cid, recipient, field, number, check }
  if (
    [
      'school',
      'class',
      'join',
      'teacher',
      'history',
      'alumni',
      'redeem',
      'leave',
      'exclude',
      'transfer',
      'invite',
      'mode',
      'merge',
      'decide',
    ].includes(action)
  )
    return transaction(() => community(ctx))
  if (
    [
      'createGroup',
      'joinGroup',
      'decideGroup',
      'leaveGroup',
      'transferGroup',
      'excludeGroup',
    ].includes(action)
  )
    return transaction(() => groupAction(ctx))
  if (['post', 'deletePost', 'watchTopic'].includes(action))
    return transaction(() => post(ctx))
  if (['queue', 'report', 'review', 'restoreUser'].includes(action))
    return transaction(() => moderate(ctx))
  if (cid) check(member(uid, cid), 'Dołącz do klasy.', 403)
  if (
    [
      'album',
      'editPhoto',
      'upload',
      'portrait',
      'tag',
      'tagDecision',
      'remove',
    ].includes(action)
  ) {
    const data =
      action === 'upload'
        ? await imageData(field('data', 6000000), check)
        : null
    return transaction(() => media(ctx, data))
  }
  if (action === 'send' || action === 'chat') return chat(ctx)
  return transaction(() => events(ctx))
}

const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript'],
  '/roczniki.css': ['roczniki.css', 'text/css'],
  '/groups.css': ['groups.css', 'text/css'],
  '/album.css': ['album.css', 'text/css'],
  '/style.css': ['style.css', 'text/css'],
  '/class.jpg': ['class.jpg', 'image/jpeg'],
}
export async function handle(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'",
  )
  res.setHeader('Cache-Control', 'no-store')
  try {
    limit(req, check)
    if (req.url.startsWith('/auth/')) return await social.handle(req, res)
    if (req.url === '/health') {
      one('SELECT id FROM users LIMIT 1')
      return res.end('ok')
    }
    if (Object.hasOwn(files, req.url)) {
      const [file, type] = files[req.url]
      res.setHeader('Content-Type', type)
      return res.end(readFileSync(new URL('./public/' + file, import.meta.url)))
    }
    const photo = req.url.match(/^\/(photo|attachment)\/(\d+)$/)
    let input = { id: photo?.[2] }
    if (!photo) {
      check(
        req.method === 'POST' &&
          req.headers['content-type'] === 'application/json' &&
          req.url.startsWith('/api/'),
        'Brak strony.',
        404,
      )
      check(
        !['/api/photo', '/api/attachment'].includes(req.url),
        'Brak strony.',
        404,
      )
      const maxBody = ['/api/upload', '/api/send'].includes(req.url)
        ? 6100000
        : 65536
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        check(size < maxBody, 'Przekroczono limit rozmiaru.', 413)
        chunks.push(chunk)
      }
      try {
        input = JSON.parse(Buffer.concat(chunks).toString())
      } catch {
        check(false)
      }
      check(input && typeof input === 'object')
    }
    const token = sessionKey(req)
    const result = await api(
      photo ? photo[1] : req.url.slice(5),
      input,
      token,
      res,
    )
    res.setHeader('Content-Type', photo ? 'image/jpeg' : 'application/json')
    res.end(photo ? result : JSON.stringify(result))
  } catch (error) {
    const duplicate = error.message.includes('UNIQUE constraint')
    res.statusCode = duplicate ? 409 : error.status || 500
    if (res.statusCode === 500)
      console.error('Błąd serwera', error.code || error.name)
    res.end(
      JSON.stringify({
        error: duplicate
          ? 'Taki wpis już istnieje.'
          : error.status
            ? error.message
            : 'Błąd serwera.',
      }),
    )
  }
}
if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(new URL(import.meta.url))
) {
  const port = Number(process.env.PORT || 3000)
  const server = createServer(handle)
  server.requestTimeout = 30000
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => server.close(() => db.close()))
  server.listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log('Dziennik Klasowy • port ' + port),
  )
}
