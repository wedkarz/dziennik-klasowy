import { one, all, run } from './db.js'
import { member } from './state.js'
import { notice, broadcast } from './community.js'
export function events({ cid, uid, action, b, number, field, check }) {
  check(cid)
  function proposal() {
    const timestamp = Date.parse(field('date'))
    check(timestamp > Date.now(), 'Wybierz przyszły termin.')
    return [field('place'), new Date(timestamp).toISOString()]
  }
  if (action === 'event') {
    const [place, date] = proposal()
    const title = field('title')
    const id = run(
      'INSERT INTO events VALUES(NULL,?,?,?,?,?)',
      cid,
      uid,
      title,
      place,
      date,
    ).lastInsertRowid
    run('INSERT INTO attending VALUES(?,?)', id, uid)
    run(
      "INSERT INTO albums(uid,cid,event,name,privacy) VALUES(?,?,?,?,'group')",
      uid,
      cid,
      id,
      title,
    )
    run('INSERT INTO options VALUES(NULL,?,?,?)', id, place, date)
    broadcast(cid, uid, 'Zaproszenie na spotkanie', 'event/' + id)
    return { id, path: 'event/' + id }
  }
  const event = number('event')
  const current = one('SELECT * FROM events WHERE cid=? AND id=?', cid, event)
  check(
    current && Date.parse(current.date) > Date.now(),
    'Spotkanie już się odbyło.',
  )
  if (action === 'rsvp') {
    run(
      b.yes
        ? 'INSERT OR IGNORE INTO attending VALUES(?,?)'
        : 'DELETE FROM attending WHERE event=? AND uid=?',
      event,
      uid,
    )
  } else if (action === 'propose') {
    run('INSERT INTO options VALUES(NULL,?,?,?)', event, ...proposal())
    broadcast(cid, uid, 'Nowa propozycja terminu', 'event/' + event)
  } else if (action === 'inviteEvent') {
    const target = number('target')
    check(member(target, cid))
    notice(target, uid, 'Zaproszenie na spotkanie', 'event/' + event)
    return { message: 'Zaproszenie zapisane.' }
  } else {
    const option = number('option')
    const item = one(
      'SELECT * FROM options WHERE id=? AND event=?',
      option,
      event,
    )
    check(item && Date.parse(item.date) > Date.now())
    if (action === 'vote')
      run(
        b.withdraw
          ? 'DELETE FROM votes WHERE option=? AND uid=?'
          : 'INSERT OR IGNORE INTO votes VALUES(?,?)',
        option,
        uid,
      )
    else if (action === 'choose') {
      check(
        current.uid === uid ||
          one('SELECT 1 FROM classes WHERE id=? AND owner=?', cid, uid),
        'Tylko organizator.',
        403,
      )
      run(
        'UPDATE events SET date=?,place=? WHERE id=?',
        item.date,
        item.place,
        event,
      )
      run('DELETE FROM attending WHERE event=?', event)
      run('INSERT INTO attending VALUES(?,?)', event, uid)
      broadcast(
        cid,
        uid,
        'Zmiana terminu lub miejsca. Potwierdź udział.',
        'event/' + event,
      )
    } else check(false)
  }
  return {}
}
export function eventData(uid) {
  const options = all(
    `SELECT o.*,count(v.uid) AS votes,max(v.uid=?) AS voted FROM options o JOIN events e ON e.id=o.event JOIN members m ON m.cid=e.cid LEFT JOIN votes v ON v.option=o.id WHERE m.uid=? GROUP BY o.id`,
    uid,
    uid,
  )
  const reminders = all(
    `SELECT e.* FROM events e JOIN attending a ON a.event=e.id JOIN members m ON m.cid=e.cid AND m.uid=a.uid WHERE a.uid=? AND e.date BETWEEN ? AND ?`,
    uid,
    new Date().toISOString(),
    new Date(Date.now() + 86400000).toISOString(),
  )
  return { options, reminders }
}
