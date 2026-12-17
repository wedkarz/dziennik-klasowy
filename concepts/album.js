const hosted =
  location.protocol.startsWith('http') &&
  new URLSearchParams(location.search).get('d') === '21'
let book = null,
  schoolIndex = 0,
  albumScope = 'all',
  albumYear = 'all',
  albumEdit = false,
  flip = false,
  dirtyBook = false
const tokenName = 'dk-album-session'

const escapeText = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const me = () =>
  book?.user ? people.findIndex((a) => a.owner === book.user) : -1
const permitted = (admin) => !!book?.user && book.user === admin
const mine = () => book?.claims.filter((q) => q.login === book.user) || []
const pending = () =>
  book?.claims.filter(
    (q) => q.status === 'pending' && permitted(classes[q.group]?.admin),
  ) || []
const currentSchool = () => book?.schools[schoolIndex]
let revision = 0,
  afterLogin = null
async function syncBook(payload) {
  const n = ++revision
  const grant = new URLSearchParams(location.search).has('social')
  if (grant) history.replaceState(null, '', '?d=21' + location.hash)
  const response = await fetch('/book', {
    method: payload ? 'POST' : 'GET',
    headers: {
      'X-DK-Grant': grant ? '1' : '0',
      Authorization: 'Bearer ' + (sessionStorage.getItem(tokenName) || ''),
      'Content-Type': 'application/json',
    },
    body: payload ? JSON.stringify(payload) : undefined,
  })
  const next = await response.json()
  if (next.verification) return 'verification'
  if (next.error) throw new Error(next.error)
  if (n !== revision && !payload) return
  if (next.token) sessionStorage.setItem(tokenName, next.token)
  if (!next.user) sessionStorage.removeItem(tokenName)
  book = next
  people.splice(
    0,
    people.length,
    ...next.people.map((p) => ({ ...p, name: escapeText(p.name) })),
  )
  classes.splice(0, classes.length, ...next.classes)
  periods = next.periods
  records.splice(
    0,
    records.length,
    ...next.photos.map((p) => [
      p.year,
      p.date,
      p.key,
      escapeText(p.title),
      escapeText(p.description),
      p.group,
    ]),
  )
  if (!classes[c]) c = 0
  const photoId = location.hash.match(/^#photos\/(\d+)/)?.[1]
  const shot = next.photos[photoId]
  if (!payload && shot && shot.school !== classes[c].school)
    c = shot.group ?? classes.findIndex((cl) => cl.school === shot.school)
  schoolIndex = classes[c].school ?? 0
  if (!available(y).includes(c)) {
    y = classes[c].start
    at = begin(y)
  }
  dirtyBook = false
  return next.result
}
function bookChanged() {
  if (!hosted) return
  if (
    dialog.open ||
    [...document.querySelectorAll('main .album-form textarea')].some(
      (el) => el.value,
    ) ||
    document.activeElement?.matches('input,textarea')
  ) {
    dirtyBook = true
    return
  }
  syncBook()
    .then(() => {
      if (!dialog.open) render()
    })
    .catch(() => {})
}
function bookForm(op, fields, caption = 'Zapisz', extra = '') {
  return `<form data-book="${op}" class="album-form" ${extra}>${fields}<output role="alert"></output><button class="primary">${caption}</button></form>`
}
const hidden = (key, val) =>
  `<input type="hidden" name="${key}" value="${val}">`
const textArea = (key, title, value = '', max = 1200) =>
  `<label>${title}<textarea name="${key}" required maxlength="${max}">${escapeText(value)}</textarea></label>`
function auth(register = false) {
  const providers = (book?.providers || [])
    .map(
      (k) =>
        '<a class="provider" href="/auth/' +
        k +
        '">Kontynuuj z ' +
        (k === 'google' ? 'Google' : 'Facebookiem') +
        '</a>',
    )
    .join('')
  const email = register
    ? field('email', 'E-mail', '', 'email')
    : field('email', 'E-mail lub dawny login', '')
  const password = field(
    'password',
    'Hasło (minimum 10 znaków)',
    '',
    'password',
  )
  show(
    '<h2>' +
      (register ? 'Załóż konto' : 'Zaloguj się') +
      '</h2>' +
      providers +
      bookForm(
        register ? 'register' : 'login',
        email +
          (register ? field('login', 'Publiczny pseudonim', '') : '') +
          password,
        register ? 'Załóż konto' : 'Zaloguj się',
      ) +
      b(
        register ? 'login' : 'signup',
        register ? 'Mam już konto' : 'Utwórz konto',
        'link',
      ),
  )
}
function accountView() {
  if (!book?.user) return auth()
  const id = me()
  show(`<h2>${book.user}</h2>${id >= 0 ? b('person:' + id, people[id].name + ' · Mój profil', 'period') : '<p>Odszukaj swój wpis w klasie i wybierz „To ja”.</p>'}
 ${mine()
   .map(
     (q) =>
       `<p>${people[q.student].name} · ${{ pending: 'Oczekuje', approved: 'Zatwierdzono', rejected: 'Odrzucono' }[q.status]}</p>`,
   )
   .join('')}
 ${pending()
   .map(
     (q) =>
       `<article><strong>${people[q.student].name} · ${className(q.group)}</strong><p>${q.login} · ${escapeText(q.note)}</p>${bookForm('decision', hidden('key', q.key) + '<select name="decision" aria-label="Decyzja" required><option value="">Wybierz decyzję</option><option value="yes">Zatwierdź</option><option value="no">Odrzuć</option></select>', 'Zapisz decyzję')}</article>`,
   )
   .join('')}
 ${book.auth.email ? '<p>E-mail · ' + escapeText(book.auth.email) + '</p>' : bookForm('addEmail', field('email', 'E-mail', '', 'email'), 'Dodaj adres e-mail')}
 ${book.auth.hasPassword ? '' : bookForm('setPassword', field('password', 'Hasło (minimum 10 znaków)', '', 'password'), 'Ustaw hasło')}
 ${bookForm('logout', '', 'Wyloguj się')}`)
}
function personRights(i) {
  const p = people[i]
  if (!hosted) return b('enroll:' + i, 'Edytuj przebieg nauki', 'link')
  if (permitted(p.owner))
    return `<p>${escapeText(p.bio)}</p>${b('editProfile:' + i, 'Edytuj mój profil', 'link')}${b('enroll:' + i, 'Edytuj przebieg nauki', 'link')}`
  if (p.owner) return '<p>Profil potwierdzony · ' + escapeText(p.bio) + '</p>'
  if (mine().some((q) => q.student === i && q.status === 'pending'))
    return '<p>Wniosek czeka na decyzję administratora klasy.</p>'
  if (me() >= 0) return ''
  return b('identify:' + i, 'To ja', 'primary')
}
function schoolSelect() {
  const s = currentSchool()
  return `<h2>Moje szkoły</h2>${book.schools.map((v, i) => b('switchSchool:' + i, escapeText(v.name) + '<small>' + escapeText(v.city) + ' · administrator ' + v.admin + '</small>', 'period')).join('')}
 ${permitted(s.admin) ? b('schoolEdit', 'Edytuj szkołę', 'link') : ''}${b('createSchool', 'Dodaj szkołę', 'primary')}`
}
function selectClass(i) {
  c = i
  schoolIndex = classes[c].school ?? 0
  if (!available(y).includes(c)) {
    y = classes[c].end - 1
    at = y + '-10-01'
  }
  albumScope = String(c)
  albumYear = 'all'
}
function bookAction(a, k) {
  const i = +k
  if (
    a === 'photo' ||
    (a === 'room' && k?.startsWith('p')) ||
    a === 'reverse'
  ) {
    const n = a === 'room' ? +k.slice(1) : i
    dialog.close()
    flip = a === 'reverse'
    albumEdit = false
    if (historyPage() !== 'photos') {
      albumScope = historyPage() === 'classes' ? String(c) : 'all'
      albumYear = 'all'
    }
    const hash = '#photos/' + n + (flip ? '/back' : '')
    if (location.hash === hash) render()
    else location.hash = hash
    return true
  }
  if (a === 'photos' || a === 'classAlbum') {
    dialog.close()
    albumScope = a === 'photos' ? 'all' : String(c)
    albumYear = 'all'
    albumEdit = false
    if (location.hash === '#photos') render()
    else location.hash = 'photos'
    return true
  }
  if (a === 'galleryBack') {
    location.hash = 'photos'
    return true
  }
  if (a === 'turn') {
    flip = !flip
    render()
    return true
  }
  if (a === 'photoClass') {
    selectClass(i)
    y = records[+location.hash.split('/')[1]][0]
    at = y + '-10-01'
    goTo('classes')
    return true
  }
  if (a === 'caption') {
    if (book?.user) {
      albumEdit = !albumEdit
      render()
    } else if (hosted) auth()
    else show('<p>Włącz serwer podglądu.</p>')
    return true
  }
  if (!hosted) return false
  if (
    ['newPerson', 'createClass', 'add', 'identify', 'createSchool'].includes(
      a,
    ) &&
    !book?.user
  ) {
    afterLogin = [a, k]
    auth()
    return true
  }
  const s = currentSchool()
  switch (a) {
    case 'signup':
      auth(true)
      break
    case 'login':
      auth()
      break
    case 'account':
      afterLogin = null
      accountView()
      break
    case 'schools':
      show(schoolSelect())
      break
    case 'switchSchool':
      selectClass(classes.findIndex((cl) => cl.school === i))
      goTo('classes')
      break
    case 'schoolEdit':
      show(
        '<h2>Dane szkoły</h2>' +
          bookForm(
            'renameSchool',
            field('name', 'Nazwa', escapeText(s.name)) +
              field('city', 'Miasto', escapeText(s.city)),
          ),
      )
      break
    case 'createSchool':
      show(
        '<h2>Szkoła i pierwsza klasa</h2>' +
          bookForm(
            'school',
            field('name', 'Nazwa szkoły', '') +
              field('city', 'Miasto', '') +
              field('letter', 'Oddział', 'A') +
              field('start', 'Rok rozpoczęcia', y, 'number') +
              field('end', 'Rok ukończenia', y + 4, 'number'),
          ),
      )
      break
    case 'editProfile':
      show(
        '<h2>Mój profil</h2>' +
          bookForm(
            'profile',
            hidden('id', i) +
              field('name', 'Imię i nazwisko', people[i].name) +
              textArea('bio', 'O mnie', people[i].bio, 400).replace(
                'required',
                '',
              ),
          ),
      )
      break
    case 'identify': {
      const options = periodList(i)
        .map((p) => p.group)
        .filter((j) => !permitted(classes[j].admin))
      if (!options.length) {
        show(
          '<h2>To ja</h2><p>Administrator nie może zatwierdzić własnego wniosku.</p>',
        )
        break
      }
      show(
        '<h2>To ja · ' +
          people[i].name +
          '</h2><p>Administrator klasy rozpatrzy prośbę o przypisanie profilu do konta ' +
          book.user +
          '.</p>' +
          bookForm(
            'claim',
            hidden('id', i) +
              '<label>Klasa<select name="group">' +
              opts(
                options.map((j) => [
                  j,
                  className(j) + ' · ' + classes[j].admin,
                ]),
                c,
              ) +
              '</select></label>' +
              textArea('note', 'Wiadomość dla administratora', '', 300),
            'Wyślij wniosek',
          ),
      )
      break
    }
    case 'add': {
      const schoolOnly = albumScope === 'school' && historyPage() === 'photos'
      const j =
        Number.isInteger(+albumScope) && historyPage() === 'photos'
          ? +albumScope
          : c
      show(
        '<h2>Dodaj zdjęcie</h2>' +
          bookForm(
            'photo',
            hidden('group', j) +
              '<label>Album<select name="scope"><option value="class">Klasa ' +
              className(j) +
              '</option><option value="school" ' +
              (schoolOnly ? 'selected' : '') +
              '>Szkoła</option></select></label><label>Rok szkolny<select name="year">' +
              opts(
                years
                  .filter((t) => available(t).includes(j))
                  .map((t) => [t, term(t)]),
                y,
              ) +
              '</select></label><input name="file" type="file" accept="image/png,image/jpeg,image/webp" required>' +
              field('title', 'Tytuł', '') +
              textArea('description', 'Opis (opcjonalnie)').replace(
                'required',
                '',
              ),
            'Dodaj zdjęcie',
          ),
      )
      break
    }
    default:
      return false
  }
  return true
}
function albumList() {
  return records
    .map((_, i) => i)
    .filter(
      (i) =>
        (!book || book.photos[i].school === schoolIndex) &&
        (albumScope === 'all' ||
          (albumScope === 'school'
            ? records[i][5] == null
            : records[i][5] === +albumScope)) &&
        (albumYear === 'all' || +albumYear === records[i][0]),
    )
    .sort(
      (a, b) =>
        records[b][0] - records[a][0] ||
        Number(records[b][2].startsWith('upload-')) -
          Number(records[a][2].startsWith('upload-')),
    )
}
function thumb(i) {
  const r = records[i]
  return b(
    'photo:' + i,
    pic(r[2], r[3], 'thumb') +
      '<strong>' +
      r[3] +
      '</strong><small>' +
      scope(i) +
      ' · ' +
      term(r[0]) +
      ' · ' +
      icon('chat-circle') +
      ' ' +
      (book?.photos[i].comments.length || 0) +
      '</small>',
    'album-photo',
  )
}
function classAlbum() {
  const ids = records.map((_, i) => i).filter((i) => records[i][5] === c)
  return `<section class="class-album">${row('<h2>Zdjęcia klasy · ' + ids.length + '</h2>', b('add', icon('plus') + 'Dodaj zdjęcie', 'primary'))}
 <div class="contact-sheet">${ids.slice(0, 4).map(thumb).join('')}</div>
 ${ids.length ? b('classAlbum', 'Zobacz cały album ' + icon('arrow-right'), 'link') : '<p>Dodaj pierwszą fotografię tej klasy.</p>'}
 </section>`
}
function albumPage() {
  const key = location.hash.split('/')[1]
  if (key && /^\d+$/.test(key) && records[+key]) return photoPage(+key)
  const ids = albumList()
  return `<section class="book-page archive">${row('<h1>Zdjęcia</h1>', b('add', icon('plus') + 'Dodaj zdjęcie', 'primary'))}
 <div class="filters"><label>Album <select data-album="scope">${opts([['all', 'Wszystkie zdjęcia'], ['school', 'Szkolne'], ...classes.flatMap((cl, i) => ((cl.school ?? 0) === schoolIndex ? [[String(i), 'Klasa ' + className(i)]] : []))], albumScope)}</select></label>
 <label>Rok <select data-album="year">${opts([['all', 'Wszystkie lata'], ...years.map((t) => [String(t), term(t)])], albumYear)}</select></label></div>
 <div class="contact-sheet">${ids.map(thumb).join('') || '<p>Brak zdjęć w tym albumie.</p>'}</div></section>`
}
function photoPage(i) {
  const r = records[i],
    p = book?.photos[i]
  let ids = albumList()
  if (!ids.includes(i)) ids = [i]
  const n = ids.indexOf(i)
  return `<section class="book-page archive">
 ${row(b('galleryBack', icon('arrow-left') + 'Album', 'link'), '<div class="photo-pager">' + b('photo:' + ids[(n + ids.length - 1) % ids.length], icon('arrow-left'), '', 'Poprzednie zdjęcie') + (n + 1) + ' / ' + ids.length + b('photo:' + ids[(n + 1) % ids.length], icon('arrow-right'), '', 'Następne zdjęcie') + '</div>')}
 <div class="photo-spread"><section><div class="negative">${flip ? '<div class="backprint"><p>' + (backs[i] || r[4]) + '</p><strong>' + r[3] + '</strong></div>' : img(i)}</div>
 ${row(b('turn', icon('rows') + 'Odwróć'), r[5] != null ? b('photoClass:' + r[5], 'Profil klasy ' + label(r[5], r[0]) + ' ↗', 'link') : scope(i))}
 <div class="negatives">${ids.map((j) => b('photo:' + j, pic(records[j][2], records[j][3], 'thumb'), j === i ? 'chosen' : '', records[j][3])).join('')}</div></section>
 <aside><small>${scope(i)} · ${term(r[0])}</small><h2>${r[3]}</h2><p>${r[4]}</p>
 ${p?.versions.length ? '<details><summary>Historia opisu</summary>' + p.versions.map((v) => '<p>' + escapeText(v.previous) + '<small>Zmiana · ' + v.user + '</small></p>').join('') + '</details>' : ''}
 ${albumEdit ? bookForm('description', hidden('id', i) + hidden('version', p.versions.length) + textArea('description', 'Opis', p.description)) : b('caption', icon('pencil-simple') + 'Uzupełnij opis', 'link')}
 <h3>Komentarze · ${p?.comments.length || 0}</h3>
 ${(p?.comments || []).map((q) => '<p class="remark"><b>' + q.user + '</b> ' + escapeText(q.body) + '</p>').join('')}
 ${book?.user ? bookForm('comment', hidden('id', i) + textArea('body', 'Twój komentarz'), 'Dodaj komentarz') : hosted ? b('login', 'Zaloguj się, by komentować', 'primary') : '<p>Uruchom serwer podglądu, aby komentować.</p>'}
 </aside></div></section>`
}

async function submitBook(form, fd) {
  const values = Object.fromEntries(fd)
  const op = form.dataset.book || form.dataset.edit
  const submit = form.querySelector('button.primary')
  if (submit.disabled) return
  submit.disabled = true
  try {
    const payload = {
      ...values,
      op,
      id: Number(values.id || 0),
      group: Number(values.group ?? c),
    }
    if (op === 'photo') {
      if (values.file.size > 6000000)
        throw new Error('Wybierz zdjęcie do 6 MB.')
      payload.year = +values.year
      payload.schoolOnly = values.scope === 'school'
      payload.src = await new Promise((ok, fail) => {
        const reader = new FileReader()
        reader.onload = () => ok(reader.result)
        reader.onerror = fail
        reader.readAsDataURL(values.file)
      })
    }
    if (op === 'attendance') {
      const old = periods[+values.old]
      Object.assign(payload, {
        fresh: values.student === '-1',
        id: Math.max(0, +values.student),
        oldGroup: old?.group,
        oldFrom: old?.from,
        oldTo: old?.to,
        replace: !!values.replace,
      })
    }
    if (op === 'cohort' || op === 'school')
      Object.assign(payload, {
        start: +values.start,
        end: +values.end,
        letter: values.letter.trim().toUpperCase(),
      })
    if (op === 'decision') payload.accept = values.decision === 'yes'
    if (op === 'description') payload.version = +values.version
    const result = await syncBook(payload)
    if (result === 'verification') {
      if (!form.elements.code)
        form
          .querySelector('output')
          .insertAdjacentHTML('beforebegin', field('code', 'Kod z e-maila', ''))
      form.elements.code.focus()
      return
    }
    dialog.close()
    albumEdit = false
    if (op === 'school' || op === 'cohort') {
      selectClass(result)
      goTo('classes')
    } else if (op === 'attendance') {
      selectClass(payload.group)
      chooseDate(values.from)
    } else if (op === 'photo') {
      albumScope = payload.schoolOnly ? 'school' : String(payload.group)
      albumYear = 'all'
      flip = false
      location.hash = 'photos/' + result
    } else {
      render()
      if (['decision', 'claim'].includes(op)) accountView()
      if (['login', 'register'].includes(op) && afterLogin) {
        const action = afterLogin
        afterLogin = null
        bookAction(...action)
      }
      if (op === 'profile') handle('person:' + payload.id)
    }
  } catch (e) {
    form.querySelector('output').textContent = e.message
  } finally {
    submit.disabled = false
  }
}
function accountButton() {
  if (!hosted)
    return b(
      'person:' + actor,
      person(actor) +
        '<span>' +
        people[actor].name +
        '<small>Mój profil</small></span>',
      'me',
      'Mój profil',
    )
  return b(
    'account',
    icon('user') +
      '<span>' +
      (book?.user || 'Zaloguj się') +
      '<small>' +
      (pending().length ? 'Wnioski · ' + pending().length : 'Moje konto') +
      '</small></span>',
    'me',
    'Moje konto',
  )
}
function schoolButton() {
  const s = currentSchool()
  return b(
    'schools',
    '<strong>' +
      escapeText(s?.name || school) +
      '</strong><span>' +
      escapeText(s?.city || 'Kraków') +
      '</span>',
    'exlibris',
    'Szkoły',
  )
}
