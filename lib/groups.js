import { all, one, run } from './db.js'
import { access } from './discussion.js'
import { blocked } from './state.js'
import { notice } from './community.js'

export function inGroup(uid, id) {
  return (
    !!uid &&
    !!id &&
    !!one(
      'SELECT 1 FROM group_members m JOIN users u ON u.id=m.uid WHERE gid=? AND uid=? AND u.active=1',
      id,
      uid,
    )
  )
}

export function groupState(uid, page, id) {
  if (!uid) return []
  // A member keeps their group even after leaving the school or class.
  const groups = all(
    `WITH schools AS (
       SELECT school FROM alumni WHERE uid=?
       UNION SELECT c.school FROM classes c JOIN members m ON m.cid=c.id WHERE m.uid=?
     ), visible AS (
       SELECT gid FROM group_members WHERE uid=?
       UNION
       SELECT g.id FROM groups g
       WHERE ? IN ('groups','school','group') AND g.school IN (SELECT school FROM schools)
         AND (?='groups' OR (?='school' AND g.school=?) OR (?='group' AND g.id=?))
         AND NOT EXISTS (SELECT 1 FROM relations WHERE status='blocked' AND
           ((uid=? AND other=g.owner) OR (uid=g.owner AND other=?)))
     )
     SELECT g.*, m.uid IS NOT NULL AS joined, r.uid IS NOT NULL AS pending,
       NOT EXISTS (SELECT 1 FROM group_members x WHERE x.gid=g.id AND x.uid<>g.owner) AS solo
     FROM visible v JOIN groups g ON g.id=v.gid
     LEFT JOIN group_members m ON m.gid=g.id AND m.uid=?
     LEFT JOIN group_requests r ON r.gid=g.id AND r.uid=?
     ORDER BY g.id DESC`,
    uid,
    uid,
    uid,
    page,
    page,
    page,
    id,
    page,
    id,
    uid,
    uid,
    uid,
    uid,
  ).map(({ joined, pending, owner, solo, ...group }) => ({
    ...group,
    owner: owner === uid,
    canDelete: owner === uid && Boolean(solo),
    status: joined ? 'member' : pending ? 'pending' : 'none',
    members: [],
    requests: [],
  }))
  const mine = new Map(
    groups.filter((g) => g.status === 'member').map((g) => [g.id, g]),
  )
  if (!mine.size) return groups
  const rows = all(
    `WITH people AS (
       SELECT m.gid,m.uid,'members' AS kind FROM group_members m
       JOIN group_members viewer ON viewer.gid=m.gid AND viewer.uid=?
       UNION ALL
       SELECT r.gid,r.uid,'requests' FROM group_members viewer
       JOIN groups g ON g.id=viewer.gid AND viewer.uid=g.owner
       JOIN group_requests r ON r.gid=g.id WHERE viewer.uid=?
     )
     SELECT p.gid,p.kind,u.id,u.name,
       u.active=1 AND NOT EXISTS (
         SELECT 1 FROM relations WHERE status='blocked' AND
         ((uid=? AND other=u.id) OR (uid=u.id AND other=?))
       ) AND (p.kind='requests' OR u.id=? OR u.privacy='members' OR
         (u.privacy='friends' AND EXISTS (SELECT 1 FROM relations WHERE uid=? AND other=u.id AND status='friend'))) AS visible
     FROM people p JOIN users u ON u.id=p.uid
     ORDER BY visible DESC,CASE WHEN visible THEN fold(u.name) END,u.id`,
    uid,
    uid,
    uid,
    uid,
    uid,
    uid,
  )
  for (const { gid, kind, id, name, visible } of rows) {
    const group = mine.get(gid)
    if (visible) group[kind].push({ id, name })
    else if (group.owner && kind === 'members')
      group.members.push({ id, name: 'Ukryty profil', hidden: true })
  }
  return groups
}

function deleteEmptyGroup(id) {
  run(
    `DELETE FROM posts WHERE scope='topic' AND target IN
    (SELECT id FROM posts WHERE scope='group' AND target=?)`,
    id,
  )
  run("DELETE FROM posts WHERE scope='group' AND target=?", id)
  run('DELETE FROM notices WHERE path=?', 'group/' + id)
  run('DELETE FROM groups WHERE id=?', id)
}

