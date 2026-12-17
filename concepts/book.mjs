import {
  federation,
  normalizeEmail,
  pinCode,
  createPinDelivery,
} from '../lib/oauth.js'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import './seed.js'

const dir = process.env.BOOK_DIR || join(homedir(), '.dk-preview')
mkdirSync(dir, { recursive: true, mode: 0o700 })
const db = new DatabaseSync(join(dir, 'book.sqlite'))
db.exec(`CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY, login TEXT UNIQUE, salt TEXT, hash BLOB);
CREATE TABLE IF NOT EXISTS book (id INTEGER PRIMARY KEY, content TEXT);
CREATE TABLE IF NOT EXISTS photos (id INTEGER PRIMARY KEY, image BLOB, thumb BLOB);`)
const sessions = new Map()
function requireThat(test, msg = 'Sprawdź dane formularza.') {
  if (!test) throw new Error(msg)
}
const str = (v, max = 100) => {
  requireThat(typeof v === 'string' && v.trim().length && v.length <= max)
  return v.trim()
}
const random = () => randomBytes(24).toString('hex')
function account(login, password) {
  const salt = random()
  return Number(
    db
      .prepare('INSERT INTO accounts(login,salt,hash) VALUES(?,?,?)')
      .run(login, salt, scryptSync(password, salt, 64)).lastInsertRowid,
  )
}
if (
  !db
    .prepare('PRAGMA table_info(accounts)')
    .all()
    .some((col) => col.name === 'email')
)
  db.exec('ALTER TABLE accounts ADD COLUMN email TEXT')
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS preview_email ON accounts(email)')
const grants = new Map(),
  codes = new Map()
const deliver = createPinDelivery()
const origin =
  process.env.PREVIEW_ORIGIN ||
  'http://127.0.0.1:' + (process.env.PREVIEW_PORT || 3190)
export const social = federation({
  db,
  origin,
  table: 'accounts',
  home: '/school.html?d=21&social=1',
  create: (email) =>
    db
      .prepare('INSERT INTO accounts(login,email) VALUES(?,?)')
      .run('absolwent-' + random().slice(0, 10), email).lastInsertRowid,
  enter: (id) => {
    const key = random()
    grants.set(key, {
      login: db.prepare('SELECT login FROM accounts WHERE id=?').get(id).login,
      expiry: Date.now() + 60000,
    })
    return (
      'dkPreviewGrant=' +
      key +
      '; Path=/book; HttpOnly; SameSite=Lax; Max-Age=60' +
      (origin.startsWith('https:') ? '; Secure' : '')
    )
  },
})
function authentication(login) {
  const token = random()
  sessions.set(token, { login, expiry: Date.now() + 86400000 })
  return { ...state(login), token }
}
async function confirmAddress(email, code) {
  if (
    !social.enabled.length &&
    !process.env.SMTP_URL &&
    process.env.NODE_ENV !== 'production'
  )
    return true
  const now = Date.now()
  const row = codes.get(email)
  if (!code) {
    requireThat(
      !row || row.expires < now + 540000,
      'Kod został już wysłany. Odczekaj minutę.',
    )
    const pin = pinCode()
    codes.set(email, { pin, expires: now + 600000, attempts: 0 })
    await deliver(email, pin)
    return false
  }
  requireThat(
    row && row.expires > now && ++row.attempts <= 5 && row.pin === code,
    'Nieprawidłowy lub wygasły kod.',
  )
  codes.delete(email)
  return true
}
function seed() {
  const { people, classes, records } = initialBook()
  const periods = []
  classes.forEach((cl, group) => {
    cl.admin = 'kronikarz'
    cl.start = cl.end - 4
    cl.mentor = group
    cl.school = 0
    for (const student of cl.ids)
      periods.push({
        student,
        group,
        from: cl.start + '-09-01',
        to: cl.end + '-08-31',
      })
  })
  periods.find((p) => p.student === 2).from = '1996-02-01'
  periods.push(
    { student: 2, group: 1, from: '1994-09-01', to: '1996-01-31' },
    { student: 9, group: 0, from: '1994-09-01', to: '1995-08-31' },
  )
  const photos = records.map(
    ([year, date, key, title, description, group]) => ({
      year,
      date,
      key,
      title,
      description,
      group: group ?? null,
      school: 0,
      comments: [],
      versions: [],
    }),
  )
  return {
    people,
    classes,
    periods,
    photos,
    claims: [],
    schools: [
      {
        name: 'II LO im. Jana III Sobieskiego',
        city: 'Kraków',
        admin: 'kronikarz',
      },
    ],
  }
}
if (!db.prepare('SELECT id FROM book').get()) {
  const password = random()
  writeFileSync(join(dir, 'kronikarz.txt'), password + '\n', { mode: 0o600 })
  account('kronikarz', password)
  db.prepare('INSERT INTO book VALUES(1,?)').run(JSON.stringify(seed()))
}
const read = () =>
  JSON.parse(db.prepare('SELECT content FROM book WHERE id=1').get().content)
