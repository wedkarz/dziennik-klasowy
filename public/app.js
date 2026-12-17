const $ = (selector) => document.querySelector(selector)
const main = $('main'),
  dialog = $('dialog')
let db, timer, toastTimer
const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
    .replaceAll('>', '&gt;')
const shapes = {
  book: 'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20 M5 9L9 10 M15 10L19 9',
  school:
    'M2 21H22 M4 21V10L12 5L20 10V21 M12 5V1L17 2L12 3 M10 21V16H14V21 M7 12V14 M17 12V14 M12 10V11',
  people:
    'M15 21V19Q15 15 8.5 15T2 19V21 M12 8A3.5 3.5 0 1 1 5 8A3.5 3.5 0 1 1 12 8 M16 5Q22 8 16 11 M17 15Q22 16 22 21',
  chat: 'M3 4H21V17H10L4 21V17H3Z M7 9H17 M7 12H13',
  search: 'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10 M15 15L21 21',
  arrow: 'M4 12H20 M14 6L20 12L14 18',
  photo: 'M2 6H7L9 3H15L17 6H22V20H2Z M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13',
  pin: 'M12 22Q-3 7 12 2Q27 7 12 22 M14 10A2 2 0 1 1 10 10A2 2 0 1 1 14 10',
  calendar: 'M3 5H21V21H3Z M3 10H21 M8 3V7 M16 3V7 M8 15L11 18L16 13',
}
const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${shapes[k]}"/></svg>`
const button = (action, label, id = '', cls = '') =>
  `<button class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`
const school = (id) => db.schools.find((s) => s.id === id)
const person = (id) => db.users.find((u) => u.id === id)
const joined = (cid, uid = db.uid) =>
  db.members.some((m) => m.cid === cid && m.uid === uid)
