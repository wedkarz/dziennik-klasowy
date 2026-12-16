import { nextId } from './db.js'
import { one, all, run } from './db.js'
import { randomBytes } from 'node:crypto'
import { member, blocked } from './state.js'
export function notice(uid, actor, body, path) {
  if (uid && uid !== actor && !blocked(uid, actor))
    run(
      'INSERT INTO notices(uid,actor,body,path,created) VALUES(?,?,?,?,?)',
      uid,
      actor,
      body,
      path,
      Date.now(),
    )
}
export function broadcast(cid, actor, body, path) {
  for (const m of all('SELECT uid FROM members WHERE cid=?', cid))
    notice(m.uid, actor, body, path)
}
export function community({
  action,
  uid,
  b,
  number,
  field,
  check,
  cid,
  school,
}) {
  const group = cid && one('SELECT * FROM classes WHERE id=?', cid)
  const admin = one('SELECT admin FROM users WHERE id=?', uid).admin
  const owner = group && (group.owner === uid || admin)
  const target = b.target ? number('target') : null
  const role = b.role || 'Uczeń'
  check(['Uczeń', 'Nauczyciel', 'Gość'].includes(role))
  if (action === 'school') {
    const site = field('site', 400, true)
    check(
      !site || (URL.canParse(site) && /^https?:\/\//i.test(site)),
      'Podaj pełny adres strony.',
    )
    return {
      id: run(
        'INSERT INTO schools(name,city,address,site,email,phone,owner,kind,aliases,closed) VALUES(?,?,?,?,?,?,?,?,?,?)',
        field('name'),
        field('city'),
        field('address'),
        site,
        field('email', 254, true),
        field('phone', 30, true),
        uid,
        field('kind', 100, true),
        field('aliases', 500, true),
        b.closed ? 1 : 0,
      ).lastInsertRowid,
    }
  }
  if (action === 'alumni') {
    check(school)
    if (b.leave) run('DELETE FROM alumni WHERE uid=? AND school=?', uid, school)
    else if (
      run('INSERT OR IGNORE INTO alumni VALUES(?,?,?)', school, uid, role)
        .changes
    ) {
      for (const row of all('SELECT uid FROM alumni WHERE school=?', school))
        notice(row.uid, uid, 'Nowa osoba w szkole', 'school/' + school)
    }
    return {}
  }
  if (action === 'history') {
    check(
      school &&
        (admin ||
          one('SELECT 1 FROM schools WHERE id=? AND owner=?', school, uid)),
      'Brak uprawnień.',
      403,
    )
    if (b.site !== undefined) {
      const site = field('site', 400, true)
      check(
        !site || (URL.canParse(site) && /^https?:\/\//i.test(site)),
        'Podaj pełny adres strony.',
      )
      run(
        'UPDATE schools SET site=?,phone=?,email=? WHERE id=?',
        site,
        field('phone', 80, true),
        field('email', 254, true),
        school,
      )
    }
    run(
      'UPDATE schools SET aliases=?,closed=? WHERE id=?',
      field('aliases', 500, true),
      b.closed ? 1 : 0,
      school,
    )
    return {}
  }
  if (action === 'class') {
    check(school)
    const start = number('start', 1800, 2100)
    const mode = b.mode || 'open'
    check(['open', 'moderated', 'private'].includes(mode))
    const id = run(
      'INSERT INTO classes(id,school,name,start,end,owner,mode) VALUES(?,?,?,?,?,?,?)',
      nextId('classes'),
      school,
      field('name', 30).toUpperCase(),
      start,
      number('end', start, 2100),
      uid,
      mode,
    ).lastInsertRowid
    run('INSERT INTO members VALUES(?,?,?)', id, uid, role)
    return { id }
  }
  if (action === 'redeem') {
    const invite = one(
      'SELECT * FROM invitations WHERE code=? AND expires>?',
      field('code'),
      Date.now(),
    )
    check(invite, 'Zaproszenie wygasło lub zostało wykorzystane.')
    check(!blocked(uid, invite.creator))
    run('INSERT OR IGNORE INTO members VALUES(?,?,?)', invite.cid, uid, role)
    run('DELETE FROM invitations WHERE code=?', invite.code)
    run('DELETE FROM requests WHERE cid=? AND uid=?', invite.cid, uid)
    broadcast(invite.cid, uid, 'Nowa osoba w klasie', 'class/' + invite.cid)
    return { path: 'class/' + invite.cid }
  }
  check(group, 'Nie znaleziono klasy.')
  if (action === 'join') {
    if (member(uid, cid)) return {}
    check(group.mode !== 'private', 'Potrzebujesz zaproszenia.', 403)
    if (group.mode === 'moderated') {
      run('INSERT OR REPLACE INTO requests VALUES(?,?,?)', cid, uid, role)
      notice(group.owner, uid, 'Prośba o przyjęcie do klasy', 'class/' + cid)
      return { message: 'Prośba wysłana.' }
    }
    run('INSERT INTO members VALUES(?,?,?)', cid, uid, role)
    if (!group.owner) run('UPDATE classes SET owner=? WHERE id=?', uid, cid)
    broadcast(cid, uid, 'Nowa osoba w klasie', 'class/' + cid)
    return {}
  }
  if (action === 'transfer') {
    check(owner && target && member(target, cid), 'Wybierz członka klasy.', 403)
    run('UPDATE classes SET owner=? WHERE id=?', target, cid)
    run('DELETE FROM invitations WHERE cid=?', cid)
    return {}
  }
  if (action === 'leave' || action === 'exclude') {
    const leaving = action === 'leave' ? uid : target
    check(leaving && member(leaving, cid))
    if (action === 'exclude')
      check(owner && leaving !== group.owner, 'Tylko administrator klasy.', 403)
    run('DELETE FROM members WHERE cid=? AND uid=?', cid, leaving)
    run(
      'DELETE FROM attending WHERE uid=? AND event IN(SELECT id FROM events WHERE cid=?)',
      leaving,
      cid,
    )
    run(
      'DELETE FROM votes WHERE uid=? AND option IN(SELECT o.id FROM options o JOIN events e ON e.id=o.event WHERE e.cid=?)',
      leaving,
      cid,
    )
    run('DELETE FROM invitations WHERE cid=? AND creator=?', cid, leaving)
    if (group.owner === leaving) {
      const next = one(
        'SELECT uid FROM members WHERE cid=? ORDER BY rowid LIMIT 1',
        cid,
      )
      check(next || group.mode === 'open', 'Najpierw zaproś następcę.')
      run('UPDATE classes SET owner=? WHERE id=?', next?.uid || null, cid)
    }
    return {}
  }
  if (action === 'teacher') {
    check(member(uid, cid), 'Dołącz do klasy.', 403)
    const staff = b.staff
      ? number('staff')
      : run('INSERT INTO staff(name) VALUES(?)', field('name')).lastInsertRowid
    const educator = one('SELECT * FROM staff WHERE id=?', staff)
    check(
      educator &&
        (!b.staff ||
          one(
            'SELECT 1 FROM teachers t JOIN members m ON m.cid=t.cid WHERE t.staff=? AND m.uid=?',
            staff,
            uid,
          )),
    )
    if (b.link) {
      check(!educator.account || educator.account === uid)
      check(
        !b.staff ||
          one('SELECT 1 FROM teachers WHERE staff=? AND cid=?', staff, cid),
      )
      check(!b.staff || educator.account === uid)
      run('UPDATE staff SET account=? WHERE id=?', uid, staff)
    }
    run(
      'INSERT INTO teachers(cid,name,subject,staff,tutor) VALUES(?,?,?,?,?)',
      cid,
      educator.name,
      field('subject'),
      staff,
      b.tutor ? 1 : 0,
    )
    return {}
  }
  check(owner, 'Brak uprawnień administratora.', 403)
  if (action === 'decide') {
    const request = one(
      'SELECT * FROM requests WHERE cid=? AND uid=?',
      cid,
      target,
    )
    check(request)
    if (b.accept) broadcast(cid, target, 'Nowa osoba w klasie', 'class/' + cid)
    if (b.accept)
      run(
        'INSERT OR IGNORE INTO members VALUES(?,?,?)',
        cid,
        target,
        request.role,
      )
    run('DELETE FROM requests WHERE cid=? AND uid=?', cid, target)
    notice(
      target,
      uid,
      b.accept ? 'Przyjęto do klasy' : 'Odrzucono prośbę',
      'class/' + cid,
    )
  } else if (action === 'invite') {
    const code = randomBytes(24).toString('hex')
    run(
      'INSERT INTO invitations VALUES(?,?,?,?)',
      code,
      cid,
      uid,
      Date.now() + 604800000,
    )
    return { invite: code }
  } else if (action === 'mode') {
    check(['open', 'moderated', 'private'].includes(b.mode))
    run('UPDATE classes SET mode=? WHERE id=?', b.mode, cid)
    run('DELETE FROM invitations WHERE cid=?', cid)
    run('DELETE FROM requests WHERE cid=?', cid)
  } else if (action === 'merge') {
    const other = one('SELECT * FROM classes WHERE id=?', target)
    check(
      other &&
        target !== cid &&
        other.school === group.school &&
        other.mode === group.mode &&
        (admin || other.owner === uid),
      'Wybierz drugą zarządzaną klasę z tej szkoły o tym samym trybie.',
    )
    run(
      'INSERT OR IGNORE INTO members SELECT ?,uid,role FROM members WHERE cid=?',
      cid,
      target,
    )
    for (const table of ['members', 'requests', 'invitations'])
      run('DELETE FROM ' + table + ' WHERE cid=?', target)
    for (const table of ['messages', 'photos', 'albums', 'events', 'teachers'])
      run('UPDATE ' + table + ' SET cid=? WHERE cid=?', cid, target)
    run(
      "UPDATE posts SET target=? WHERE scope='class' AND target=?",
      cid,
      target,
    )
    run('DELETE FROM classes WHERE id=?', target)
  } else check(false)
  return {}
}
export function relate({ uid, b, number, check }) {
  const target = number('target')
  check(
    uid !== target &&
      one('SELECT id FROM users WHERE id=? AND active=1', target),
  )
  const op = b.op
  const clear = () =>
    run(
      "DELETE FROM relations WHERE status<>'blocked' AND ((uid=? AND other=?) OR (uid=? AND other=?))",
      uid,
      target,
      target,
      uid,
    )
  if (op === 'unblock')
    run(
      "DELETE FROM relations WHERE uid=? AND other=? AND status='blocked'",
      uid,
      target,
    )
  else if (op === 'block') {
    clear()
    run("INSERT OR REPLACE INTO relations VALUES(?,?,'blocked')", uid, target)
    run(
      'DELETE FROM notices WHERE (uid=? AND actor=?) OR (uid=? AND actor=?)',
      uid,
      target,
      target,
      uid,
    )
    return { path: 'friends' }
  } else {
    check(!blocked(uid, target), 'Brak dostępu.', 403)
    if (op === 'request') {
      check(
        !one(
          'SELECT 1 FROM relations WHERE (uid=? AND other=?) OR (uid=? AND other=?)',
          uid,
          target,
          target,
          uid,
        ),
      )
      run("INSERT INTO relations VALUES(?,?,'pending')", uid, target)
      notice(target, uid, 'Zaproszenie do znajomych', 'friends')
    } else if (op === 'accept') {
      check(
        one(
          "SELECT 1 FROM relations WHERE uid=? AND other=? AND status='pending'",
          target,
          uid,
        ),
      )
      clear()
      run(
        "INSERT INTO relations VALUES(?,?,'friend'),(?,?,'friend')",
        uid,
        target,
        target,
        uid,
      )
      notice(target, uid, 'Zaproszenie przyjęte', 'friends')
    } else if (op === 'remove') clear()
    else check(false)
  }
  return {}
}
