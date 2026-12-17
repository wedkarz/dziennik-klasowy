import { one, all, run } from './db.js'
import { member, friends, blocked, photoAccess } from './state.js'
import { notice, broadcast } from './community.js'
import { inGroup } from './groups.js'
import { photoInfo } from './media.js'

export function access(uid, scope, id) {
  if (!uid || !id) return false
  switch (scope) {
    case 'group':
      return inGroup(uid, id)
    case 'school':
      return one(
        'SELECT 1 FROM alumni WHERE school=? AND uid=? UNION SELECT 1 FROM classes c JOIN members m ON m.cid=c.id WHERE c.school=? AND m.uid=?',
        id,
        uid,
        id,
        uid,
      )
    case 'class':
      return member(uid, id)
    case 'profile': {
      const u = one('SELECT privacy FROM users WHERE id=? AND active=1', id)
      return (
        u &&
        !blocked(uid, id) &&
        (uid === id ||
          u.privacy === 'members' ||
          (u.privacy === 'friends' && friends(uid, id)))
      )
    }
    case 'photo':
      return photoAccess(uid, photoInfo(id))
    case 'event':
      return member(uid, one('SELECT cid FROM events WHERE id=?', id)?.cid || 0)
    case 'topic': {
      const topic = one(
        "SELECT * FROM posts WHERE id=? AND scope IN ('class','school','group')",
        id,
      )
      return (
        topic &&
        !blocked(uid, topic.uid) &&
        access(uid, topic.scope, topic.target)
      )
    }
    default:
      return false
  }
}
export function discussion(uid, scope, id) {
  if (!access(uid, scope, id)) return null
  const topic =
    scope === 'topic' ? one('SELECT * FROM posts WHERE id=?', id) : null
  const rows = all(
    `SELECT p.*,u.name FROM posts p JOIN users u ON u.id=p.uid WHERE scope=? AND target=? ORDER BY pinned DESC,p.id DESC LIMIT 200`,
    scope,
    id,
  ).filter((p) => !blocked(uid, p.uid))
  if (topic) {
    const preference = one(
      'SELECT watching FROM topic_watches WHERE uid=? AND topic=?',
      uid,
      id,
    )
    topic.watching = preference
      ? Boolean(preference.watching)
      : topic.uid === uid ||
        Boolean(
          one(
            "SELECT 1 FROM posts WHERE scope='topic' AND target=? AND uid=?",
            id,
            uid,
          ),
        )
  }
  return { topic, rows }
}
export function post({ uid, action, b, field, number, check }) {
  if (action === 'deletePost') {
    const id = number('id')
    const post = one(
      "SELECT scope,target FROM posts WHERE id=? AND (uid=? OR (scope='profile' AND target=?))",
      id,
      uid,
      uid,
    )
    const group =
      post?.scope === 'topic'
        ? one(
            "SELECT target FROM posts WHERE id=? AND scope='group'",
            post.target,
          )
        : post?.scope === 'group'
          ? post
          : null
    check(
      post && (!group || inGroup(uid, group.target)),
      'Brak uprawnień do usunięcia wpisu.',
      403,
    )
    run("DELETE FROM posts WHERE id=? OR (scope='topic' AND target=?)", id, id)
    return {}
  }
  if (action === 'watchTopic') {
    const target = number('target')
    check(access(uid, 'topic', target), 'Brak dostępu do dyskusji.', 403)
    check(['follow', 'mute'].includes(b.mode))
    run(
      'INSERT INTO topic_watches(uid,topic,watching) VALUES(?,?,?) ON CONFLICT(uid,topic) DO UPDATE SET watching=excluded.watching',
      uid,
      target,
      Number(b.mode === 'follow'),
    )
    return {}
  }
  const scope = field('scope'),
    target = number('target')
  check(access(uid, scope, target), 'Brak dostępu do dyskusji.', 403)
  const thread = ['class', 'school', 'group'].includes(scope)
  const title = thread ? field('title') : ''
  const pinned = Number(thread && Boolean(b.pinned))
  if (pinned)
    check(
      one(
        'SELECT 1 FROM ' +
          { class: 'classes', school: 'schools', group: 'groups' }[scope] +
          ' WHERE id=? AND owner=?',
        target,
        uid,
      ) || one('SELECT admin FROM users WHERE id=?', uid).admin,
      'Tylko administrator.',
      403,
    )
  const id = run(
    'INSERT INTO posts(uid,scope,target,title,body,pinned,created) VALUES(?,?,?,?,?,?,?)',
    uid,
    scope,
    target,
    title,
    field('body', 4000),
    pinned,
    Date.now(),
  ).lastInsertRowid
  if (thread && b.year)
    run(
      'UPDATE posts SET year=? WHERE id=?',
      number('year', 1800, new Date().getFullYear()),
      id,
    )
  const path = thread
    ? 'topic/' + id
    : (scope === 'profile' ? 'user' : scope) + '/' + target
  const recipients = new Set()
  if (scope === 'class')
    broadcast(target, uid, 'Nowy temat na forum klasy', path)
  if (scope === 'group')
    for (const m of all('SELECT uid FROM group_members WHERE gid=?', target))
      recipients.add(m.uid)
  if (scope === 'school')
    for (const a of all('SELECT uid FROM alumni WHERE school=?', target))
      recipients.add(a.uid)
  if (scope === 'topic')
    recipients.add(one('SELECT uid FROM posts WHERE id=?', target).uid)
  if (scope === 'profile') recipients.add(target)
  if (scope === 'photo') recipients.add(photoInfo(target).uid)
  if (scope === 'event')
    broadcast(
      one('SELECT cid FROM events WHERE id=?', target).cid,
      uid,
      'Dyskusja o spotkaniu',
      path,
    )
  if (!thread && scope !== 'event')
    for (const p of all(
      'SELECT DISTINCT uid FROM posts WHERE scope=? AND target=?',
      scope,
      target,
    ))
      recipients.add(p.uid)
  if (scope === 'topic')
    for (const pref of all(
      'SELECT uid,watching FROM topic_watches WHERE topic=?',
      target,
    )) {
      if (pref.watching) recipients.add(pref.uid)
      else recipients.delete(pref.uid)
    }
  const label =
    scope === 'group'
      ? 'Nowy temat na forum grupy'
      : scope === 'school'
        ? 'Temat w szkole'
        : 'Nowy komentarz'
  for (const other of recipients)
    if (access(other, scope, target)) notice(other, uid, label, path)
  return thread ? { path } : {}
}
