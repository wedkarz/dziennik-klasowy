import { groupState } from './groups.js'
import { eventData } from './events.js'
import { activity, unread } from './activity.js'
import { discussion } from './discussion.js'
import { all, one, run, db } from './db.js'
const normalize = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll('ł', 'l')

export const member = (uid, cid) =>
  one('SELECT * FROM members WHERE uid=? AND cid=?', uid, cid)
export const blocked = (uid, other) =>
  one(
    "SELECT 1 FROM relations WHERE status='blocked' AND ((uid=? AND other=?) OR (uid=? AND other=?))",
    uid,
    other,
    other,
    uid,
  )
export const friends = (uid, other) =>
  one(
    "SELECT 1 FROM relations WHERE status='friend' AND uid=? AND other=?",
    uid,
    other,
  )
export function photoAccess(uid, p) {
  if (!p || blocked(uid, p.uid)) return false
  if (p.cid && !member(uid, p.cid)) return false
  if (p.uid === uid) return true
  if (!p.cid && !p.school) {
    const user = one('SELECT privacy,active FROM users WHERE id=?', p.uid)
    if (
      !uid ||
      !user?.active ||
      user.privacy === 'private' ||
      (user.privacy === 'friends' && !friends(uid, p.uid))
    )
      return false
  }
  if (!p.album) return true
  const album = one('SELECT * FROM albums WHERE id=?', p.album)
  return (
    album &&
    (album.privacy === 'group' ||
      (album.privacy === 'friends' && friends(uid, p.uid)))
  )
}
const schoolText =
  "s.name||' '||s.aliases||' '||s.city||' '||s.address||' '||s.region||' '||s.kind||' '||coalesce(s.rspo,'')"
