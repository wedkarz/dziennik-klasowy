import { nextId } from './db.js'
import sharp from 'sharp'
import { one, all, run } from './db.js'
import { member, blocked, photoAccess, friends } from './state.js'
import { broadcast, notice } from './community.js'
export async function imageData(data, check) {
  const buffer = Buffer.from(data, 'base64')
  try {
    const image = sharp(buffer, {
      limitInputPixels: 12000000,
      failOn: 'warning',
    })
    const info = await image.metadata()
    check(info.format === 'jpeg' && info.width <= 4096 && info.height <= 4096)
    await image.stats()
    return buffer
  } catch {
    check(false, 'Uszkodzone zdjęcie lub nieprawidłowy format JPEG.')
  }
}
export const photoInfo = (id) =>
  one('SELECT id,uid,cid,school,title,album FROM photos WHERE id=?', id)
export function removePhoto(id) {
  run("DELETE FROM posts WHERE scope='photo' AND target=?", id)
  run('DELETE FROM tags WHERE photo=?', id)
  run('DELETE FROM photos WHERE id=?', id)
  run('UPDATE users SET avatar=NULL WHERE avatar=?', id)
  run('UPDATE users SET childhood=NULL WHERE childhood=?', id)
}
export function media(
  { action, b, field, number, uid, check, cid, school },
  data,
) {
  if (action === 'album') {
    const privacy = field('privacy')
    check(['group', 'friends', 'private'].includes(privacy) && !(cid && school))
    if (b.id) {
      run(
        'UPDATE albums SET name=?,privacy=? WHERE id=? AND uid=?',
        field('name'),
        privacy,
        number('id'),
        uid,
      )
      return {}
    }
    const event = b.event ? number('event') : null
    if (event)
      check(cid && one('SELECT 1 FROM events WHERE id=? AND cid=?', event, cid))
    return {
      id: run(
        'INSERT INTO albums(uid,cid,school,event,name,privacy) VALUES(?,?,?,?,?,?)',
        uid,
        cid,
        school,
        event,
        field('name'),
        privacy,
      ).lastInsertRowid,
    }
  }
  if (action === 'upload') {
    check(
      !(school && cid) &&
        (!cid || member(uid, cid)) &&
        one('SELECT 1 FROM users WHERE id=? AND active=1', uid),
    )
    const album = b.album ? number('album') : null
    if (album)
      check(
        one(
          'SELECT 1 FROM albums WHERE id=? AND cid IS ? AND school IS ? AND (uid=? OR (event IS NOT NULL AND privacy=?))',
          album,
          cid,
          school,
          uid,
          'group',
        ),
      )
    const id = run(
      'INSERT INTO photos(id,uid,cid,school,title,year,data,album,created) VALUES(?,?,?,?,?,?,?,?,?)',
      nextId('photos'),
      uid,
      cid,
      school,
      field('title'),
      number('year', 1800, 2100),
      data,
      album,
      Date.now(),
    ).lastInsertRowid
    const path = 'photo/' + id
    if (
      cid &&
      (!album ||
        one("SELECT 1 FROM albums WHERE id=? AND privacy='group'", album))
    )
      broadcast(cid, uid, 'Nowe zdjęcie w klasie', path)
    if (!cid && !school)
      for (const r of all(
        "SELECT other FROM relations WHERE uid=? AND status='friend'",
        uid,
      ))
        if (photoAccess(r.other, photoInfo(id)))
          notice(r.other, uid, 'Nowe zdjęcie znajomej osoby', path)
    return { id }
  }
  const id = number('id')
  const p = photoInfo(id)
  check(photoAccess(uid, p), 'Brak dostępu.', 403)
  if (action === 'editPhoto') {
    check(p.uid === uid, 'Tylko autor może poprawić podpis i rok.', 403)
    run(
      'UPDATE photos SET title=?,year=? WHERE id=? AND uid=?',
      field('title'),
      number('year', 1800, 2100),
      id,
      uid,
    )
    return { message: 'Zapisano podpis i rok.' }
  }
  if (action === 'remove') {
    check(p.uid === uid)
    removePhoto(id)
    return {
      path: p.cid
        ? 'class/' + p.cid
        : p.school
          ? 'school/' + p.school
          : 'user/' + uid,
    }
  }
  if (action === 'portrait') {
    check(p.uid === uid && !p.cid && !p.school)
    run(
      b.childhood
        ? 'UPDATE users SET childhood=? WHERE id=?'
        : 'UPDATE users SET avatar=? WHERE id=?',
      id,
      uid,
    )
    return { path: 'user/' + uid }
  }
  if (action === 'tag') {
    const target = b.target ? number('target') : null
    if (target)
      check(
        (target === uid ||
          friends(uid, target) ||
          (p.cid && member(target, p.cid))) &&
          photoAccess(target, p) &&
          !blocked(uid, target),
        'Ta osoba nie ma dostępu do fotografii.',
      )
    else check(p.cid, 'Osoby bez konta można opisywać w klasie.')
    run(
      'INSERT INTO tags(photo,uid,target,x,y,label,accepted) VALUES(?,?,?,?,?,?,?)',
      id,
      uid,
      target,
      number('x', 0, 100),
      number('y', 0, 100),
      target ? '' : field('label', 60),
      Number(target === uid || !target),
    )
    notice(target, uid, 'Potwierdź oznaczenie na zdjęciu', 'photo/' + id)
  } else if (action === 'tagDecision') {
    const tag = one(
      'SELECT * FROM tags WHERE photo=? AND id=?',
      id,
      number('tag'),
    )
    check(tag)
    if (b.accept) {
      check(tag.target === uid)
      run('UPDATE tags SET accepted=1 WHERE id=?', tag.id)
    } else {
      check([p.uid, tag.uid, tag.target].includes(uid))
      run('DELETE FROM tags WHERE id=?', tag.id)
    }
  } else check(false)
  return {}
}