export function removeGroupAccount(uid) {
  run('DELETE FROM group_requests WHERE uid=?', uid)
  run('DELETE FROM group_members WHERE uid=?', uid)
  for (const { id } of all('SELECT id FROM groups WHERE owner=?', uid)) {
    const next = one(
      'SELECT uid FROM group_members m JOIN users u ON u.id=m.uid WHERE gid=? ORDER BY u.active DESC,m.rowid LIMIT 1',
      id,
    )
    if (next) run('UPDATE groups SET owner=? WHERE id=?', next.uid, id)
    else deleteEmptyGroup(id)
  }
}

export function groupAction({ action, uid, b, school, check, field, number }) {
  if (action === 'createGroup') {
    check(
      school && access(uid, 'school', school),
      'Dołącz do szkoły lub klasy.',
      403,
    )
    const dated = field('start', 4, true) || field('end', 4, true)
    const start = dated ? number('start', 1800, 2100) : null
    const end = dated ? number('end', start, 2100) : null
    const id = run(
      'INSERT INTO groups(school,name,description,start,end,owner) VALUES(?,?,?,?,?,?)',
      school,
      field('name'),
      field('description', 1000, true),
      start,
      end,
      uid,
    ).lastInsertRowid
    run('INSERT INTO group_members(gid,uid) VALUES(?,?)', id, uid)
    return { id, path: 'group/' + id }
  }
  const id = number('id')
  const group = one('SELECT * FROM groups WHERE id=?', id)
  const path = 'group/' + id
  check(group, 'Brak dostępu do grupy.', 403)
  if (action === 'joinGroup') {
    if (inGroup(uid, id)) return { path }
    check(
      access(uid, 'school', group.school) && !blocked(uid, group.owner),
      'Brak dostępu do grupy.',
      403,
    )
    if (
      run('INSERT OR IGNORE INTO group_requests(gid,uid) VALUES(?,?)', id, uid)
        .changes
    )
      notice(group.owner, uid, 'Prośba o przyjęcie do grupy', path)
    return { path }
  }
  if (action === 'leaveGroup') {
    if (group.owner === uid) {
      check(
        !one('SELECT 1 FROM group_members WHERE gid=? AND uid<>?', id, uid),
        'Najpierw przekaż grupę innej osobie.',
      )
      deleteEmptyGroup(id)
    } else {
      const canceled = run(
        'DELETE FROM group_requests WHERE gid=? AND uid=?',
        id,
        uid,
      )
      const left = run(
        'DELETE FROM group_members WHERE gid=? AND uid=?',
        id,
        uid,
      )
      check(canceled.changes || left.changes, 'Brak dostępu do grupy.', 403)
    }
    return { path: 'school/' + group.school }
  }
  check(group.owner === uid, 'Tylko administrator grupy.', 403)
  const target = number('target')
  check(target !== uid, 'Brak dostępu.', 403)
  if (action === 'excludeGroup') {
    check(
      run('DELETE FROM group_members WHERE gid=? AND uid=?', id, target)
        .changes,
      'Wybierz członka grupy.',
      403,
    )
    return { path }
  }
  check(!blocked(uid, target), 'Brak dostępu.', 403)
  if (action === 'decideGroup') {
    check(typeof b.accept === 'boolean')
    check(
      run('DELETE FROM group_requests WHERE gid=? AND uid=?', id, target)
        .changes,
      'Nie ma takiej prośby.',
    )
    if (b.accept) {
      check(
        access(target, 'school', group.school) &&
          one('SELECT 1 FROM users WHERE id=? AND active=1', target),
        'Osoba nie należy już do szkoły.',
        403,
      )
      run('INSERT INTO group_members(gid,uid) VALUES(?,?)', id, target)
    }
    notice(
      target,
      uid,
      b.accept ? 'Przyjęto do grupy' : 'Odrzucono prośbę o przyjęcie do grupy',
      b.accept ? path : 'school/' + group.school,
    )
  } else if (action === 'transferGroup') {
    check(
      inGroup(target, id) && access(uid, 'profile', target),
      'Wybierz członka grupy.',
      403,
    )
    run('UPDATE groups SET owner=? WHERE id=?', target, id)
    notice(target, uid, 'Przekazano Ci zarządzanie grupą', path)
  } else check(false)
  return { path }
}