const classText = "c.name||' '||c.start||' '||c.end||' '||" + schoolText
export function state(uid, b) {
  const page = String(b.page || 'search')
  const id = Number.isSafeInteger(+b.id) ? +b.id : 0
  const offset = Math.min(1000000, Math.max(0, parseInt(b.offset) || 0))
  const terms = normalize(b.q).slice(0, 120).trim().split(/\s+/).slice(0, 10)
  const filter = (text) =>
    terms
      .map(() =>
        text === schoolText
          ? 'instr(s.search,?)>0'
          : 'instr(fold(' + text + '),?)>0',
      )
      .join(' AND ')

  const list = (sql) => all(sql + ' LIMIT 25 OFFSET ?', ...terms, offset)
  const show = (type) => page === 'search' || page === type
  const schools = show('schools')
    ? list(
        'SELECT s.* FROM schools s WHERE ' +
          filter(schoolText) +
          ' ORDER BY id',
      )
    : []
  const classes = show('classes')
    ? list(
        'SELECT c.* FROM classes c JOIN schools s ON s.id=c.school WHERE ' +
          filter(classText) +
          ' ORDER BY c.end DESC,c.id',
      )
    : []
  const invisible = `SELECT other AS id FROM relations WHERE uid=${uid} AND status='blocked' UNION SELECT uid FROM relations WHERE other=${uid} AND status='blocked'`
  const privacy = `u.active=1 AND u.id NOT IN (${invisible}) AND (u.id=${uid} OR u.privacy='members' OR (u.privacy='friends' AND u.id IN(SELECT other FROM relations WHERE uid=${uid} AND status='friend')))`
  const columns =
    'u.id,u.name,u.former,u.nickname,u.hometown,u.city,u.bio,u.today,u.privacy,u.avatar,u.childhood,u.seen'
  const mine = 'SELECT cid FROM members WHERE uid=' + uid
  const education = `coalesce((SELECT group_concat(${classText},' ') FROM members m JOIN classes c ON m.cid=c.id JOIN schools s ON s.id=c.school WHERE m.uid=u.id AND (c.mode='open' OR c.id IN (${mine}))), '') || ' ' ||
    coalesce((SELECT group_concat(${schoolText},' ') FROM alumni a JOIN schools s ON s.id=a.school WHERE a.uid=u.id), '')`
  const users =
    uid && show('people')
      ? list(
          `SELECT ${columns} FROM users u WHERE ${privacy} AND u.searchable=1 AND ${filter("u.name||' '||u.former||' '||u.nickname||' '||u.city||' '||u.hometown||' '||" + education)} ORDER BY u.id`,
        )
      : []
  const more = [schools, classes, users].some((rows) => rows.length > 24)
  for (const rows of [schools, classes, users]) rows.splice(24)
  const results = {
    schools: schools.map((s) => s.id),
    classes: classes.map((c) => c.id),
    users: users.map((u) => u.id),
  }
  function add(rows, extra) {
    const ids = new Set(rows.map((r) => r.id))
    for (const item of extra)
      if (!ids.has(item.id)) {
        rows.push(item)
        ids.add(item.id)
      }
  }
  if (page === 'school')
    add(
      classes,
      all('SELECT * FROM classes WHERE school=? ORDER BY end DESC', id),
    )
  if (['class', 'chat'].includes(page))
    add(classes, all('SELECT * FROM classes WHERE id=?', id))
  if (uid) {
    run(
      'UPDATE users SET seen=? WHERE id=? AND seen<?',
      Date.now(),
      uid,
      Date.now() - 30000,
    )
    add(classes, all('SELECT * FROM classes WHERE id IN (' + mine + ')'))
    if (
      page === 'user' &&
      one(`SELECT 1 FROM users u WHERE ${privacy} AND id=?`, id)
    )
      add(
        classes,
        all(
          `SELECT * FROM classes WHERE mode='open' AND id IN(SELECT cid FROM members WHERE uid=?)`,
          id,
        ),
      )
  }
  const classIds = classes.map((c) => c.id).join(',') || '0'
  add(
    schools,
    all(
      `SELECT * FROM schools WHERE id IN (SELECT school FROM classes WHERE id IN (${classIds})) OR id=? OR id IN(SELECT school FROM alumni WHERE uid=?)`,
      page === 'school' ? id : 0,
      uid,
    ),
  )
  const groups = groupState(uid, page, id)
  if (groups.length)
    add(
      schools,
      all(
        `SELECT * FROM schools WHERE id IN(${groups.map((g) => g.school).join(',')})`,
      ),
    )
  const members = uid
    ? all(
        `SELECT m.* FROM members m JOIN users u ON u.id=m.uid WHERE m.cid IN (${classIds}) AND (m.cid IN (${mine}) OR (m.uid=? AND m.cid IN(SELECT id FROM classes WHERE mode='open'))) AND ${privacy}`,
        page === 'user' ? id : 0,
      )
    : []
  const teachers = uid
    ? all(
        `SELECT t.*,s.account FROM teachers t JOIN staff s ON t.staff=s.id WHERE cid IN (${mine})`,
      )
    : []
  const contacts = uid
    ? all(
        `SELECT CASE WHEN uid=? THEN recipient ELSE uid END AS id FROM messages WHERE recipient IS NOT NULL AND (uid=? OR recipient=?) GROUP BY 1 ORDER BY max(messages.id) DESC`,
        uid,
        uid,
        uid,
      )
    : []
  const events = all(
    `SELECT * FROM events WHERE cid IN (${mine}) ORDER BY date`,
  )
  const attending = all(
    `SELECT * FROM attending WHERE event IN(SELECT id FROM events WHERE cid IN (${mine}))`,
  )
  const admin = Boolean(
    uid && one('SELECT admin FROM users WHERE id=?', uid).admin,
  )
  const requests = uid
    ? all(
        'SELECT r.*,u.name FROM requests r JOIN users u ON u.id=r.uid JOIN classes c ON c.id=r.cid WHERE c.owner=? OR ?',
        uid,
        Number(admin),
      )
    : []
  const alumni = uid
    ? all(
        `SELECT a.* FROM alumni a JOIN users u ON a.uid=u.id WHERE (a.uid=? OR a.school=?) AND ${privacy}`,
        uid,
        page === 'school' ? id : 0,
      )
    : []
  if (uid && page === 'school')
    add(
      users,
      all(
        `SELECT DISTINCT ${columns} FROM users u JOIN members m ON m.uid=u.id JOIN classes c ON c.id=m.cid WHERE c.school=? AND c.mode='open' AND ${privacy}`,
        id,
      ),
    )
  const graduates = page === 'school' ? users.map((u) => u.id) : []
  const relations = uid
    ? all(
        `SELECT other AS id,status,u.name FROM relations JOIN users u ON u.id=other WHERE uid=? UNION ALL SELECT uid,'incoming',u.name FROM relations JOIN users u ON u.id=uid WHERE other=? AND status='pending'`,
        uid,
        uid,
      )
    : []
  const mutual =
    uid &&
    page === 'user' &&
    one(`SELECT id FROM users u WHERE ${privacy} AND id=?`, id)
      ? all(
          "SELECT a.other AS id FROM relations a JOIN relations b ON a.other=b.other WHERE a.uid=? AND b.uid=? AND a.status='friend' AND b.status='friend'",
          uid,
          id,
        )
      : []
  const needed = [
    ...relations.map((r) => r.id),
    ...alumni.map((a) => a.uid),
    uid,
    ...members.map((m) => m.uid),
    ...contacts.map((m) => m.id),
    ...attending.map((a) => a.uid),
  ]
  if (page === 'user' || page === 'dm') needed.push(id)
  if (uid)
    add(
      users,
      all(
        `SELECT ${columns} FROM users u WHERE ${privacy} AND u.id IN (${needed.join(',')})`,
      ),
    )
  // A direct photo URL can point outside the viewer's own schools and contacts.
  if (page === 'photo') {
    const current = one(
      'SELECT id,uid,cid,school,album FROM photos WHERE id=?',
      id,
    )
    if (photoAccess(uid, current)) {
      if (current.school)
        add(schools, all('SELECT * FROM schools WHERE id=?', current.school))
      if (uid)
        add(
          users,
          all(
            `SELECT ${columns} FROM users u WHERE ${privacy} AND u.id IN(SELECT target FROM tags WHERE photo=? AND accepted=1 AND uid NOT IN (${invisible}) UNION SELECT ?)`,
            id,
            current.uid,
          ),
        )
    }
  }
  const schoolIds = schools.map((s) => s.id).join(',') || '0'
  const userIds = users.map((u) => u.id).join(',') || '0'
  const photos = all(
    `SELECT id,uid,cid,school,title,year,album,created FROM photos WHERE school IN (${schoolIds}) OR (cid IS NULL AND school IS NULL AND uid IN (${userIds})) OR cid IN (${mine}) OR id=? ORDER BY year DESC,id DESC`,
    page === 'photo' ? id : 0,
  ).filter((p) => photoAccess(uid, p))
  const photoIds = photos.map((p) => p.id).join(',') || '0'
  const albums = all(
    `SELECT * FROM albums WHERE (uid=? AND (cid IS NULL OR cid IN (${mine}))) OR id IN(SELECT album FROM photos WHERE id IN(${photoIds})) OR (event IS NOT NULL AND privacy='group' AND cid IN (${mine}))`,
    uid,
  )
  const tags =
    uid && page === 'photo' && photos.some((p) => p.id === id)
      ? all(
          `SELECT * FROM tags WHERE photo=? AND (accepted=1 OR uid=? OR target=?) AND uid NOT IN (${invisible}) AND (target IS NULL OR target NOT IN (${invisible}))`,
          id,
          uid,
          uid,
        )
      : []
  for (const u of users)
    for (const k of ['avatar', 'childhood'])
      if (!photos.some((p) => p.id === u[k])) u[k] = null
  return {
    groups,
    searchable: uid
      ? !!one('SELECT searchable FROM users WHERE id=?', uid).searchable
      : false,
    discussion: discussion(uid, page === 'user' ? 'profile' : page, id),
    albums,
    ...eventData(uid),
    notices: activity(uid),
    unread: unread(uid),
    tags,
    uid,
    schools: schools.map(({ search, ...s }) => ({
      ...s,
      owner: s.owner === uid ? uid : null,
    })),
    classes: classes.map((c) => ({
      ...c,
      owner: c.owner === uid ? uid : null,
    })),
    users,
    members,
    teachers,
    relations,
    mutual,
    admin,
    requests,
    alumni,
    graduates,
    photos,
    events,
    attending,
    contacts: contacts.filter((c) => users.some((u) => u.id === c.id)),
    results,
    more,
    offset,
  }
}