function state(user) {
  const data = read()
  data.claims = data.claims.filter(
    (q) => q.login === user || data.classes[q.group].admin === user,
  )
  const auth =
    user &&
    db
      .prepare(
        'SELECT email, hash IS NOT NULL AS hasPassword FROM accounts WHERE login=?',
      )
      .get(user)
  return { ...data, user, auth, providers: social.enabled }
}
const validDate = (v) =>
  typeof v === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v
function change(data, user, x, image) {
  const { classes, people, periods, photos, schools, claims } = data
  const id = x.id
  const cl = classes[x.group],
    student = people[id],
    photo = photos[id]
  requireThat(
    Number.isInteger(id) &&
      id >= 0 &&
      Number.isInteger(x.group) &&
      x.group >= 0,
  )
  switch (x.op) {
    case 'school':
    case 'cohort': {
      const { letter, start, end } = x
      requireThat(
        typeof letter === 'string' &&
          /^[A-Z0-9]{1,5}$/.test(letter) &&
          Number.isInteger(start) &&
          Number.isInteger(end) &&
          start >= 1800 &&
          end <= 2200 &&
          end > start &&
          end <= start + 8,
      )
      const school =
        x.op === 'school'
          ? schools.push({
              name: str(x.name),
              city: str(x.city),
              admin: user,
            }) - 1
          : cl?.school
      requireThat(
        schools[school] &&
          !classes.some(
            (a) =>
              a.school === school && a.start === start && a.letter === letter,
          ),
        'Taki oddział już istnieje.',
      )
      return (
        classes.push({
          letter,
          start,
          end,
          school,
          admin: user,
          mentor: -1,
          ids: [],
        }) - 1
      )
    }
    case 'attendance': {
      const { from, to } = x
      requireThat(
        cl &&
          validDate(from) &&
          validDate(to) &&
          from <= to &&
          from >= cl.start + '-09-01' &&
          to <= cl.end + '-08-31',
        'Sprawdź daty i lata działania klasy.',
      )
      const index = x.fresh ? people.push({ name: str(x.name, 70) }) - 1 : id
      requireThat(people[index])
      if (!x.fresh) {
        requireThat(
          student.owner === user,
          'Zmień dane dopiero po potwierdzeniu profilu.',
        )
        if (x.replace) {
          const old = periods.find(
            (p) =>
              p.student === index &&
              p.group === x.oldGroup &&
              p.from === x.oldFrom &&
              p.to === x.oldTo,
          )
          requireThat(old, 'Wpis zmienił się. Odśwież stronę.')
          if (old.group === x.group) periods.splice(periods.indexOf(old), 1)
          else {
            requireThat(from > old.from && from <= old.to)
            old.to = new Date(Date.parse(from) - 86400000)
              .toISOString()
              .slice(0, 10)
          }
        }
      }
      requireThat(
        !periods.some(
          (p) => p.student === index && p.from <= to && from <= p.to,
        ),
        'W tym czasie uczeń jest już w innej klasie.',
      )
      periods.push({ student: index, group: x.group, from, to })
      return index
    }
    case 'claim': {
      requireThat(
        student &&
          !student.owner &&
          cl &&
          periods.some((p) => p.student === id && p.group === x.group),
        'Nie można zgłosić tego wpisu.',
      )
      requireThat(
        cl.admin !== user,
        'Nie można zatwierdzać własnego zgłoszenia.',
      )
      requireThat(
        !people.some((p) => p.owner === user),
        'Masz już przypisany profil.',
      )
      requireThat(
        !claims.some((q) => q.status === 'pending' && q.login === user),
        'Masz już zgłoszenie w toku.',
      )
      claims.push({
        student: id,
        login: user,
        group: x.group,
        note: str(x.note, 300),
        status: 'pending',
        key: random(),
      })
      break
    }
    case 'decision': {
      const q = claims.find((q) => q.key === x.key)
      requireThat(
        q &&
          q.status === 'pending' &&
          classes[q.group].admin === user &&
          q.login !== user &&
          typeof x.accept === 'boolean',
        'Decyzję podejmuje administrator tej klasy. Sprawdź stan wniosku.',
      )
      if (x.accept) {
        const p = people[q.student]
        requireThat(
          !p.owner && !people.some((a) => a.owner === q.login),
          'Profil został już przypisany.',
        )
        p.owner = q.login
        for (const item of claims)
          if (item.student === q.student && item.status === 'pending')
            item.status = 'rejected'
      }
      q.status = x.accept ? 'approved' : 'rejected'
      break
    }
    case 'profile':
      requireThat(
        student?.owner === user,
        'Tylko właściciel może zmienić ten profil.',
      )
      student.name = str(x.name, 70)
      student.bio = x.bio?.trim() ? str(x.bio, 400) : ''
      break
    case 'renameSchool': {
      const s = schools[cl.school]
      requireThat(
        s.admin === user,
        'Tylko administrator szkoły może zmienić jej dane.',
      )
      s.name = str(x.name)
      s.city = str(x.city)
      break
    }
    case 'comment':
      requireThat(photo)
      photo.comments.push({ user, body: str(x.body, 1200), time: Date.now() })
      break
    case 'description':
      requireThat(
        photo && x.version === photo.versions.length,
        'Opis został zmieniony. Odśwież i sprawdź ostatni wpis.',
      )
      photo.versions.push({
        previous: photo.description,
        user,
        time: Date.now(),
      })
      photo.description = str(x.description, 1200)
      break
    case 'photo': {
      requireThat(
        cl &&
          image &&
          Number.isInteger(x.year) &&
          x.year >= cl.start &&
          x.year < cl.end,
      )
      const title = str(x.title, 90),
        description = x.description?.trim() ? str(x.description, 1200) : ''
      const key =
        'upload-' +
        db.prepare('INSERT INTO photos(image,thumb) VALUES(?,?)').run(...image)
          .lastInsertRowid
      return (
        photos.push({
          key,
          school: cl.school,
          year: x.year,
          group: x.schoolOnly ? null : x.group,
          title,
          date: 'Dodano',
          description,
          user,
          comments: [],
          versions: [],
        }) - 1
      )
    }
    default:
      throw new Error('Nieznana operacja.')
  }
}
async function decode(src) {
  requireThat(
    typeof src === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(src),
    'Wybierz JPG, PNG lub WebP.',
  )
  const raw = Buffer.from(src.split(',')[1], 'base64')
  const pic = sharp(raw, { limitInputPixels: 24000000 })
  requireThat(['jpeg', 'png', 'webp'].includes((await pic.metadata()).format))
  return Promise.all(
    [2000, 720].map((size) =>
      pic
        .clone()
        .rotate()
        .resize(size, size, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 87 })
        .toBuffer(),
    ),
  )
}
export async function bookRequest(req, res, notify) {
  const finish = (data, status = 200) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(data))
  }
  const img = req.url.match(/^\/book\/(thumb|image)\/(\d+)$/)
  if (img) {
    const file = db
      .prepare('SELECT ' + img[1] + ' AS bytes FROM photos WHERE id=?')
      .get(+img[2])
    if (!file) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': 'image/jpeg' })
    res.end(file.bytes)
    return
  }
  try {
    const token = req.headers.authorization?.slice(7)
    const session = sessions.get(token)
    const user = session && session.expiry > Date.now() ? session.login : null
    if (req.method === 'GET' && req.headers['x-dk-grant'] === '1') {
      const key = req.headers.cookie?.match(
        /(?:^|; *)dkPreviewGrant=([a-f0-9]+)/,
      )?.[1]
      const grant = grants.get(key)
      grants.delete(key)
      res.setHeader(
        'Set-Cookie',
        'dkPreviewGrant=; Path=/book; Max-Age=0; HttpOnly; SameSite=Lax',
      )
      if (grant && grant.expiry > Date.now())
        return finish(authentication(grant.login))
    }
    if (req.method === 'GET') return finish(state(user))
    requireThat(
      req.method === 'POST' &&
        req.headers['content-type'] === 'application/json' &&
        req.headers.origin === 'http://' + req.headers.host,
    )
    let body = '',
      size = 0
    req.setEncoding('utf8')
    for await (const part of req) {
      size += part.length
      requireThat(size < 8500000, 'Plik jest za duży.')
      body += part
    }
    const x = JSON.parse(body)
    if (x.op === 'logout') {
      sessions.delete(token)
      return finish(state(null))
    }
    if (x.op === 'addEmail' || x.op === 'register') {
      const email = normalizeEmail(x.email)
      requireThat(email, 'Wpisz poprawny adres e-mail.')
      requireThat(
        !db.prepare('SELECT id FROM accounts WHERE email=?').get(email),
        'Ten adres ma już konto.',
      )
      if (x.op === 'addEmail') requireThat(user && !state(user).auth.email)
      const login = x.op === 'register' ? str(x.login, 32).toLowerCase() : user
      if (x.op === 'register') {
        requireThat(
          /^[a-z0-9_-]{3,32}$/.test(login) &&
            typeof x.password === 'string' &&
            x.password.length >= 10 &&
            x.password.length <= 128,
          'Pseudonim od 3 do 32 znaków, hasło od 10 do 128 znaków.',
        )
        requireThat(
          !db.prepare('SELECT id FROM accounts WHERE login=?').get(login),
          'Pseudonim zajęty.',
        )
      }
      if (!(await confirmAddress(email, x.code)))
        return finish({ verification: true })
      if (x.op === 'register') {
        const salt = random()
        db.prepare(
          'INSERT INTO accounts(login,email,salt,hash) VALUES(?,?,?,?)',
        ).run(login, email, salt, scryptSync(x.password, salt, 64))
        return finish(authentication(login))
      }
      requireThat(
        db
          .prepare(
            'UPDATE accounts SET email=? WHERE login=? AND email IS NULL',
          )
          .run(email, user).changes,
      )
      return finish(state(user))
    }
    if (x.op === 'setPassword') {
      requireThat(
        user &&
          typeof x.password === 'string' &&
          x.password.length >= 10 &&
          x.password.length <= 128,
        'Hasło od 10 do 128 znaków.',
      )
      const salt = random()
      requireThat(
        db
          .prepare(
            'UPDATE accounts SET salt=?,hash=? WHERE login=? AND hash IS NULL',
          )
          .run(salt, scryptSync(x.password, salt, 64), user).changes,
      )
      return finish(state(user))
    }
    if (x.op === 'login') {
      const id = str(x.email || x.login, 254).toLowerCase()
      const row = db
        .prepare(
          'SELECT * FROM accounts WHERE email=? OR (email IS NULL AND login=?)',
        )
        .get(id, id)
      requireThat(
        row?.hash &&
          typeof x.password === 'string' &&
          x.password.length <= 128 &&
          timingSafeEqual(row.hash, scryptSync(x.password, row.salt, 64)),
        'Nieprawidłowy e-mail lub hasło.',
      )
      return finish(authentication(row.login))
    }
    requireThat(user, 'Zaloguj się, aby zapisać zmiany.')
    const image = x.op === 'photo' ? await decode(x.src) : null
    db.exec('BEGIN IMMEDIATE')
    let result
    try {
      const data = read()
      result = change(data, user, x, image)
      db.prepare('UPDATE book SET content=? WHERE id=1').run(
        JSON.stringify(data),
      )
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
    finish({ ...state(user), result })
    notify()
  } catch (e) {
    finish({ error: e.message }, 400)
  }
}
