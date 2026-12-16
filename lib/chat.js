import { nextId } from './db.js'
import { one, all, run } from './db.js'
import { member, blocked } from './state.js'
import { imageData } from './media.js'

export function attachment(uid, id, check) {
  const m = one('SELECT * FROM messages WHERE id=?', id)
  check(
    uid &&
      m?.attachment &&
      (m.cid ? member(uid, m.cid) : [m.uid, m.recipient].includes(uid)) &&
      !blocked(uid, m.uid) &&
      (!m.recipient || !blocked(uid, m.recipient)),
    'Brak dostępu.',
    403,
  )
  return m.attachment
}
export async function chat({
  uid,
  cid,
  recipient,
  b,
  action,
  number,
  field,
  check,
}) {
  const after = number('after', 0)
  check(Boolean(cid) !== Boolean(recipient))
  const data =
    action === 'send' && b.data
      ? await imageData(field('data', 6000000), check)
      : null
  if (cid) check(member(uid, cid), 'Dołącz do klasy.', 403)
  if (recipient)
    check(
      uid !== recipient &&
        !blocked(uid, recipient) &&
        one('SELECT id FROM users WHERE active=1 AND id=?', recipient),
    )
  if (action === 'send') {
    const body = field('body', 2000, Boolean(data))
    check(one('SELECT id FROM users WHERE active=1 AND id=?', uid))
    run(
      'INSERT INTO messages(id,uid,cid,recipient,body,time,attachment) VALUES(?,?,?,?,?,?,?)',
      nextId('messages'),
      uid,
      cid,
      recipient,
      body,
      Date.now(),
      data,
    )
  }
  const condition = cid
    ? 'cid=?'
    : '((uid=? AND recipient=?) OR (uid=? AND recipient=?))'
  const args = cid ? [cid] : [uid, recipient, recipient, uid]
  const messages = all(
    `SELECT id,uid,cid,recipient,body,time,attachment IS NOT NULL AS attached FROM messages WHERE ${condition} AND id>? AND uid NOT IN (SELECT other FROM relations WHERE status='blocked' AND uid=? UNION SELECT uid FROM relations WHERE status='blocked' AND other=?) ORDER BY id LIMIT 100`,
    ...args,
    after,
    uid,
    uid,
  )
  if (messages.length)
    run(
      'INSERT INTO receipts VALUES(?,?,?) ON CONFLICT(uid,room) DO UPDATE SET last=max(last,excluded.last)',
      uid,
      cid ? 'chat/' + cid : 'dm/' + recipient,
      messages.at(-1).id,
    )
  run(
    'UPDATE users SET seen=? WHERE id=? AND seen<?',
    Date.now(),
    uid,
    Date.now() - 30000,
  )
  return messages
}
