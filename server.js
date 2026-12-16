import { account, limit } from './lib/account.js'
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
const member = (uid, cid) =>
  one('SELECT 1 FROM members WHERE uid=? AND cid=?', uid, cid)
const visible = 'cid IN (SELECT cid FROM members WHERE uid=?)'
function state(uid) {
  return {
    uid,
    schools: all('SELECT * FROM schools ORDER BY id DESC'),
    classes: all('SELECT * FROM classes ORDER BY end DESC'),
    users: uid
      ? all(
          "SELECT id,name,former,hometown,city,bio,today,privacy,avatar,childhood FROM users WHERE active=1 AND (privacy='members' OR id=? )",
          uid,
        )
      : [],
    members: uid ? all('SELECT * FROM members') : [],
    teachers: uid ? all('SELECT * FROM teachers') : [],
    photos: all(
      `SELECT id,uid,cid,school,title,year FROM photos WHERE school IS NOT NULL OR (cid IS NULL AND ?>0 AND uid IN (SELECT id FROM users WHERE privacy='members' OR id=?)) OR ${visible} ORDER BY id DESC`,
      uid,
      uid,
      uid,
    ),
    events: all(
      'SELECT * FROM events WHERE ' + visible + ' ORDER BY date',
      uid,
    ),
    attending: all(
      'SELECT * FROM attending WHERE event IN (SELECT id FROM events WHERE ' +
        visible +
        ')',
      uid,
    ),
    contacts: all(
      'SELECT DISTINCT CASE WHEN uid=? THEN recipient ELSE uid END AS id FROM messages WHERE recipient IS NOT NULL AND (uid=? OR recipient=?) ORDER BY id DESC',
      uid,
      uid,
      uid,
    ),
  }
}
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
  if (action === 'state') return state(uid)
  if (action === 'register' || action === 'login') {
    const email = field('email', 254).toLowerCase()
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    check(
      typeof b.password === 'string' &&
        b.password.length >= 8 &&
        b.password.length <= 256,
      'Hasło musi mieć od 8 do 256 znaków.',
    )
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
          timingSafeEqual(password, user.password) &&
          one(
            'SELECT 1 FROM users WHERE id=? AND salt=? AND active=1',
            user.id,
            salt,
          ),
        'Błędny e-mail lub hasło.',
      )
    const key = randomBytes(32).toString('hex')
    run('DELETE FROM sessions WHERE expires<=? OR token=?', Date.now(), token)
    run('INSERT INTO sessions VALUES(?,?,?)', key, id, Date.now() + 2592000000)
    res.setHeader(
      'Set-Cookie',
      'dk=' +
        key +
        '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000' +
        (process.env.SECURE_COOKIE || process.env.NODE_ENV === 'production'
          ? '; Secure'
          : ''),
    )
    return { id }
  }
  if (action === 'photo') {
    const photo = one('SELECT * FROM photos WHERE id=?', number('id'))
    check(
      photo &&
        (photo.school ||
          (uid &&
            (photo.cid
              ? member(uid, photo.cid)
              : photo.uid === uid ||
                one(
                  "SELECT 1 FROM users WHERE id=? AND privacy='members'",
                  photo.uid,
                )))),
      'Brak dostępu.',
      403,
    )
    return photo.data
  }
  check(uid, 'Zaloguj się.', 401)
  const school = b.school ? number('school') : null
  const cid = b.cid ? number('cid') : null
  const recipient = b.recipient ? number('recipient') : null
  if (school) check(one('SELECT id FROM schools WHERE id=?', school))
  if (action === 'logout') {
    run('DELETE FROM sessions WHERE token=?', token)
    return {}
  }
  if (action === 'school') {
    const site = field('site', 400, true)
    check(
      !site || (URL.canParse(site) && /^https?:\/\//i.test(site)),
      'Podaj pełny adres strony.',
    )
    return {
      id: run(
        'INSERT INTO schools(name,city,address,site,email,phone) VALUES(?,?,?,?,?,?)',
        field('name'),
        field('city'),
        field('address'),
        site,
        field('email', 254, true),
        field('phone', 30, true),
      ).lastInsertRowid,
    }
  }
  if (action === 'class') {
    check(school)
    const start = number('start', 1800, 2100)
    return transaction(() => {
      const id = run(
        'INSERT INTO classes(school,name,start,end) VALUES(?,?,?,?)',
        school,
        field('name', 30).toUpperCase(),
        start,
        number('end', start, 2100),
      ).lastInsertRowid
      run('INSERT INTO members(cid,uid) VALUES(?,?)', id, uid)
      return { id }
    })
  }
  if (action === 'join') {
    check(cid && one('SELECT id FROM classes WHERE id=?', cid))
    run('INSERT OR IGNORE INTO members(cid,uid) VALUES(?,?)', cid, uid)
    return {}
  }
  if (cid) check(member(uid, cid), 'Dołącz do klasy.', 403)
  if (action === 'upload') {
    check(!(school && cid))
    const data = Buffer.from(field('data', 6000000), 'base64')
    check(
      data[0] === 255 && data[1] === 216 && data[2] === 255,
      'Wybierz zdjęcie JPEG.',
    )
    run(
      'INSERT INTO photos(uid,cid,school,title,year,data) VALUES(?,?,?,?,?,?)',
      uid,
      cid,
      school,
      field('title'),
      number('year', 1800, 2100),
      data,
    )
    return {}
  }
  if (action === 'remove') {
    run('DELETE FROM photos WHERE id=? AND uid=?', number('id'), uid)
    return {}
  }
  if (action === 'send' || action === 'chat') {
    check(Boolean(cid) !== Boolean(recipient))
    if (recipient)
      check(
        uid !== recipient && one('SELECT id FROM users WHERE id=?', recipient),
      )
    if (action === 'send')
      run(
        'INSERT INTO messages(uid,cid,recipient,body,time) VALUES(?,?,?,?,?)',
        uid,
        cid,
        recipient,
        field('body', 2000),
        Date.now(),
      )
    const after = number('after', 0)
    return cid
      ? all(
          'SELECT * FROM messages WHERE cid=? AND id>? ORDER BY id',
          cid,
          after,
        )
      : all(
          'SELECT * FROM messages WHERE ((uid=? AND recipient=?) OR (uid=? AND recipient=?)) AND id>? ORDER BY id',
          uid,
          recipient,
          recipient,
          uid,
          after,
        )
  }
  check(cid)
  if (action === 'teacher')
    run(
      'INSERT INTO teachers(cid,name,subject) VALUES(?,?,?)',
      cid,
      field('name'),
      field('subject'),
    )
  else if (action === 'event') {
    const date = field('date')
    check(Date.parse(date) > Date.now(), 'Wybierz przyszły termin.')
    transaction(() => {
      const id = run(
        'INSERT INTO events VALUES(NULL,?,?,?,?,?)',
        cid,
        uid,
        field('title'),
        field('place'),
        new Date(date).toISOString(),
      ).lastInsertRowid
      run('INSERT INTO attending VALUES(?,?)', id, uid)
    })
  } else if (action === 'rsvp') {
    const event = number('event')
    check(one('SELECT id FROM events WHERE cid=? AND id=?', cid, event))
    run(
      b.yes
        ? 'INSERT OR IGNORE INTO attending VALUES(?,?)'
        : 'DELETE FROM attending WHERE event=? AND uid=?',
      event,
      uid,
    )
  } else check(false)
  return {}
}

