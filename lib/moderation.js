import { one, all, run } from './db.js'
import { removePhoto, photoInfo } from './media.js'
import { access } from './discussion.js'
import { member } from './state.js'
import { notice } from './community.js'
function lookup(kind, id) {
  if (kind === 'photo') return photoInfo(id)
  if (kind === 'post') return one('SELECT * FROM posts WHERE id=?', id)
  if (kind === 'user')
    return one('SELECT id,name,bio,active FROM users WHERE id=?', id)
  if (kind === 'message')
    return one(
      'SELECT id,uid,cid,recipient,body,time FROM messages WHERE id=?',
      id,
    )
}
export function moderate({ uid, action, b, field, number, check }) {
  if (action === 'report') {
    const kind = field('kind'),
      id = number('target')
    const item = lookup(kind, id)
    check(item)
    const allowed =
      kind === 'post'
        ? access(uid, item.scope, item.target)
        : kind === 'message'
          ? item.cid
            ? member(uid, item.cid)
            : item.recipient === uid
          : access(uid, kind === 'user' ? 'profile' : kind, id)
    check(allowed, 'Brak dostępu.', 403)
    run(
      'INSERT INTO reports(uid,kind,target,reason,created) VALUES(?,?,?,?,?)',
      uid,
      kind,
      id,
      field('reason', 1000),
      Date.now(),
    )
    return { message: 'Zgłoszenie przekazano moderatorom.' }
  }
  check(
    one('SELECT admin FROM users WHERE id=?', uid).admin,
    'Tylko dla moderatorów.',
    403,
  )
  if (action === 'queue')
    return all(
      'SELECT * FROM reports ORDER BY decision IS NULL DESC,id DESC LIMIT 200',
    ).map((r) => ({ ...r, item: r.decision ? null : lookup(r.kind, r.target) }))
  if (action === 'restoreUser') {
    const target = number('target')
    check(
      one(
        'SELECT 1 FROM users WHERE id=? AND active=0 AND email IS NOT NULL',
        target,
      ),
    )
    run('UPDATE users SET active=1 WHERE id=?', target)
    run(
      "INSERT INTO reports(uid,kind,target,reason,created,reviewer,decision,reviewed) VALUES(?,'user',?,'Przywrócenie konta',?,?,'restore',?)",
      uid,
      target,
      Date.now(),
      uid,
      Date.now(),
    )
    return {}
  }
  const id = number('id')
  const r = one('SELECT * FROM reports WHERE id=? AND decision IS NULL', id)
  check(r, 'Zgłoszenie już rozpatrzone.')
  const target = r.target
  const decision = field('decision')
  check(['dismiss', 'remove', 'suspend', 'restore'].includes(decision))
  if (decision === 'suspend' || decision === 'restore') {
    check(
      r.kind === 'user' &&
        target !== uid &&
        one(
          'SELECT 1 FROM users WHERE id=? AND admin=0 AND email IS NOT NULL',
          target,
        ),
    )
    run(
      'UPDATE users SET active=? WHERE id=?',
      Number(decision === 'restore'),
      target,
    )
    run('DELETE FROM sessions WHERE uid=?', target)
    run('DELETE FROM resets WHERE uid=?', target)
  } else if (decision === 'remove') {
    check(r.kind !== 'user')
    if (r.kind === 'photo') removePhoto(target)
    if (r.kind === 'post')
      run(
        "DELETE FROM posts WHERE id=? OR (target=? AND scope='topic')",
        target,
        target,
      )
    if (r.kind === 'message') run('DELETE FROM messages WHERE id=?', target)
  }
  run(
    'UPDATE reports SET reviewer=?,decision=?,reviewed=? WHERE id=?',
    uid,
    decision,
    Date.now(),
    id,
  )
  notice(r.uid, uid, 'Rozpatrzono Twoje zgłoszenie', 'messages')
  return {}
}