const className = (c) => `Klasa ${esc(c.name)} · ${c.start}–${c.end}`
const date = (value) =>
  new Date(value).toLocaleString('pl-PL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
function notify(message) {
  const alert = $('[role=alert]')
  alert.textContent = message
  alert.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (alert.hidden = true), 4500)
}
async function api(action, data = {}) {
  const response = await fetch('/api/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error)
  return result
}
function anniversaries() {
  const now = new Date().getFullYear()
  return db.classes
    .filter((c) => joined(c.id) && c.end < now && (now - c.end) % 5 === 0)
    .map(
      (c) =>
        '<div class="card"><h3>' +
        esc(c.name) +
        ' · ' +
        (now - c.end) +
        '. rocznica ukończenia szkoły</h3>' +
        button('event', 'Zaplanuj zjazd', c.id) +
        '</div>',
    )
    .join('')
}
function timeline(scope, id) {
  const entries = db.photos
    .filter((p) => (scope === 'class' ? p.cid === id : p.school === id))
    .map((p) => ({ year: p.year, text: p.title, path: 'photo/' + p.id }))
  for (const post of db.discussion?.rows || [])
    if (post.year)
      entries.push({
        year: post.year,
        text: post.title,
        path: 'topic/' + post.id,
      })
  if (scope === 'class')
    for (const e of db.events.filter((e) => e.cid === id))
      entries.push({
        year: new Date(e.date).getFullYear(),
        text: e.title,
        path: 'event/' + e.id,
      })
  const add = db.discussion
    ? form(
        'post',
        'Zapisz wspomnienie',
        { scope, target: id },
        year('year', 'Rok') +
          input('title', 'Wydarzenie') +
          '<label>Wspomnienie<textarea name="body" required></textarea></label>',
      )
    : ''
  return panel(
    scope === 'class' ? 'Kapsuła czasu' : 'Kronika szkoły',
    entries
      .sort((a, b) => a.year - b.year)
      .map(
        (e) =>
          '<a class="entry" href="#' +
          e.path +
          '">' +
          e.year +
          ' · ' +
          esc(e.text) +
          '</a>',
      )
      .join('') + add,
  )
}
function activity() {
  const reminders = db.reminders
    .map(
      (e) =>
        '<a class="entry" href="#event/' +
        e.id +
        '">W ciągu doby · ' +
        esc(e.title) +
        ' · ' +
        date(e.date) +
        '</a>',
    )
    .join('')
  const markBatch = (batch, label) => {
    const ids = batch.filter((n) => !n.seen).map((n) => n.id)
    return ids.length
      ? form('mark', label + ' (' + ids.length + ')', { ids })
      : ''
  }
  const entries = db.notices.map(
    (n) =>
      '<a class="entry" href="#' +
      esc(n.path) +
      '">' +
      (!n.seen ? '● ' : '') +
      esc(n.body) +
      ' · ' +
      esc(person(n.actor)?.name || 'Dziennik') +
      '<small>' +
      date(n.created) +
      '</small></a>' +
      (n.seen ? '' : form('mark', 'Oznacz jako przeczytane', { ids: [n.id] })),
  )
  const unread = db.unread
    .map(
      (r) =>
        '<a class="entry" href="#' +
        esc(r.room) +
        '">Nowe wiadomości (' +
        r.total +
        ') · ' +
        esc(
          r.room.startsWith('dm/')
            ? person(Number(r.room.split('/')[1]))?.name || 'Rozmowa'
            : 'Czat klasy',
        ) +
        '</a>',
    )
    .join('')
  return (
    title(
      'Aktualności',
      markBatch(db.notices.slice(0, 30), 'Oznacz najnowsze jako przeczytane'),
    ) +
    (reminders +
      unread +
      entries.slice(0, 30).join('') +
      (entries.length > 30
        ? panel(
            'Starsze powiadomienia',
            markBatch(db.notices.slice(30), 'Oznacz starsze jako przeczytane') +
              entries.slice(30).join(''),
          )
        : '') || '<p>Dołącz do klasy, aby śledzić nowe zdjęcia i dyskusje.</p>')
  )
}
function report(kind, target) {
  return db.uid
    ? panel(
        'Zgłoś',
        form(
          'report',
          'Wyślij zgłoszenie',
          { kind, target },
          input('reason', 'Powód'),
        ),
      )
    : ''
}
async function moderation() {
  const rows = await api('queue')
  const labels = {
    remove: 'Usuń treść',
    dismiss: 'Oddal',
    suspend: 'Zawieś konto',
    restore: 'Przywróć konto',
    deleted: 'Usunięto',
  }
  return (
    title('Moderacja') +
    panel(
      'Przywróć zawieszone konto',
      form(
        'restoreUser',
        'Przywróć',
        {},
        input('target', 'Numer konta', 'number'),
      ),
    ) +
    rows
      .map((r) => {
        const decision = (key) =>
          form(
            'review',
            labels[key],
            { id: r.id, decision: key },
            '',
            'Zapisać decyzję?',
          )
        return (
          '<article class="entry"><h3>#' +
          r.id +
          ' · ' +
          esc(r.kind) +
          ' ' +
          r.target +
          '</h3><p>' +
          esc(r.reason) +
          '</p><small>' +
          date(r.created) +
          ' · zgłasza ' +
          r.uid +
          '</small>' +
          (r.decision
            ? esc(labels[r.decision]) +
              ' · ' +
              date(r.reviewed) +
              ' · ' +
              (r.reviewer || 'system')
            : '<p>' +
              esc(r.item?.title || r.item?.name || '') +
              ' ' +
              esc(r.item?.body || r.item?.bio || '') +
              '</p>' +
              (r.kind === 'photo'
                ? '<img class="large" src="/photo/' +
                  r.target +
                  '" alt="Zgłoszone zdjęcie">'
                : '') +
              decision('dismiss') +
              decision(
                r.kind === 'user'
                  ? r.item?.active
                    ? 'suspend'
                    : 'restore'
                  : 'remove',
              )) +
          '</article>'
        )
      })
      .join('')
  )
}
function header() {
  $('header').innerHTML = `<div class="wrap bar">
    <a class="brand" href="#home">${icon('book')}Dziennik Klasowy</a>
    <nav>${db.admin ? '<a href="#admin">Moderacja</a>' : ''}<a href="#schools">Szkoły</a><a href="#classes">Klasy</a><a href="#people">Osoby</a>
    ${db.uid ? `<a href="#groups">Grupy</a><a href="#friends">Znajomi</a><a href="#messages">Wiadomości (${db.unread.reduce((sum, r) => sum + r.total, 0)})</a><a href="#meet">Spotkania</a><a href="#home">Aktualności (${db.notices.filter((n) => !n.seen).length})</a>` : '<a href="#how">Jak to działa?</a>'}</nav>
    <div class="actions">${db.uid ? `<a href="#user/${db.uid}">${esc(person(db.uid).name)}</a>${button('logout', 'Wyloguj', '', 'plain')}` : button('login', 'Zaloguj się', '', 'plain') + button('register', 'Załóż konto')}</div></div>`
}
function search(value = '') {
  return `<form class="search" data-form="search">${icon('search')}<input name="query" aria-label="Szukaj" placeholder="Nazwa szkoły, miasto lub nazwisko" value="${esc(value)}"><button>Szukaj ${icon('arrow')}</button></form>`
}
function home() {
  return `<section class="paper"><div class="wrap hero">
    <div><h1>Odnajdź swoją<br><em>szkolną paczkę</em></h1>
    <p>Znajdź swoją szkołę i klasę, wróć do wspólnych wspomnień i umów się na spotkanie po latach.</p>
    ${search()}<small>Nie widzisz swojej szkoły? ${button('school', 'Dodaj szkołę', '', 'link')}</small></div>
    <figure><img src="/class.jpg" alt="Ilustracyjne zdjęcie klasy przed szkołą"><figcaption>Klasa IV B, 1998 r. <span>♡</span></figcaption></figure>
  </div></section>
  <section class="wrap how" id="how"><h2>Jak to działa?</h2><div class="steps">
  ${[
    [
      'school',
      'Znajdź swoją szkołę',
      'Wyszukaj szkołę i dołącz do klasy ze swojego rocznika.',
      'schools',
    ],
    [
      'people',
      'Odnajdź znajomych',
      'Zobacz, kto już tu jest. Napisz do koleżanek i kolegów.',
      'people',
    ],
    [
      'calendar',
      'Spotkajcie się po latach',
      'Ustalcie termin na klasowym czacie i zorganizujcie spotkanie.',
      'meet',
    ],
  ]
    .map(
      ([key, title, desc, path]) =>
        `<a href="#${path}"><i>${icon(key)}</i><div><h3>${title}</h3><p>${desc}</p></div></a>`,
    )
    .join('')}
  </div></section>`
}
const title = (name, action = '') =>
  `<div class="row"><h2>${name}</h2>${action}</div>`
const grid = (items, empty = 'Brak wyników.') =>
  items.length ? `<div class="grid">${items.join('')}</div>` : `<p>${empty}</p>`
const card = (url, key, name, desc, photo) =>
  `<a class="card" href="#${url}">${photo ? `<img loading="lazy" src="/photo/${photo.id}" alt="">` : icon(key)}<h3>${name}</h3>${esc(desc)}</a>`
const schoolCard = (s) =>
  card(
    'school/' + s.id,
    'school',
    esc(s.name),
    s.city + ' · ' + s.address,
    db.photos.find((p) => p.school === s.id),
  )
const classCard = (c) =>
  card(
    'class/' + c.id,
    'book',
    className(c),
    school(c.school).name + ' · ' + school(c.school).city,
  )
function userCard(u) {
  const group = db.classes.find((c) => joined(c.id, u.id))
  return card(
    'user/' + u.id,
    'people',
    esc(u.name) +
      (u.nickname ? ' „' + esc(u.nickname) + '”' : '') +
      (u.seen > Date.now() - 120000 ? ' · online' : ''),
    group
      ? school(group.school).city + ' · ' + group.name + ' · ' + group.end
      : '',
    db.photos.find((p) => p.id === u.avatar) ||
      db.photos.find((p) => !p.cid && !p.school && p.uid === u.id),
  )
}
const gate = () =>
  `<p>Zaloguj się, żeby zobaczyć osoby i skontaktować się z nimi.</p>${button('login', 'Zaloguj się')}`
function directory(page, q) {
  const schools = db.schools.filter((s) => db.results.schools.includes(s.id))
  const classes = db.classes.filter((c) => db.results.classes.includes(c.id))
  const users = db.users.filter((u) => db.results.users.includes(u.id))
  const teachers = db.teachers.filter((t) =>
    (t.name + ' ' + t.subject).toLowerCase().includes(q.toLowerCase()),
  )
  const link = (offset) =>
    '#' + page + '/' + encodeURIComponent(q) + '/' + offset
  const sections = {
    schools:
      title('Szkoły', button('school', '+ Dodaj szkołę')) +
      '<p>Wpisz miasto, część nazwy lub numer RSPO. Możesz połączyć kilka słów.</p>' +
      grid(schools.map(schoolCard)),
    classes:
      (page === 'classes' && db.uid && classes.some((c) => joined(c.id))
        ? title('Moje klasy') +
          grid(classes.filter((c) => joined(c.id)).map(classCard))
        : '') +
      title('Klasy', button('class', '+ Dodaj klasę')) +
      grid(classes.map(classCard)),
    people:
      title('Osoby') +
      (db.uid
        ? '<p>Spróbuj połączyć szkolny pseudonim albo dawne nazwisko z miastem, szkołą lub rocznikiem.</p>' +
          grid(users.map(userCard)) +
          (teachers.length
            ? title('Nauczyciele') +
              grid(
                teachers.map((t) =>
                  card(
                    'class/' + t.cid,
                    'book',
                    esc(t.name),
                    t.subject +
                      ' · ' +
                      db.classes.find((c) => c.id === t.cid).name,
                  ),
                ),
              )
            : '')
        : gate()),
  }
  return (
    search(q) +
    (sections[page] || Object.values(sections).join('')) +
    '<div class="row">' +
    (db.offset
      ? '<a href="' + link(db.offset - 24) + '">← Poprzednie</a>'
      : '') +
    (db.more ? '<a href="' + link(db.offset + 24) + '">Następne →</a>' : '') +
    '</div>'
  )
}
function albumsFor(kind, id) {
  return db.albums.filter((a) =>
    kind === 'group'
      ? a.cid === id
      : kind === 'building'
        ? a.school === id
        : !a.school && !a.cid && a.uid === id,
  )
}
function albumFields(a = {}) {
  return (
    input(
      'name',
      'Nazwa albumu',
      'text',
      'required value="' + esc(a.name) + '"',
    ) +
    select(
      'privacy',
      'Widoczność',
      {
        group: 'Jak w galerii',
        friends: 'Tylko znajomi z dostępem',
        private: 'Tylko ja',
      },
      a.privacy,
    )
  )
}
function photoCards(list) {
  return grid(
    list.map(
      (p) =>
        `<article><a href="#photo/${p.id}" class="preview"><img loading="lazy" src="/photo/${p.id}" alt="${esc(p.title)}"><h3>${esc(p.title)} · ${p.year}</h3></a></article>`,
    ),
    'Jeszcze nie ma zdjęć.',
  )
}
function album(list, kind, id, allow = true) {
  const params =
    kind === 'group' ? { cid: id } : kind === 'building' ? { school: id } : {}
  const albums = albumsFor(kind, id)
  return (
    title('Zdjęcia', allow ? button(kind, '+ Dodaj zdjęcia', id) : '') +
    (allow && db.uid
      ? panel('Utwórz album', form('album', 'Utwórz', params, albumFields()))
      : '') +
    albums
      .map((a) =>
        panel(
          a.name + ' · ' + list.filter((p) => p.album === a.id).length,
          (a.uid === db.uid
            ? form('album', 'Zapisz', { id: a.id }, albumFields(a))
            : '') + photoCards(list.filter((p) => p.album === a.id)),
        ),
      )
      .join('') +
    photoCards(list.filter((p) => !p.album))
  )
}
function discussion(scope, id) {
  const forum = ['class', 'school', 'group'].includes(scope)
  const data = db.discussion
  if (!data) return ''
  const topic = data.topic
  const canPin =
    db.admin ||
    (scope === 'group'
      ? db.groups.find((g) => g.id === id)?.owner
      : (scope === 'class' ? db.classes.find((c) => c.id === id) : school(id))
          ?.owner === db.uid)
  const fields =
    (forum
      ? input('title', 'Temat') +
        (canPin ? input('pinned', 'Ogłoszenie', 'checkbox', '') : '')
      : '') +
    '<label>Treść<textarea name="body" required maxlength="4000"></textarea></label>'
  return (
    (topic
      ? '<a href="#' +
        topic.scope +
        '/' +
        topic.target +
        '">← Forum</a>' +
        title(
          esc(topic.title),
          form(
            'watchTopic',
            topic.watching ? 'Wycisz wątek' : 'Obserwuj wątek',
            {
              target: id,
              mode: topic.watching ? 'mute' : 'follow',
            },
          ),
        ) +
        '<p class="text">' +
        esc(topic.body) +
        '</p>'
      : title(forum ? 'Forum' : 'Komentarze')) +
    panel(
      forum ? 'Rozpocznij dyskusję' : 'Dodaj komentarz',
      form('post', 'Opublikuj', { scope, target: id }, fields),
    ) +
    data.rows
      .map(
        (p) =>
          '<article class="entry">' +
          (forum
            ? '<a href="#topic/' +
              p.id +
              '"><h3>' +
              (p.pinned ? 'Ogłoszenie · ' : '') +
              esc(p.title) +
              '</h3></a>'
            : '') +
          '<small>' +
          esc(p.name) +
          ' · ' +
          date(p.created) +
          '</small><p class="text">' +
          esc(p.body) +
          '</p>' +
          (p.uid === db.uid || (scope === 'profile' && id === db.uid)
            ? form(
                'deletePost',
                'Usuń',
                { id: p.id },
                '',
                'Usunąć wpis wraz z odpowiedziami?',
              )
            : '') +
          (p.uid !== db.uid ? report('post', p.id) : '') +
          '</article>',
      )
      .join('')
  )
}
function photoNavigation(p) {
  const album = db.albums.find((a) => a.id === p.album)
  const back = album?.event
    ? 'event/' + album.event
    : p.cid
      ? 'class/' + p.cid
      : p.school
        ? 'school/' + p.school
        : 'user/' + p.uid
  const list = db.photos.filter(
    (other) =>
      other.album === p.album &&
      other.cid === p.cid &&
      other.school === p.school &&
      (p.cid || p.school || other.uid === p.uid),
  )
  const index = list.findIndex((other) => other.id === p.id)
  const link = (photo, label) =>
    photo ? `<a href="#photo/${photo.id}">${label}</a>` : ''
  return (
    `<a href="#${back}">← ${album?.event ? 'Zjazd' : 'Galeria'}</a>` +
    (album ? ' · ' + esc(album.name) : '') +
    (list.length > 1
      ? `<nav class="photo-nav" aria-label="Zdjęcia w galerii">
          ${link(list[index - 1], '← Poprzednie')}
          <span>${index + 1} z ${list.length}</span>
          ${link(list[index + 1], 'Następne →')}
        </nav>`
      : '')
  )
}
function photoPage(p) {
  const id = p.id
  const own = p.uid === db.uid
  const tagName = (t) => esc(t.label || person(t.target)?.name || 'Osoba')
  const tags = db.tags
    .map((t, i) => {
      const data = { id, tag: t.id }
      const name = t.target
        ? '<a href="#user/' +
          t.target +
          '">' +
          esc(person(t.target)?.name || 'Profil') +
          '</a>'
        : esc(t.label)
      return (
        `<article id="tag-${t.id}" class="photo-person">
          <button type="button" data-locate="pin-${t.id}" aria-label="Pokaż na zdjęciu — ${tagName(t)}">${i + 1}</button> ` +
        name +
        (!t.accepted ? ' · czeka na potwierdzenie' : '') +
        (!t.accepted && t.target === db.uid
          ? form('tagDecision', 'Potwierdź', { ...data, accept: true })
          : '') +
        ([t.uid, t.target, p.uid].includes(db.uid)
          ? form('tagDecision', 'Usuń oznaczenie', data)
          : '') +
        '</article>'
      )
    })
    .join('')
  const choices = db.users.filter(
    (u) =>
      u.id === db.uid ||
      db.relations.some((r) => r.id === u.id && r.status === 'friend') ||
      (p.cid && joined(p.cid, u.id)),
  )
  return (
    photoNavigation(p) +
    title(esc(p.title) + ' · ' + p.year) +
    (db.tags.length
      ? '<button id="toggle-pins" type="button" aria-expanded="true" aria-controls="pins">Ukryj pinezki</button>'
      : '') +
    '<div class="picture"><img id="picture" class="large" src="/photo/' +
    id +
    '" alt="' +
    esc(p.title) +
    '">' +
    '<div id="pins">' +
    db.tags
      .map(
        (t, i) =>
          `<button type="button" id="pin-${t.id}" class="pin" data-locate="tag-${t.id}" data-x="${t.x}" data-y="${t.y}" title="${tagName(t)}" aria-label="${i + 1}. ${tagName(t)}">${i + 1}</button>`,
      )
      .join('') +
    '</div></div>' +
    (own
      ? panel(
          'Popraw podpis i rok',
          form(
            'editPhoto',
            'Zapisz',
            { id },
            input(
              'title',
              'Podpis',
              'text',
              `required value="${esc(p.title)}"`,
            ) + year('year', 'Rok wykonania', p.year),
          ),
        )
      : '') +
    (own && !p.cid && !p.school
      ? form('portrait', 'Ustaw jako współczesne', { id }) +
        form('portrait', 'Ustaw jako szkolne', { id, childhood: true })
      : '') +
    (own ? form('remove', 'Usuń zdjęcie', { id }, '', 'Usunąć zdjęcie?') : '') +
    (db.uid
      ? title('Kto jest na zdjęciu?') +
        tags +
        '<p>Wskaż osobę na zdjęciu i wybierz jej profil.</p>' +
        form(
          'tag',
          'Oznacz',
          { id },
          '<input type="hidden" name="x" required><input type="hidden" name="y" required>' +
            select('target', 'Osoba', {
              ...(p.cid ? { '': 'Osoba bez konta' } : {}),
              ...Object.fromEntries(choices.map((u) => [u.id, u.name])),
            }) +
            (p.cid
              ? input('label', 'Podpis osoby bez konta', 'text', '')
              : '') +
            '<output id="position"></output>',
        )
      : '')
  )
}
function portraits(u) {
  return (
    '<div class="grid">' +
    [
      [u.childhood, 'Wtedy'],
      [u.avatar, 'Dziś'],
    ]
      .filter(([id]) => id)
      .map(
        ([id, label]) =>
          '<a class="card" href="#photo/' +
          id +
          '"><img src="/photo/' +
          id +
          '" alt="' +
          label +
          '">' +
          label +
          '</a>',
      )
      .join('') +
    '</div>'
  )
}

function relationship(id) {
  const rel = db.relations.find((r) => r.id === id)
  const act = (op, label) => form('relate', label, { target: id, op })
  if (rel?.status === 'blocked') return act('unblock', 'Odblokuj')
  return (
    (!rel
      ? act('request', 'Zaproś do znajomych')
      : rel.status === 'incoming'
        ? act('accept', 'Przyjmij') + act('remove', 'Odrzuć')
        : act(
            'remove',
            rel.status === 'pending'
              ? 'Cofnij zaproszenie'
              : 'Usuń ze znajomych',
          )) + act('block', 'Zablokuj')
  )
}
function friendsPage() {
  const groups = {
    incoming: 'Zaproszenia',
    friend: 'Znajomi',
    pending: 'Wysłane zaproszenia',
    blocked: 'Zablokowani',
  }
  return (
    Object.entries(groups)
      .map(([key, titleText]) => {
        const cards = db.relations
          .filter((r) => r.status === key)
          .map(
            (r) =>
              '<div class="card">' +
              (person(r.id)
                ? '<a href="#user/' +
                  r.id +
                  '">' +
                  esc(person(r.id).name) +
                  '</a>'
                : esc(r.name)) +
              '<br>' +
              relationship(r.id) +
              '</div>',
          )
        return cards.length || key === 'friend'
          ? title(titleText) + grid(cards, 'Znajdź znajomych w swojej klasie.')
          : ''
      })
      .join('') +
    title('Możesz ich znać') +
    grid(
      db.users
        .filter(
          (u) =>
            u.id !== db.uid &&
            !db.relations.some((r) => r.id === u.id) &&
            db.members.some((m) => m.uid === u.id && joined(m.cid)),
        )
        .map(userCard),
    )
  )
}

function profile(u) {
  const own = u.id === db.uid
  return (
    title(
      esc(u.name) +
        (u.nickname ? ' „' + esc(u.nickname) + '”' : '') +
        (u.seen > Date.now() - 120000 ? ' · online' : ''),
      own ? '' : `<a class="btn" href="#dm/${u.id}">Napisz wiadomość</a>`,
    ) +
    (own
      ? ''
      : relationship(u.id) +
        (db.mutual.length
          ? title('Wspólni znajomi') +
            grid(
              db.users
                .filter((x) => db.mutual.some((m) => m.id === x.id))
                .map(userCard),
            )
          : '')) +
    (own
      ? button('edit', 'Edytuj profil', u.id) +
        panel(
          'Ustawienia konta',
          db.hasPassword
            ? button('erase', 'Usuń konto', u.id, 'link')
            : button('setPassword', 'Ustaw hasło do logowania', u.id),
        )
      : '') +
    portraits(u) +
    [
      ['Dawniej', u.former],
      ['Pochodzę z', u.hometown],
      ['Mieszkam w', u.city],
      ['O mnie', u.bio],
      ['Dziś', u.today],
    ]
      .filter(([, v]) => v)
      .map(
        ([label, v]) =>
          '<p><strong>' + label + '</strong> · ' + esc(v) + '</p>',
      )
      .join('') +
    title(
      'Historia edukacji',
      own ? '<a href="#schools">Znajdź szkołę →</a>' : '',
    ) +
    grid(
      db.classes.filter((c) => joined(c.id, u.id)).map(classCard),
      own
        ? 'Wyszukaj szkołę i wybierz swoją klasę, aby zobaczyć jej zdjęcia, czat i spotkania.'
        : 'Brak widocznych klas.',
    ) +
    album(
      db.photos.filter((p) => p.uid === u.id && !p.cid && !p.school),
      'personal',
      u.id,
      own,
    )
  )
}
function schoolClasses(id) {
  const groups = new Map()
  for (const c of db.classes) {
    if (c.school !== id) continue
    if (!groups.has(c.end)) groups.set(c.end, [])
    groups.get(c.end).push(c)
  }
  const heading = title('Klasy', button('class', '+ Dodaj klasę', id))
  if (!groups.size) return heading + '<p>Załóż pierwszą klasę w tej szkole.</p>'
  const years = [...groups.keys()].sort((a, b) => b - a)
  return (
    heading +
    '<label class="school-year">Rok ukończenia szkoły<select id="school-year">' +
    '<option value="">Wszystkie roczniki</option>' +
    years.map((end) => `<option>${end}</option>`).join('') +
    '</select></label>' +
    years
      .map((end) => {
        const classes = groups
          .get(end)
          .sort(
            (a, b) =>
              a.name.localeCompare(b.name, 'pl', { numeric: true }) ||
              a.start - b.start,
          )
        return `<section class="cohort" data-year="${end}"><h3>Rocznik ${end}</h3>${grid(classes.map(classCard))}</section>`
      })
      .join('')
  )
}
document.addEventListener('change', ({ target }) => {
  if (target.id !== 'school-year') return
  for (const section of document.querySelectorAll('.cohort'))
    section.hidden = !!target.value && target.value !== section.dataset.year
})
function inSchool(id) {
  return (
    db.alumni.some((a) => a.school === id && a.uid === db.uid) ||
    db.classes.some((c) => c.school === id && joined(c.id))
  )
}
const groupYears = (g) =>
  g.start ? (g.start === g.end ? g.start : g.start + '–' + g.end) : ''
function groupCard(g) {
  const status = g.owner
    ? 'Zarządzasz grupą'
    : { member: 'W grupie', pending: 'Wysłano prośbę' }[g.status]
  return card(
    'group/' + g.id,
    'people',
    esc(g.name),
    [school(g.school)?.name, groupYears(g), status].filter(Boolean).join(' · '),
  )
}
function groupsPage() {
  const list = (status) => db.groups.filter((g) => g.status === status)
  const pending = list('pending')
  const schools = db.schools.filter((s) => inSchool(s.id))
  return (
    title('Moje grupy', '<a href="#schools">Znajdź szkołę →</a>') +
    grid(
      list('member').map(groupCard),
      'Jeszcze nie należysz do żadnej grupy.',
    ) +
    (pending.length
      ? title('Wysłane prośby') + grid(pending.map(groupCard))
      : '') +
    title('Grupy w moich szkołach') +
    grid(list('none').map(groupCard), 'Brak kolejnych grup do odkrycia.') +
    title('Załóż grupę') +
    (schools.length
      ? '<p>Wybierz szkołę, w której chcesz założyć grupę.</p>' +
        grid(schools.map(schoolCard))
      : '<p>Najpierw <a class="link" href="#schools">dołącz do szkoły lub klasy</a>.</p>')
  )
}
function schoolGroups(id) {
  if (!db.uid) return ''
  const groups = db.groups.filter((g) => g.school === id)
  const allowed = inSchool(id)
  if (!allowed && !groups.length) return ''
  const fields =
    input('name', 'Nazwa grupy', 'text', 'required maxlength="150"') +
    '<label>Opis (opcjonalnie)<textarea name="description" maxlength="1000"></textarea></label>' +
    '<fieldset><legend>Lata działalności (opcjonalnie)</legend>' +
    input('start', 'Od roku', 'number', 'min="1800" max="2100"') +
    input('end', 'Do roku', 'number', 'min="1800" max="2100"') +
    '</fieldset>'
  return (
    title('Grupy w szkole', '<a href="#groups">Wszystkie moje grupy →</a>') +
    grid(
      groups.map(groupCard),
      'Załóż pierwszą grupę, np. koło teatralne albo drużynę siatkówki.',
    ) +
    (allowed
      ? panel(
          'Załóż grupę',
          form('createGroup', 'Utwórz grupę', { school: id }, fields),
        )
      : '')
  )
}
function groupPage(g) {
  if (!g)
    return '<p>Grupa jest niedostępna.</p><a href="#groups">← Moje grupy</a>'
  const { id } = g
  const heading =
    '<a href="#groups">← Grupy</a> · ' +
    `<a href="#school/${g.school}">${esc(school(g.school)?.name || 'Szkoła')}</a>` +
    title(esc(g.name)) +
    (g.start ? '<p>' + groupYears(g) + '</p>' : '') +
    (g.description ? '<p class="text">' + esc(g.description) + '</p>' : '')
  if (g.status !== 'member')
    return (
      heading +
      '<p>Forum i lista osób są dostępne po przyjęciu do grupy.</p>' +
      (g.status === 'pending'
        ? '<p>Prośba czeka na decyzję.</p>' +
          form('leaveGroup', 'Wycofaj prośbę', { id })
        : form('joinGroup', 'Poproś o dołączenie', { id }))
    )
  const requests =
    g.owner && g.requests.length
      ? title('Prośby o dołączenie') +
        g.requests
          .map(
            (u) =>
              `<article class="group-row"><strong>${esc(u.name)}</strong>` +
              form('decideGroup', 'Przyjmij', {
                id,
                target: u.id,
                accept: true,
              }) +
              form('decideGroup', 'Odrzuć', {
                id,
                target: u.id,
                accept: false,
              }) +
              '</article>',
          )
          .join('')
      : ''
  const members = g.members
    .map((u) => {
      const data = { id, target: u.id }
      const controls =
        g.owner && u.id !== db.uid
          ? (u.hidden
              ? ''
              : form(
                  'transferGroup',
                  'Przekaż grupę',
                  data,
                  '',
                  'Przekazać zarządzanie grupą osobie ' + u.name + '?',
                )) +
            form(
              'excludeGroup',
              'Usuń z grupy',
              data,
              '',
              'Usunąć z grupy osobę ' + u.name + '?',
            )
          : ''
      const name = u.hidden
        ? esc(u.name)
        : `<a href="#user/${u.id}">${esc(u.name)}</a>`
      return `<li class="group-row"><strong>${name}</strong>${controls}</li>`
    })
    .join('')
  const leave =
    g.owner && !g.canDelete
      ? '<p>Aby opuścić grupę, przekaż ją innej osobie. Ustawienia prywatności mogą ograniczać widoczność listy.</p>'
      : form(
          'leaveGroup',
          g.owner ? 'Usuń grupę' : 'Opuść grupę',
          { id },
          '',
          g.owner ? 'Usunąć grupę wraz z dyskusjami?' : 'Opuścić grupę?',
        )
  return (
    heading +
    requests +
    panel(
      'Osoby w grupie',
      '<ul class="group-list">' + members + '</ul>' + leave,
    ) +
    discussion('group', id)
  )
}
function details(s) {
  return (
    title(esc(s.name)) +
    '<p>' +
    esc(
      [s.kind, s.region, s.aliases, s.closed ? 'Placówka zamknięta' : '']
        .filter(Boolean)
        .join(' · '),
    ) +
    '</p>' +
    `<p>${icon('pin')} ${esc(s.city)}, ${esc(s.address)}</p><p>${esc(s.phone)} &nbsp; ${esc(s.email)} &nbsp; ${s.site ? `<a class="link" href="${esc(s.site)}">Strona szkoły ↗</a>` : ''}</p>` +
    (s.rspo
      ? '<p>RSPO ' +
        esc(s.rspo) +
        ' · <a class="link" href="https://rspo.gov.pl/">Rejestr szkół</a></p>'
      : '') +
    schoolClasses(s.id) +
    schoolGroups(s.id) +
    timeline('school', s.id) +
    schoolTools(s) +
    album(
      db.photos.filter((p) => p.school === s.id),
      'building',
      s.id,
    )
  )
}
function eventPage(e) {
  const event = e.id,
    cid = e.cid
  const attending = db.attending.filter((a) => a.event === event)
  const people = db.users.filter((u) => joined(cid, u.id) && u.id !== db.uid)
  const upcoming = Date.parse(e.date) > Date.now()
  const options = db.options.filter((o) => o.event === event)
  const owner =
    e.uid === db.uid || db.classes.find((c) => c.id === cid)?.owner === db.uid
  const gallery = db.albums.find((a) => a.event === event)
  const poll = options.map((o) => {
    const data = { event, cid, option: o.id }
    return (
      '<article class="card"><h3>' +
      date(o.date) +
      '</h3>' +
      esc(o.place) +
      ' · Głosy ' +
      o.votes +
      '<br>' +
      (Date.parse(o.date) > Date.now()
        ? form('vote', o.voted ? 'Cofnij głos' : 'Głosuję', {
            ...data,
            withdraw: !!o.voted,
          }) +
          (owner && (o.date !== e.date || o.place !== e.place)
            ? form(
                'choose',
                'Wybierz',
                { ...data },
                '',
                'Poprosić uczestników o ponowne potwierdzenie?',
              )
            : '')
        : '') +
      '</article>'
    )
  })
  return (
    '<a href="#class/' +
    cid +
    '">← Klasa</a>' +
    title(esc(e.title)) +
    '<h3>' +
    date(e.date) +
    ' · ' +
    esc(e.place) +
    '</h3><p>Uczestnicy · ' +
    attending.map((a) => esc(person(a.uid)?.name || 'Uczestnik')).join(', ') +
    '</p>' +
    (upcoming
      ? button(
          'rsvp',
          attending.some((a) => a.uid === db.uid) ? 'Rezygnuję' : 'Będę',
          event,
        ) +
        (people.length
          ? panel(
              'Zaproś osobę z klasy',
              form(
                'inviteEvent',
                'Zaproś',
                { cid, event },
                select(
                  'target',
                  'Osoba',
                  Object.fromEntries(people.map((u) => [u.id, u.name])),
                ),
              ),
            )
          : '') +
        (db.classes.find((c) => c.id === cid).owner === db.uid
          ? form('invite', 'Zaproś do klasy na zjazd', { cid, event })
          : '') +
        title('Głosowanie') +
        grid(poll) +
        panel(
          'Zaproponuj inne miejsce lub termin',
          form(
            'propose',
            'Dodaj propozycję',
            { event, cid },
            input('place', 'Miejsce') +
              input('date', 'Termin', 'datetime-local'),
          ),
        )
      : '') +
    (gallery
      ? title('Album spotkania') +
        form(
          'group',
          'Dodaj zdjęcia',
          { cid, album: gallery.id },
          input(
            'file',
            'Zdjęcia',
            'file',
            'multiple required accept="image/*"',
          ) +
            input('title', 'Podpis') +
            year('year', 'Rok', new Date(e.date).getFullYear()),
        ) +
        photoCards(db.photos.filter((p) => p.album === gallery.id))
      : '')
  )
}

function meetings(cid) {
  return (
    title(
      'Spotkania',
      cid
        ? button('event', '+ Zaplanuj spotkanie', cid)
        : '<a href="#classes">Wybierz klasę →</a>',
    ) +
    grid(
      db.events
        .filter((e) => !cid || e.cid === cid)
        .map((e) => {
          const ids = db.attending
            .filter((a) => a.event === e.id)
            .map((a) => a.uid)
          return `<article class="card"><a href="#class/${e.cid}">${className(db.classes.find((c) => c.id === e.cid))}</a><a class="link" href="#event/${e.id}"><h3>${esc(e.title)}</h3></a>${date(e.date)}<p>${esc(e.place)}</p><p>Uczestnicy (${ids.length}) · ${ids.map((id) => esc(person(id)?.name)).join(', ')}</p>${Date.parse(e.date) > Date.now() ? button('rsvp', ids.includes(db.uid) ? 'Rezygnuję' : 'Będę', e.id) : 'Spotkanie zakończone'}</article>`
        }),
      'Brak spotkań. Zaplanuj spotkanie na stronie swojej klasy.',
    )
  )
}
function classRegister(cid) {
  const roles = new Map(
    db.members.filter((m) => m.cid === cid).map((m) => [m.uid, m.role]),
  )
  const surname = (u) => u.name.trim().split(/\s+/).at(-1)
  const people = db.users
    .filter((u) => roles.has(u.id))
    .sort(
      (a, b) =>
        surname(a).localeCompare(surname(b), 'pl') ||
        a.name.localeCompare(b.name, 'pl'),
    )
  const sections = [
    ['Uczeń', 'Uczniowie i absolwenci'],
    ['Nauczyciel', 'Nauczyciele w klasie'],
    ['Gość', 'Goście'],
  ]
  return (
    title('Osoby w klasie') +
    sections
      .map(([role, label]) => {
        const group = people.filter((u) => roles.get(u.id) === role)
        if (!group.length) return ''
        return `<section class="register"><h3>${label} (${group.length})</h3><ol>${group
          .map((u) => {
            const photo =
              db.photos.find((p) => p.id === u.avatar) ||
              db.photos.find((p) => !p.cid && !p.school && p.uid === u.id)
            return `<li><a href="#user/${u.id}">${photo ? `<img loading="lazy" src="/photo/${photo.id}" alt="">` : icon('people')}<div><h4>${esc(u.name)}</h4>${u.former ? `<small>Dawniej ${esc(u.former)}</small>` : ''}</div>${u.seen > Date.now() - 120000 ? '<small>online</small>' : ''}</a></li>`
          })
          .join('')}</ol></section>`
      })
      .join('')
  )
}
function classroom(c) {
  let html =
    `<a href="#school/${c.school}">${esc(school(c.school).name)} →</a>` +
    title(
      className(c),
      joined(c.id)
        ? `<a class="btn" href="#chat/${c.id}">Czat klasowy</a>`
        : !db.uid
          ? button('login', 'Zaloguj się')
          : c.mode === 'private'
            ? 'Tylko z zaproszeniem'
            : form(
                'join',
                c.mode === 'open' ? 'Dołącz do klasy' : 'Wyślij prośbę',
                { cid: c.id },
                roleField(),
              ),
    )
  if (!joined(c.id)) return html
  return (
    html +
    classTools(c) +
    timeline('class', c.id) +
    classRegister(c.id) +
    title('Nauczyciele', button('teacher', '+ Dodaj nauczyciela', c.id)) +
    grid(
      db.teachers.filter((t) => t.cid === c.id).map(teacherCard),
      'Dodaj pierwszego nauczyciela.',
    ) +
    meetings(c.id) +
    album(
      db.photos.filter((p) => p.cid === c.id),
      'group',
      c.id,
    )
  )
}
let version = 0
function chat(target, name, url) {
  main.innerHTML = `<section class="wrap page"><a href="#${url}">← Wróć</a>${title(name)}<div class="history" role="log"></div>
  <form data-form="send" class="search"><input name="body" placeholder="Napisz wiadomość…" maxlength="2000"><label class="attach">Zdjęcie<input type="file" name="attachment" accept="image/jpeg,image/png,image/webp"></label><button>Wyślij</button></form></section>`
  const log = $('.history'),
    form = $('form')
  let after = 0
  function append(messages) {
    const bottom = log.scrollHeight - log.scrollTop - log.clientHeight < 50
    for (const m of messages) {
      if (m.id <= after) continue
      after = m.id
      log.insertAdjacentHTML(
        'beforeend',
        `<article class="${m.uid === db.uid ? 'mine' : ''}"><small>${esc(person(m.uid)?.name || 'Nowa osoba')} · ${date(m.time)}</small>${esc(m.body)}${m.uid !== db.uid ? report('message', m.id) : ''}${m.attached ? '<a href="/attachment/' + m.id + '"><img class="large" src="/attachment/' + m.id + '" alt="Załącznik"></a>' : ''}</article>`,
      )
    }
    if (bottom) log.scrollTop = log.scrollHeight
  }
  async function poll() {
    try {
      append(await api('chat', { ...target, after }))
    } catch (e) {
      notify(e.message)
    }
    if (log.isConnected) timer = setTimeout(poll, 2500)
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const input = form.elements.body
    const body = input.value
    form.querySelector('button').disabled = true
    try {
      const file = form.elements.attachment.files[0]
      if (!file && !body.trim()) return
      append(
        await api('send', {
          ...target,
          body,
          after,
          data: file ? await jpeg(file) : null,
        }),
      )
      form.elements.attachment.value = ''
      if (input.value === body) input.value = ''
      log.scrollTop = log.scrollHeight
    } catch (error) {
      notify(error.message)
    } finally {
      form.querySelector('button').disabled = false
    }
  }
  poll()
}
async function render() {
  const current = ++version
  clearTimeout(timer)
  dialog.close()
  try {
    const [page = 'home', raw = '', offset = '0'] = location.hash
      .slice(1)
      .split('/')
    const state = await api('state', {
      page,
      id: Number(raw),
      offset,
      q: decodeURIComponent(raw),
    })
    if (current !== version) return
    db = state
    header()

    const id = Number(raw),
      group = db.classes.find((c) => c.id === id)
    const mine = db.classes.filter((c) => joined(c.id))
    let body = ''
    if (page === 'reset') {
      main.innerHTML = home()
      return editor('reset', 0)
    }
    if (!page || page === 'home' || page === 'how') {
      main.innerHTML =
        (db.uid && page !== 'how' ? '' : home()) +
        (db.uid
          ? `<section class="wrap page">${anniversaries() + activity() + title('Moje klasy', '<a href="#schools">Znajdź szkołę →</a>') + grid(mine.map(classCard)) + title('Moje szkoły') + grid(db.schools.filter((s) => db.alumni.some((a) => a.uid === db.uid && a.school === s.id)).map(schoolCard))}</section>`
          : '')
      if (page === 'how') $('#how').scrollIntoView()
      return
    }
    if (['schools', 'classes', 'people', 'search'].includes(page))
      body = directory(page, decodeURIComponent(raw))
    else if (page === 'school' && school(id)) body = details(school(id))
    else if (page === 'class' && group) body = classroom(group)
    else if (page === 'photo' && db.photos.some((p) => p.id === id))
      body = photoPage(db.photos.find((p) => p.id === id))
    else if (!db.uid) body = gate()
    else if (page === 'topic') body = discussion('topic', id)
    else if (page === 'admin' && db.admin) body = await moderation()
    else if (page === 'groups') body = groupsPage()
    else if (page === 'group')
      body = groupPage(db.groups.find((g) => g.id === id))
    else if (page === 'friends') body = friendsPage()
    else if (page === 'invite')
      body =
        title('Zaproszenie do klasy') +
        form('redeem', 'Przyjmij zaproszenie', { code: raw }, roleField())
    else if (page === 'staff')
      body =
        title('Nauczyciel') +
        grid(
          db.teachers
            .filter((t) => t.staff === id)
            .map(
              (t) =>
                teacherCard(t) +
                '<a href="#class/' +
                t.cid +
                '">' +
                className(db.classes.find((c) => c.id === t.cid)) +
                '</a>',
            ),
        )
    else if (page === 'event' && db.events.some((e) => e.id === id))
      body = eventPage(db.events.find((e) => e.id === id))
    else if (page === 'meet') body = meetings()
    else if (page === 'user' && person(id)) body = profile(person(id))
    else if (page === 'messages')
      body =
        title('Prywatne rozmowy', '<a href="#people">Nowa rozmowa →</a>') +
        grid(
          db.contacts.map((u) =>
            card(
              'dm/' + u.id,
              'chat',
              esc(person(u.id)?.name),
              'Nieprzeczytane · ' +
                (db.unread.find((r) => r.room === 'dm/' + u.id)?.total || 0),
            ),
          ),
          'Wybierz osobę, żeby rozpocząć rozmowę.',
        ) +
        title('Czaty klasowe') +
        grid(
          mine.map((c) =>
            card('chat/' + c.id, 'chat', className(c), school(c.school).name),
          ),
        )
    else if (page === 'dm' && person(id) && id !== db.uid)
      return chat({ recipient: id }, esc(person(id)?.name), 'messages')
    else if (page === 'chat' && joined(id))
      return chat({ cid: id }, className(group), 'class/' + id)
    if (current !== version) return
    if (
      ['user', 'photo'].includes(page) &&
      body &&
      !(page === 'user' && db.uid === id)
    )
      body += report(page, id)
    if (page === 'topic' && body) body += report('post', id)
    if (['class', 'school', 'user', 'photo', 'event'].includes(page))
      body += discussion(page === 'user' ? 'profile' : page, id)
    main.innerHTML = `<section class="wrap page">${body || 'Nie znaleziono strony.'}</section>`
    for (const pin of document.querySelectorAll('.pin')) {
      pin.style.left = `clamp(16px, ${pin.dataset.x}%, 100% - 16px)`
      pin.style.top = `clamp(16px, ${pin.dataset.y}%, 100% - 16px)`
    }
  } catch (error) {
    notify(error.message)
  }
}
function navigate(path) {
  if (location.hash === '#' + path) render()
  else location.hash = path
}
window.onhashchange = () => {
  window.scrollTo(0, 0)
  render()
}
const input = (name, label, type = 'text', extra = 'required') =>
  `<label>${label}<input name="${name}" type="${type}" ${extra}></label>`
const year = (name, label, value = '') =>
  input(
    name,
    label,
    'number',
    `min="1800" max="2100" required value="${value}"`,
  )
function modal(html) {
  dialog.innerHTML = button('close', '×', '', 'close') + html
  dialog.showModal()
}
function select(name, label, options, value) {
  return (
    '<label>' +
    esc(label) +
    '<select name="' +
    name +
    '">' +
    Object.entries(options)
      .map(
        ([key, text]) =>
          '<option value="' +
          esc(key) +
          '" ' +
          (String(value) === key ? 'selected' : '') +
          '>' +
          esc(text) +
          '</option>',
      )
      .join('') +
    '</select></label>'
  )
}
function form(action, label, data = {}, fields = '', confirmText = '') {
  return `<form class="inline" data-form="${action}" data-params="${esc(JSON.stringify(data))}" data-confirm="${esc(confirmText)}">${fields}<button>${esc(label)}</button><span role="status"></span></form>`
}
const panel = (label, content) =>
  '<details><summary>' + esc(label) + '</summary>' + content + '</details>'
const roleField = () =>
  select('role', 'Rola', {
    Uczeń: 'Uczeń / absolwent',
    Nauczyciel: 'Nauczyciel',
    Gość: 'Gość',
  })
const modes = {
  open: 'Otwarta',
  moderated: 'Zatwierdzanie zgłoszeń',
  private: 'Tylko z zaproszeniem',
}
const historyFields = (s) =>
  input(
    'aliases',
    'Dawne nazwy i adresy',
    'text',
    'value="' + esc(s.aliases) + '"',
  ) +
  input('closed', 'Szkoła zlikwidowana', 'checkbox', s.closed ? 'checked' : '')
function schoolTools(s) {
  if (!db.uid) return gate()
  const school = s.id
  const enrolled = db.alumni.some(
    (a) => a.school === school && a.uid === db.uid,
  )
  const people = db.users.filter(
    (u) =>
      db.graduates.includes(u.id) ||
      db.alumni.some((a) => a.school === school && a.uid === u.id),
  )
  return (
    (db.admin || s.owner === db.uid
      ? panel(
          'Dane kontaktowe i historia szkoły',
          form(
            'history',
            'Zapisz',
            { school },
            historyFields(s) +
              input(
                'site',
                'Strona WWW',
                'url',
                'value="' + esc(s.site) + '"',
              ) +
              input(
                'phone',
                'Telefon szkoły',
                'tel',
                'value="' + esc(s.phone) + '"',
              ) +
              input(
                'email',
                'E-mail szkoły',
                'email',
                'value="' + esc(s.email) + '"',
              ),
          ),
        )
      : '') +
    (enrolled
      ? form('alumni', 'Opuść szkołę', { school, leave: true })
      : panel(
          'Dołącz do szkoły',
          form('alumni', 'Dołącz', { school }, roleField()),
        )) +
    title('Społeczność szkoły') +
    grid(people.map(userCard), 'Dołącz jako pierwsza osoba.')
  )
}
function classTools(c) {
  const cid = c.id
  let html = form(
    'leave',
    'Opuść klasę',
    { cid },
    '',
    'Opuścić klasę? Utracisz dostęp do jej galerii i rozmów.',
  )
  if (c.owner === db.uid || db.admin) {
    html +=
      form('invite', 'Utwórz zaproszenie', { cid }) +
      form(
        'mode',
        'Zmień tryb',
        { cid },
        select('mode', 'Dostęp', modes, c.mode),
        'Zmiana unieważni zaproszenia i zgłoszenia. Kontynuować?',
      )
    const candidates = db.users.filter(
      (u) => joined(cid, u.id) && u.id !== db.uid,
    )
    if (candidates.length) {
      const pick = select(
        'target',
        'Osoba',
        Object.fromEntries(candidates.map((u) => [u.id, u.name])),
      )
      html +=
        form(
          'transfer',
          'Przekaż administrację',
          { cid },
          pick,
          'Przekazać uprawnienia?',
        ) +
        form('exclude', 'Usuń z klasy', { cid }, pick, 'Usunąć członka klasy?')
    }
    const others = db.classes.filter(
      (x) =>
        x.school === c.school &&
        x.mode === c.mode &&
        x.id !== cid &&
        (db.admin || x.owner === db.uid),
    )
    if (others.length)
      html += form(
        'merge',
        'Połącz klasy',
        { cid },
        select(
          'target',
          'Dołącz drugą klasę',
          Object.fromEntries(others.map((x) => [x.id, x.name + ' ' + x.end])),
        ),
        'Wszyscy członkowie uzyskają dostęp do wspólnej historii. Scalić klasy?',
      )
  }
  const requests = db.requests
    .filter((r) => r.cid === cid)
    .map(
      (r) =>
        '<p>' +
        esc(r.name) +
        ' · ' +
        esc(r.role) +
        '</p>' +
        form('decide', 'Przyjmij', { cid, target: r.uid, accept: true }) +
        form('decide', 'Odrzuć', { cid, target: r.uid }),
    )
    .join('')
  return requests + panel('Ustawienia klasy · ' + modes[c.mode], html)
}
function teacherCard(t) {
  return (
    '<article class="card"><a href="#staff/' +
    t.staff +
    '"><h3>' +
    esc(t.name) +
    '</h3></a>' +
    esc(t.subject) +
    (t.tutor ? ' · Wychowawca' : '') +
    (t.account ? ' · <a href="#user/' + t.account + '">Profil</a>' : '') +
    '</article>'
  )
}

function editor(action, id) {
  const name = input('name', 'Imię i nazwisko')
  const auth =
    input('email', 'E-mail', 'email') +
    input(
      'password',
      'Hasło (min. 8 znaków)',
      'password',
      'required minlength="8"',
    )
  const me = person(db.uid) || {}
  const forms = {
    edit: [
      'Edytuj profil',
      Object.entries({
        name: 'Imię i nazwisko',
        former: 'Dawne nazwisko',
        nickname: 'Szkolny pseudonim (opcjonalnie, do 60 znaków)',
        hometown: 'Skąd pochodzę',
        city: 'Mieszkam w',
        bio: 'O mnie',
        today: 'Co dziś robię',
      })
        .map(([k, label]) =>
          input(k, label, 'text', 'value="' + esc(me[k]) + '"'),
        )
        .join('') +
        select(
          'privacy',
          'Widoczność profilu',
          { members: 'Zalogowani', friends: 'Znajomi', private: 'Tylko ja' },
          me.privacy,
        ) +
        select(
          'searchable',
          'Pokazuj mnie w wyszukiwarce osób',
          { yes: 'Tak', no: 'Nie' },
          db.searchable ? 'yes' : 'no',
        ) +
        '<small>Wyłączenie wyszukiwania pozostawia wpisy na listach szkoły i klasy zgodnie z widocznością profilu.</small>',
    ],
    erase: [
      'Usunąć konto?',
      '<p>Usuniesz też zdjęcia i wiadomości. Operacja jest nieodwracalna.</p>' +
        input('password', 'Potwierdź hasłem', 'password'),
      'Usuń konto',
    ],
    forgot: [
      'Odzyskaj dostęp',
      input('email', 'E-mail', 'email'),
      'Wyślij link',
    ],
    reset: [
      'Nowe hasło',
      input('password', 'Hasło', 'password', 'required minlength="8"'),
    ],
    setPassword: [
      'Ustaw hasło',
      input(
        'password',
        'Hasło',
        'password',
        'required minlength="8" autocomplete="new-password"',
      ),
      'Zapisz hasło',
    ],
    login: [
      'Zaloguj się',
      auth,
      'Zaloguj się',
      button('register', 'Załóż konto', '', 'link') +
        button('forgot', 'Ustaw lub odzyskaj hasło', '', 'link'),
    ],
    register: [
      'Załóż konto',
      name + auth,
      'Załóż konto',
      button('login', 'Mam już konto', '', 'link'),
    ],
    school: [
      'Dodaj szkołę',
      input('name', 'Nazwa szkoły') +
        input('city', 'Miejscowość') +
        input('address', 'Ulica i numer') +
        input('kind', 'Typ szkoły', 'text', '') +
        historyFields({}) +
        input('site', 'Strona WWW', 'url', 'placeholder="https://"') +
        input('phone', 'Telefon szkoły', 'tel', '') +
        input('email', 'E-mail szkoły', 'email', ''),
    ],
    class: [
      'Dodaj klasę',
      `<label>Szkoła<select name="school">${db.schools.map((s) => `<option value="${s.id}" ${s.id === id ? 'selected' : ''}>${esc(s.city)} · ${esc(s.name)} · ${esc(s.address)}</option>`).join('')}</select></label>` +
        input('name', 'Oznaczenie klasy, np. IV B') +
        year('start', 'Rok rozpoczęcia') +
        year('end', 'Rok zakończenia', $('#school-year')?.value) +
        roleField() +
        select('mode', 'Dostęp', modes, 'moderated'),
    ],
    teacher: [
      'Dodaj nauczyciela',
      select('staff', 'Nauczyciel', {
        '': 'Nowa osoba',
        ...Object.fromEntries(
          db.teachers.map((t) => [t.staff, t.name + ' · ' + t.subject]),
        ),
      }) +
        input('name', 'Imię i nazwisko nowej osoby', 'text', '') +
        input('subject', 'Przedmiot lub funkcja') +
        input('tutor', 'Wychowawca', 'checkbox', '') +
        input('link', 'To ja (nowa osoba)', 'checkbox', ''),
    ],
    event: [
      'Zaplanuj spotkanie',
      input('title', 'Nazwa spotkania') +
        input('place', 'Miejsce') +
        input('date', 'Termin (czas lokalny)', 'datetime-local'),
    ],
  }
  const audience = {
    building: 'dla wszystkich',
    personal: 'dla zalogowanych',
    group: 'dla osób w klasie',
  }
  const [heading, fields, submit = 'Zapisz', other = ''] = forms[action] || [
    'Dodaj zdjęcie',
    input(
      'file',
      'Zdjęcie widoczne ' + audience[action],
      'file',
      'multiple required accept="image/jpeg,image/png,image/webp"',
    ) +
      select('album', 'Album', {
        '': 'Galeria',
        ...Object.fromEntries(
          albumsFor(action, id)
            .filter(
              (a) => a.uid === db.uid || (a.event && a.privacy === 'group'),
            )
            .map((a) => [a.id, a.name]),
        ),
      }) +
      input('title', 'Podpis') +
      year('year', 'Rok wykonania', new Date().getFullYear()),
  ]
  modal(
    `<h2>${heading}</h2>${['login', 'register'].includes(action) ? db.providers.map((key) => '<a class="identity-provider" href="/auth/' + key + '">Kontynuuj z ' + (key === 'google' ? 'Google' : 'Facebookiem') + '</a>').join('') : ''}<form data-form="${action}" data-id="${id}">${fields}<p role="status"></p><button>${submit}</button></form>${other}`,
  )
}
function showPins(visible) {
  $('#pins').hidden = !visible
  const toggle = $('#toggle-pins')
  toggle.setAttribute('aria-expanded', String(visible))
  toggle.textContent = visible ? 'Ukryj pinezki' : 'Pokaż pinezki'
}
document.onclick = async (e) => {
  if (e.target.id === 'toggle-pins') return showPins($('#pins').hidden)
  if (e.target.dataset.locate) {
    showPins(true)
    const target = document.getElementById(e.target.dataset.locate)
    const button = target.querySelector('[data-locate]') || target
    button.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'center' })
    return
  }
  if (e.target.id === 'picture' && db.uid) {
    const img = e.target
    const x = Math.round((100 * e.offsetX) / img.clientWidth),
      y = Math.round((100 * e.offsetY) / img.clientHeight)
    $('[name=x]').value = x
    $('[name=y]').value = y
    $('#position').textContent = 'Pozycja ' + x + '%, ' + y + '%'
  }
  const btn = e.target.closest('[data-action]')
  if (!btn) return
  const action = btn.dataset.action,
    id = Number(btn.dataset.id)
  if (action === 'class' && !id) {
    navigate('schools')
    notify('Wybierz szkołę, aby dodać klasę.')
    return
  }
  if (action === 'close') return dialog.close()
  if (!db.uid && !['register', 'forgot'].includes(action))
    return editor('login', 0)
  try {
    if (action === 'logout') {
      await api(action)
      navigate('home')
      return
    }
    if (action === 'rsvp') {
      const cid = db.events.find((e) => e.id === id).cid
      await api(action, {
        cid,
        event: id,
        yes: !db.attending.some((a) => a.event === id && a.uid === db.uid),
      })
    } else return editor(action, id)
    render()
  } catch (error) {
    notify(error.message)
  }
}
async function jpeg(file) {
  const photo = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 1800 / Math.max(photo.width, photo.height))
  canvas.width = photo.width * scale
  canvas.height = photo.height * scale
  canvas.getContext('2d').drawImage(photo, 0, 0, canvas.width, canvas.height)
  photo.close()
  return canvas.toDataURL('image/jpeg', 0.88).split(',')[1]
}
const uploaded = new WeakSet()
document.onsubmit = async (e) => {
  e.preventDefault()
  const form = e.target,
    id = Number(form.dataset.id)
  let action = form.dataset.form
  if (form.dataset.confirm && !confirm(form.dataset.confirm)) return
  const data = {
    ...JSON.parse(form.dataset.params || '{}'),
    ...Object.fromEntries(new FormData(form)),
  }
  if (action === 'search') {
    const view = location.hash.slice(1).split('/')[0]
    return navigate(
      (['schools', 'classes', 'people'].includes(view) ? view : 'search') +
        '/' +
        encodeURIComponent(data.query.trim()),
    )
  }
  const submit = form.querySelector('button')
  submit.disabled = true
  try {
    if (
      action === 'createGroup' &&
      (!!data.start !== !!data.end || Number(data.start) > Number(data.end))
    )
      throw Error(
        'Podaj oba lata w kolejności chronologicznej lub zostaw oba pola puste.',
      )
    if (action === 'tag' && data.x === '')
      throw Error('Kliknij na zdjęciu, żeby wskazać osobę.')
    if (data.file) {
      const files = Array.from(form.elements.file.files)
      delete data.file
      if (action === 'building') data.school = id
      if (action === 'group' && id) data.cid = id
      for (const file of files) {
        if (uploaded.has(file)) continue
        await api('upload', { ...data, data: await jpeg(file) })
        uploaded.add(file)
      }
      dialog.close()
      return render()
    }
    if (['event', 'propose'].includes(action))
      data.date = new Date(data.date).toISOString()
    if (['event', 'teacher'].includes(action)) data.cid = id
    if (action === 'reset') data.code = location.hash.split('/')[1]
    const result = await api(action, data)
    if (result.verification) {
      if (!form.elements.code)
        submit.insertAdjacentHTML(
          'beforebegin',
          input(
            'code',
            'Kod z wiadomości e-mail',
            'text',
            'autocomplete="one-time-code" inputmode="numeric"',
          ),
        )
      form.elements.code.focus()
      form.querySelector('[role=status]').textContent =
        'Wpisz kod wysłany na Twój adres e-mail. Aby wysłać ponownie, zostaw pole puste.'
      return
    }
    if (result.invite) {
      modal(
        '<h2>Zaproszenie</h2><p>Jednorazowy link jest ważny 7 dni.</p><input readonly value="' +
          esc(
            location.origin +
              '/#invite/' +
              result.invite +
              (data.event ? '/' + data.event : ''),
          ) +
          '">',
      )
      return
    }
    if (result.message) notify(result.message)
    if (action === 'redeem' && Number(location.hash.split('/')[2]))
      return navigate('event/' + Number(location.hash.split('/')[2]))
    if (result.path) return navigate(result.path)
    dialog.close()
    if (['school', 'class'].includes(action)) navigate(action + '/' + result.id)
    else if (
      ['login', 'register'].includes(action) &&
      ['', '#home', '#how'].includes(location.hash)
    )
      navigate('user/' + result.id)
    else render()
  } catch (error) {
    form.querySelector('[role=status]').textContent =
      error.message +
      (form.elements.file
        ? ' Przy ponowieniu pominiemy już zapisane zdjęcia.'
        : '')
  } finally {
    submit.disabled = false
  }
}
render()