const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript'],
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
    if (req.url === '/health') {
      one('SELECT 1')
      return res.end('ok')
    }
    if (Object.hasOwn(files, req.url)) {
      const [file, type] = files[req.url]
      res.setHeader('Content-Type', type)
      return res.end(readFileSync(new URL('./public/' + file, import.meta.url)))
    }
    const photo = req.url.match(/^\/photo\/(\d+)$/)
    let input = { id: photo?.[1] }
    if (!photo) {
      check(
        req.method === 'POST' &&
          req.headers['content-type'] === 'application/json' &&
          req.url.startsWith('/api/'),
        'Brak strony.',
        404,
      )
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        check(size < 6100000, 'Zdjęcie jest za duże.')
        chunks.push(chunk)
      }
      try {
        input = JSON.parse(Buffer.concat(chunks).toString())
      } catch {
        check(false)
      }
      check(input && typeof input === 'object')
    }
    const token =
      req.headers.cookie?.match(/(?:^|; *)dk=([a-f0-9]{64})/)?.[1] || ''
    const result = await api(
      photo ? 'photo' : req.url.slice(5),
      input,
      token,
      res,
    )
    res.setHeader('Content-Type', photo ? 'image/jpeg' : 'application/json')
    res.end(photo ? result : JSON.stringify(result))
  } catch (error) {
    const duplicate = error.message.includes('UNIQUE constraint')
    res.statusCode = duplicate ? 409 : error.status || 500
    if (res.statusCode === 500) console.error(error)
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
  createServer(handle).listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log('Dziennik Klasowy • port ' + port),
  )
}
