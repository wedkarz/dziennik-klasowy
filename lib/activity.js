import { all, one, run } from './db.js'
import { access } from './discussion.js'
import { blocked } from './state.js'
export function activity(uid) {
  if (!uid) return []
  return all(
    'SELECT * FROM notices WHERE uid=? ORDER BY id DESC LIMIT 100',
    uid,
  ).filter((n) => {
    const [scope, id] = n.path.split('/')
    return (
      !blocked(uid, n.actor) &&
      (['class', 'friends', 'messages'].includes(scope) ||
        access(uid, scope === 'user' ? 'profile' : scope, Number(id)))
    )
  })
}
export function unread(uid) {
  if (!uid) return []
  return all(
    `WITH inbox AS (
 SELECT id,uid,CASE WHEN cid IS NULL THEN 'dm/'||uid ELSE 'chat/'||cid END AS room FROM messages
 WHERE (recipient=? OR cid IN (SELECT cid FROM members WHERE uid=?)) AND uid<>?
 AND uid NOT IN(SELECT other FROM relations WHERE status='blocked' AND uid=? UNION SELECT uid FROM relations WHERE status='blocked' AND other=?)
 ) SELECT i.room,count(*) AS total FROM inbox i LEFT JOIN receipts r ON i.room=r.room AND r.uid=?
 WHERE i.id>coalesce(r.last,0) GROUP BY i.room`,
    uid,
    uid,
    uid,
    uid,
    uid,
    uid,
  )
}
export function mark(uid, ids, check) {
  check(
    Array.isArray(ids) &&
      ids.length > 0 &&
      ids.length <= 100 &&
      ids.every((id) => Number.isSafeInteger(id) && id > 0),
  )
  run(
    `UPDATE notices SET seen=1 WHERE uid=? AND id IN (${ids.map(() => '?').join(',')})`,
    uid,
    ...ids,
  )
  return {}
}
