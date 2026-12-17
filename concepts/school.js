const d = Number(new URLSearchParams(location.search).get('d')) || 11
document.body.className = 'v' + d
document.title = directions[d - 1][0] + ' · Dziennik Klasowy'
const main = document.querySelector('main'),
  dialog = document.querySelector('dialog')
const school = 'II LO im. Jana III Sobieskiego'
const years = [1994, 1995, 1996, 1997]
const term = (y) => y + '/' + String(y + 1).slice(-2)
const names = [
  'Anna Kowalska',
  'Paweł Mazur',
  'Julia Wiśniewska',
  'Michał Nowak',
  'Ola Lis',
  'Jakub Malinowski',
  'Zofia Wójcik',
  'Piotr Zieliński',
  'Magda Dąbrowska',
  'Tomek Wrona',
  'Karolina Król',
  'Mateusz Dudek',
]
const people = names.map((name, i) => ({ name, key: 'abidkfmhnjgp'[i] }))
const classes = [
  { letter: 'B', end: 1998, ids: [0, 1, 2, 3, 4, 5] },
  { letter: 'A', end: 1998, ids: [6, 7, 8] },
  { letter: 'C', end: 1999, ids: [9, 10, 11] },
]
const staff = [
  ['Maria Borkowska', 'Język polski', 1994, 1997],
  ['Jan Wilk', 'Matematyka', 1994, 1997],
  ['Irena Lis', 'Historia', 1995, 1997],
  ['Andrzej Kaczmarek', 'Muzyka', 1994, 1996],
  ['Maria Zając', 'Muzyka', 1997, 1997],
]
const groups = [
  [
    'Radiowęzeł',
    'mic',
    1996,
    1997,
    [1, 7, 2, 10],
    'Kto pamięta naszą pierwszą audycję?',
  ],
  [
    'Chór szkolny',
    'choir',
    1994,
    1997,
    [2, 6, 0, 3],
    'Znalazłam nuty z zimowego koncertu.',
  ],
  [
    'Koło historyczne',
    'library',
    1994,
    1996,
    [3, 8, 4],
    'Pamiętacie, jak szukaliśmy starych map Krakowa?',
  ],
  [
    'Koło matematyczne',
    'math',
    1995,
    1997,
    [4, 7, 11, 5],
    'Zostały komuś zadania z olimpiady?',
  ],
]
const records = [
  [
    1997,
    '20 VI',
    'class',
    'Ostatni dzwonek',
    'Klasa IV B przed szkołą. Kto pamięta, co napisaliśmy na odwrocie tego zdjęcia?',
    0,
  ],
  [
    1997,
    '24 IV',
    'friends',
    'Po ostatnim sprawdzianie',
    'Zamiast wracać do domu, poszliśmy razem nad Wisłę.',
    0,
  ],
  [
    1997,
    '12 III',
    'mic',
    'Nowe studio radiowęzła',
    'Przenieśliśmy się z kantorka obok sali gimnastycznej na drugie piętro.',
  ],
  [
    1997,
    '15 XII',
    'choir',
    'Próba przed koncertem',
    'Od września chór prowadzi pani Zając. Pierwszy raz śpiewamy na trzy głosy.',
  ],
  [
    1997,
    '08 X',
    'book',
    'Pierwsze notatki do matury',
    'Wymienialiśmy się zeszytami na każdej przerwie.',
    1,
  ],
  [
    1997,
    '01 IX',
    'classroom',
    'Wracamy do sali 12',
    'Po wakacjach nowe ławki i świeżo pomalowane ściany.',
  ],
  [
    1996,
    '14 VI',
    'gym',
    'Finał na własnym parkiecie',
    'Pierwszy puchar w historii naszej drużyny!',
    0,
  ],
  [
    1996,
    '10 V',
    'walk',
    'Rajd klasowy',
    'Ostatnie kilometry przeszliśmy w deszczu.',
    0,
  ],
  [
    1996,
    '04 III',
    'math',
    'Olimpiada matematyczna',
    'Do drugiego etapu przeszły aż trzy osoby z naszej szkoły.',
  ],
  [
    1996,
    '16 IX',
    'mic',
    'Radiowęzeł nadaje',
    'Zaczęło się od pożyczonego mikrofonu i dwóch kaset.',
  ],
  [
    1995,
    '18 VI',
    'lake',
    'Zielona szkoła',
    'Tydzień w Dolomitach z panią Borkowską.',
    0,
  ],
  [1995, '07 V', 'bus', 'W drodze', 'Tylne siedzenia zajęła cała II A.', 1],
  [
    1995,
    '11 X',
    'library',
    'Nowa czytelnia',
    'W starej pracowni otwarto czytelnię.',
  ],
  [
    1994,
    '09 VI',
    'forest',
    'Pierwszy rajd',
    'Połączyliśmy siły z kołem historycznym.',
    0,
  ],
  [1994, '20 XII', 'choir', 'Debiut chóru', 'Prowadził nas pan Kaczmarek.'],
  [
    1994,
    '01 IX',
    'school',
    'Pierwszy dzień w liceum',
    'Na dziedzińcu po raz pierwszy spotkaliśmy wychowawców.',
  ],
]
let y = 1997,
  other = 1996,
  c = 0,
  slide = 0,
  filter = 'all',
  room = 'g0',
  place = 0
const threads = new Map()
const icon = (k) => `<i aria-hidden="true" class="ph ph-${k}"></i>`
const b = (act, label, cls = '', alt = '') =>
  `<button type="button" data-a="${act}" class="${cls}" ${alt ? 'aria-label="' + alt + '"' : ''}>${label}</button>`
const pic = (key, alt = '') =>
  `<img src="${key === 'class' ? '../public/class.jpg' : key.startsWith('blob:') ? key : 'assets/' + key + '.jpg'}" alt="${alt}">`
const person = (i) =>
  people[i].key ? pic(people[i].key) : `<em>${people[i].name.slice(0, 1)}</em>`
const row = (a, z) => `<div class="row">${a}${z}</div>`
const label = (i = c, t = y) =>
  grades[t - (classes[i].start ?? classes[i].end - 4)] + ' ' + classes[i].letter
const available = (t) =>
  classes
    .map((_, i) => i)
    .filter(
      (i) =>
        classes[i].end > t && (classes[i].start ?? classes[i].end - 4) <= t,
    )
const inYear = (a, t = y) => a[2] <= t && t <= a[3]
const active = (t = y) =>
  groups.map((_, i) => i).filter((i) => inYear(groups[i], t))
const tutors = new Map()
const tutor = (i) =>
  staff[d === 21 ? teacherAt(i) : (tutors.get(y + '-' + i) ?? i)]?.[0] ??
  'Nie wybrano'
const changeTutor = () =>
  '<label>Wychowawca klasy ' +
  label() +
  ' <select data-side="tutor">' +
  (d === 21 ? '<option value="-1">Nie wybrano</option>' : '') +
  staff
    .map((a, i) =>
      inYear(a)
        ? '<option value="' +
          i +
          '" ' +
          ((d === 21 ? i === teacherAt(c) : a[0] === tutor(c))
            ? 'selected'
            : '') +
          '>' +
          a[0] +
          '</option>'
        : '',
    )
    .join('') +
  '</select></label>'
const list = (t = y) =>
  records.map((_, i) => i).filter((i) => records[i][0] === t)
const scope = (i) =>
  records[i][5] == null
    ? 'Szkoła'
    : 'Klasa ' + label(records[i][5], records[i][0])
const img = (i) => pic(records[i][2], records[i][3])
const photo = (i, caption = true) =>
  b(
    'photo:' + i,
    img(i) +
      (caption
        ? `<strong>${records[i][3]}</strong><small>${scope(i)} · ${records[i][1]}</small>`
        : ''),
    'photo',
    records[i][3],
  )
const faces = (ids) => `<span class="faces">${ids.map(person).join('')}</span>`
const brand = b('home', icon('book-open') + 'Dziennik Klasowy', 'brand')
const menu = [
  ['timeline', 'clock', 'Kronika'],
  ['photos', 'images', 'Zdjęcia'],
  ['classes', 'users', 'Klasy'],
  ['staff', 'graduation-cap', 'Kadra'],
  ['groups', 'users-three', 'Grupy'],
  ['chat', 'chat-circle-dots', 'Rozmowy'],
]
const nav = () =>
  '<nav>' +
  menu
    .map(([a, i, l]) =>
      b(a, icon(i) + l + (d === 21 && a === 'chat' ? badge('*') : '')),
    )
    .join('') +
  '</nav>'
const header = () =>
  `<header>${brand}${nav()}${b('person:0', person(0), 'avatar', 'Mój profil')}</header>`
const picker = (t = y, side = 'year') =>
  `<select aria-label="${side === 'year' ? 'Rok szkolny' : 'Drugi rok szkolny'}" data-side="${side}">${years.map((v) => `<option value="${v}" ${t === v ? 'selected' : ''}>${term(v)}</option>`).join('')}</select>`
const rail = () =>
  '<div class="rail">' +
  years.map((v) => b('year:' + v, term(v), v === y ? 'on' : '')).join('') +
  '</div>'
const add = b('add', icon('plus') + 'Dodaj zdjęcie', 'primary')
const roster = (i = c) =>
  classes[i].ids
    .map((j) => b('person:' + j, person(j) + people[j].name, 'student'))
    .join('')
const count = (n) =>
  n === 1 ? '1 osoba' : n >= 2 && n <= 4 ? n + ' osoby' : n + ' osób'
const club = (i) =>
  b(
    'room:g' + i,
    pic(groups[i][1]) +
      `<span>${groups[i][0]}<small>${count(groups[i][4].length)} · ${groups[i][2]}–${groups[i][3] + 1}</small></span>` +
      icon('caret-right'),
    'club',
  )
const clubs = () => active().map(club).join('')
const tabs = () =>
  '<div class="tabs">' +
  available(y)
    .map((i) => b('class:' + i, label(i), i === c ? 'on' : ''))
    .join('') +
  '</div>'
const teachers = () =>
  staff
    .filter((a) => inYear(a))
    .map(
      ([n, s]) =>
        `<p><b>${n}</b><small>${s}${available(y)
          .map((i) => (tutor(i) === n ? ' · wych. ' + label(i) : ''))
          .join('')}</small></p>`,
    )
    .join('')
const stamp = () => `<small>${school} · Kraków</small>`
const groupTitle = (i) => groups[i][0]
function title(text, control = picker()) {
  return row('<h1>' + text + '</h1>', control)
}
const entry = (i) =>
  `<article>${row('<b>' + scope(i) + '</b>', '<small>' + records[i][1] + ' · ' + term(records[i][0]) + '</small>')}<h2>${records[i][3]}</h2><p>${records[i][4]}</p>${photo(i, false)}${b('room:p' + i, icon('chat-circle') + 'Wspomnienia', 'link')}</article>`
const rooms = () => [
  ['s', 'Cała szkoła'],
  ...available(y).map((i) => ['c' + i, 'Klasa ' + label(i)]),
  ...active().map((i) => ['g' + i, groupTitle(i)]),
]
function roomName(k) {
  if (k.startsWith('u')) return people[+k.slice(1)].name
  if (k.startsWith('p')) return records[+k.slice(1)][3]
  return rooms().find((a) => a[0] === k)?.[1]
}
const roomKey = (k) =>
  k.startsWith('u') || (d === 21 && k.startsWith('c')) ? k : y + '-' + k
function talk(k) {
  const [kind, ...num] = k,
    i = Number(num.join('')),
    group = kind === 'g',
    dm = kind === 'u',
    ids = group ? groups[i][4] : kind === 'c' ? classes[i].ids : [1, 2, 4]
  const seed =
    dm || !ids.length
      ? []
      : group && i >= 4
        ? [[ids[0], groups[i][5]]]
        : [
            [
              ids[0],
              group
                ? groups[i][5]
                : kind === 'p'
                  ? 'Mam jeszcze odbitkę w domu!'
                  : 'Macie jeszcze zdjęcia z tego roku?',
            ],
            [
              ids[1] ?? 0,
              group && i === 0
                ? 'Pierwszą piosenkę puściliśmy dwa razy, bo zacięła się kaseta.'
                : 'Zerknę do albumu po południu.',
            ],
          ]
  const msgs = [...seed, ...(threads.get(roomKey(k)) || [])]
  return `<section class="talk"><h2>${roomName(k)}</h2><small>${dm ? 'Rozmowa prywatna' : term(y) + ' · ' + (group ? 'Grupa międzyklasowa' : school)}</small>
 ${group ? b('members:' + i, faces(ids) + 'Skład grupy', 'link') : ''}
 <div class="log">${msgs.map(([j, text], n) => `<div class="line">${b('person:' + j, person(j), 'avatar', people[j].name)}<div><b>${people[j].name}</b><p>${text}</p>${group && !n ? b('groupPhoto:' + i, pic(groups[i][1]), 'attachment', 'Powiększ zdjęcie') : ''}</div></div>`).join('')}</div>
 <form data-room="${k}"><input required maxlength="500" aria-label="Wiadomość" placeholder="Napisz wiadomość…"><button class="primary" aria-label="Wyślij">${icon('paper-plane-tilt')}</button></form></section>`
}

const views = [
  (
    ids,
  ) => `<header>${brand}${b('search', icon('magnifying-glass') + 'Znajdź osobę…', 'search')}${b('chat', icon('chat-circle-dots'), '', 'Rozmowy')}${b('person:0', person(0), 'avatar', 'Profil')}</header>
 <div class="hub"><aside><div class="identity"><b>II</b><div>II LO w Krakowie<small>im. Jana III Sobieskiego</small></div></div>${nav()}<hr><small>MOJA KLASA</small>${b('room:c' + c, icon('chat-circle') + 'Klasa ' + label(), 'link')}</aside>
 <section>${title('Kronika szkoły', add)}${rail()}${ids.map(entry).join('')}</section>
 <aside><article>${row('<h3>Klasa ' + label() + '</h3>', b('classes', 'Spis klas ↗', 'link'))}<div class="mini">${roster()}</div><small>Wych. · ${tutor(c)}</small></article>
 <article>${row('<h3>Grupy</h3>', picker())}${clubs()}</article></aside></div>`,
  (
    ids,
  ) => `${header()}<section class="album">${stamp()}${title('Album szkoły', add)}
 ${row(['all', 'class', 'school'].map((k, i) => b('filter:' + k, ['Wszystkie', 'Klasowe', 'Szkolne'][i], k === filter ? 'on' : '')).join(''), picker())}
 <div class="mosaic">${ids
   .filter(
     (i) =>
       filter === 'all' || (records[i][5] != null) === (filter === 'class'),
   )
   .map((i) => photo(i))
   .join('')}</div></section>`,
  (
    ids,
  ) => `${header()}<section class="portrait">${row(stamp(), picker())}${title('Klasa ' + label(), tabs())}
 ${row('<b>Matura ' + classes[c].end + ' &nbsp; / &nbsp; ' + tutor(c) + '</b>', b('newPerson', icon('user-plus') + 'Dopisz osobę', 'primary'))}
 <div class="portraits">${roster()}</div>${b('room:c' + c, 'Rozmowa klasy ' + icon('arrow-right'), 'primary')}</section>`,
  (
    ids,
  ) => `${header()}<section class="after">${row(stamp(), picker())}${title('Po lekcjach', b('newGroup', icon('plus') + 'Dodaj grupę', 'primary'))}
 <div class="wall">${active()
   .map(
     (i, n) =>
       `<article>${b('room:g' + i, pic(groups[i][1]), 'cover', groups[i][0])}<small>0${n + 1} &nbsp; / &nbsp; ${groups[i][2]} — ${groups[i][3] + 1}</small><h2>${groups[i][0]}</h2><p>${groups[i][5]}</p>${row(b('members:' + i, faces(groups[i][4]), '', 'Skład grupy'), b('room:g' + i, 'Rozmawiaj ' + icon('arrow-up-right'), 'link'))}</article>`,
   )
   .join('')}</div></section>`,
  (ids) => {
    const i = ids[slide]
    return `${header()}<div class="cinema">${row('<b>' + school + ' &nbsp; / &nbsp; Fototeka</b>', picker())}
 <div class="film">${photo(i, false)}<section><small>${records[i][1]} &nbsp; / &nbsp; ${scope(i)}</small><h1>${records[i][3]}</h1><p>${records[i][4]}</p>${b('room:p' + i, icon('chat-circle') + 'Wspomnienia', 'link')}
 ${row('<span>0' + (slide + 1) + ' / 0' + ids.length + '</span>', b('slide:-1', icon('arrow-left'), '', 'Wstecz') + b('slide:1', icon('arrow-right'), '', 'Dalej'))}</section></div>
 <div class="strip">${ids.map((k, n) => b('frame:' + n, img(k), n === slide ? 'on' : '', records[k][3])).join('')}</div></div>`
  },
  (
    ids,
  ) => `${header()}<section class="index">${row(stamp(), picker())}${title('Spis klas', tabs())}
 <div class="register"><section>${row('<h2>Klasa ' + label() + '</h2>', b('newPerson', icon('plus') + 'Dopisz ucznia', 'link'))}<p>Wych. · ${tutor(c)}</p>
 ${classes[c].ids.map((j, n) => b('person:' + j, '<small>0' + (n + 1) + '</small>' + person(j) + people[j].name + icon('envelope'), 'student')).join('')}</section>
 <aside>${photo(ids.find((i) => records[i][5] === c) ?? ids[0])}<h2>Kadra</h2>${teachers()}</aside></div></section>`,
  (
    ids,
  ) => `${header()}<section class="pins">${row(picker(), '<h1>Nasza tablica</h1>' + add)}
 <div class="paper">${ids.map((i, n) => `<div>${photo(i)}${n === 1 ? b('room:p' + i, 'Kto ma jeszcze zdjęcia z tego dnia? ♡', 'note') : ''}</div>`).join('')}</div></section>`,
  (
    ids,
  ) => `<div class="messenger"><aside>${brand}${picker()}<h3>Szkoła i klasy</h3>${rooms()
    .map(
      ([k, name], i) =>
        (i === available(y).length + 1 ? '<h3>Grupy</h3>' : '') +
        b('channel:' + k, '# &nbsp; ' + name, k === room ? 'on' : ''),
    )
    .join(
      '',
    )}<h3>Prywatne</h3>${[1, 2, 3].map((i) => b('channel:u' + i, person(i) + people[i].name, room === 'u' + i ? 'student on' : 'student')).join('')}</aside>
 <section>${nav()}${talk(room)}</section><aside><h3>Kronika · ${term(y)}</h3>${ids
   .slice(0, 3)
   .map((i) => photo(i))
   .join('')}${add}</aside></div>`,
  (
    ids,
  ) => `${header()}<section class="duo">${stamp()}${title('Jak zmieniała się szkoła?', b('swap', icon('arrows-out') + 'Zamień lata', 'link'))}
 <div class="split">${[other, y]
   .map(
     (
       t,
       n,
     ) => `<article>${row(picker(t, n ? 'year' : 'other'), b('events:' + t, 'Cały rok ↗', 'link'))}
 ${photo(list(t)[0], false)}<h2>${records[list(t)[0]][3]}</h2><p>${records[list(t)[0]][4]}</p>
 <h3>Grupy</h3>${active(t)
   .map((i) => b('visit:' + t + ':' + i, groups[i][0], 'pill'))
   .join('')}
 <h3>Kadra</h3>${staff
   .filter((a) => inYear(a, t))
   .map((a) => '<p>' + a[0] + ' · ' + a[1] + '</p>')
   .join('')}</article>`,
   )
   .join('')}</div></section>`,
  (ids) => {
    const places = [
      ['Sala lekcyjna', 'classroom', 'Klasa ' + label(), 'c' + c],
      ['Biblioteka', 'library', 'Cała szkoła', 's'],
      ['Boisko', 'gym', 'Cała szkoła', 's'],
      ...active().map((i) => [
        groups[i][1] === 'mic'
          ? 'Studio'
          : groups[i][1] === 'choir'
            ? 'Sala muzyczna'
            : groups[i][0],
        groups[i][1],
        groups[i][0],
        'g' + i,
      ]),
    ]
    const [name, key, link, k] = places[place]
    return `${header()}<div class="atlas"><aside>${stamp()}<h1>Miejsca</h1>${picker()}${places.map(([s], n) => b('place:' + n, '<small>0' + (n + 1) + '</small>' + s + icon('arrow-up-right'), place === n ? 'on' : '')).join('')}</aside>
 <section>${pic(key, name)}<div><small>${term(y)} &nbsp; / &nbsp; ${school}</small><h2>${name}</h2>${b('room:' + k, link + ' ' + icon('chat-circle'), 'primary')}</div></section></div>`
  },
]
function render() {
  if (d === 21) {
    updateHistory()
    refreshChannels()
  }
  main.innerHTML = d === 21 ? registerView(list()) : views[d - 11](list())
  bottom()
  if (d === 21) paintWindows()
}
function bottom() {
  document
    .querySelectorAll('.log')
    .forEach((el) => (el.scrollTop = el.scrollHeight))
}
function setYear(t) {
  y = t
  if (d === 21) {
    at = t + '-10-01'
    half = 1
  }
  slide = place = 0
  room = 'g' + active()[0]
  if (!available(y).includes(c)) c = 0
  render()
}
function show(content) {
  dialog.innerHTML = b('close', icon('x'), 'close', 'Zamknij') + content
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  bottom()
}
const input = (name, placeholder) =>
  `<input name="${name}" aria-label="${placeholder}" placeholder="${placeholder}" required maxlength="70">`
const editor = (type, title, fields) =>
  show(
    `<h2>${title}</h2><form data-edit="${type}">${fields}<button class="primary">Zapisz</button></form>`,
  )
function handle(action) {
  const [a, k, arg] = action.split(':'),
    i = +k
  if (d === 21 && historyAction(a, k, arg)) return
  switch (a) {
    case 'close':
      dialog.close()
      break
    case 'home':
      dialog.close()
      scrollTo(0, 0)
      break
    case 'year':
      setYear(i)
      break
    case 'filter':
      filter = k
      render()
      break
    case 'class':
      c = i
      render()
      if (dialog.open) handle('classes')
      break
    case 'slide':
      slide = (slide + i + list().length) % list().length
      render()
      break
    case 'frame':
      slide = i
      render()
      break
    case 'place':
      place = i
      render()
      break
    case 'swap':
      ;[y, other] = [other, y]
      setYear(y)
      break
    case 'channel':
      room = k
      render()
      break
    case 'visit':
      setYear(i)
      handle('room:g' + arg)
      break
    case 'room':
      show(talk(k))
      break
    case 'events':
      setYear(i)
      handle('timeline')
      break
    case 'timeline':
      show('<h2>Kronika szkoły</h2>' + picker() + list().map(entry).join(''))
      break
    case 'photos':
      show(
        '<h2>Zdjęcia</h2>' +
          row(picker(), add) +
          '<div class="tiles">' +
          list()
            .map((i) => photo(i))
            .join('') +
          '</div>',
      )
      break
    case 'leaf':
      switchLeaf(Boolean(i))
      break
    case 'reverse':
      backOfPhoto(i)
      break
    case 'photo': {
      const r = records[i],
        ids = list(),
        n = ids.indexOf(i)
      show(
        `<h2>${r[3]}</h2>${img(i)}${row('<small>' + scope(i) + ' · ' + r[1] + ' · ' + term(y) + '</small>', b('photo:' + ids[(n + ids.length - 1) % ids.length], icon('arrow-left'), '', 'Poprzednie') + b('photo:' + ids[(n + 1) % ids.length], icon('arrow-right'), '', 'Następne'))}<p>${r[4]}</p>${b('room:p' + i, 'Wspomnienia', 'primary')}`,
      )
      break
    }
    case 'classes':
      show(
        '<h2>Klasy · ' +
          term(y) +
          '</h2>' +
          tabs() +
          '<p>' +
          changeTutor() +
          '</p>' +
          roster() +
          row(
            b('newPerson', 'Dopisz osobę', 'link'),
            b('room:c' + c, 'Czat klasy', 'primary'),
          ),
      )
      break
    case 'search':
      show(
        '<h2>Uczniowie</h2><input type="search" aria-label="Szukaj osób" placeholder="Imię lub nazwisko">' +
          available(y)
            .map((i) => roster(i))
            .join(''),
      )
      break
    case 'person':
      show(
        '<div class="profile">' +
          person(i) +
          '</div><h2>' +
          people[i].name +
          '</h2><p>Klasa ' +
          label(classes.findIndex((a) => a.ids.includes(i))) +
          ' · ' +
          term(y) +
          '</p>' +
          active()
            .filter((j) => groups[j][4].includes(i))
            .map(club)
            .join('') +
          (i ? b('room:u' + i, 'Napisz prywatnie', 'primary') : ''),
      )
      break
    case 'staff':
      show(
        '<h2>Kadra · ' +
          term(y) +
          '</h2>' +
          teachers() +
          b('newTeacher', 'Dodaj nauczyciela', 'primary'),
      )
      break
    case 'groups':
      show(
        '<h2>Grupy · ' +
          term(y) +
          '</h2>' +
          clubs() +
          b('newGroup', 'Dodaj grupę', 'primary'),
      )
      break
    case 'chat':
      show(
        '<h2>Rozmowy</h2>' +
          rooms()
            .map(([key, l]) =>
              b('room:' + key, icon('chat-circle') + l, 'club'),
            )
            .join('') +
          b('search', 'Napisz prywatnie', 'primary'),
      )
      break
    case 'groupPhoto':
      show(
        '<h2>' +
          groups[i][0] +
          '</h2>' +
          pic(groups[i][1]) +
          b('room:g' + i, 'Wróć do rozmowy', 'link'),
      )
      break
    case 'members':
      show(
        '<h2>' +
          groups[i][0] +
          '</h2>' +
          groups[i][4]
            .map((j) =>
              b(
                'person:' + j,
                person(j) +
                  people[j].name +
                  ' · ' +
                  (d === 21 && !here(j)
                    ? 'Poza szkołą'
                    : label(classes.findIndex((a) => a.ids.includes(j)))),
                'student',
              ),
            )
            .join('') +
          b('room:g' + i, 'Rozmawiaj', 'primary'),
      )
      break
    case 'newPerson':
      editor(a, 'Klasa ' + label(), input('name', 'Imię i nazwisko'))
      break
    case 'newTeacher':
      editor(
        a,
        'Kadra · ' + term(y),
        input('name', 'Imię i nazwisko') + input('subject', 'Przedmiot'),
      )
      break
    case 'newGroup':
      editor(
        a,
        'Nowa grupa · ' + term(y),
        input('name', 'Nazwa grupy') +
          '<p>Skład grupy</p>' +
          available(y)
            .map((j) =>
              classes[j].ids
                .map(
                  (n) =>
                    `<label><input type="checkbox" name="member" value="${n}" ${n ? '' : 'checked'}> ${people[n].name} · ${label(j)}</label>`,
                )
                .join(''),
            )
            .join(''),
      )
      break
    case 'add':
      editor(
        a,
        'Zdjęcie · ' + term(y),
        '<input name="file" type="file" required accept="image/jpeg,image/png,image/webp">' +
          input('name', 'Tytuł') +
          input('desc', 'Opis') +
          '<select name="scope"><option value="">Szkoła</option>' +
          available(y)
            .map((n) => `<option value="${n}">Klasa ${label(n)}</option>`)
            .join('') +
          '</select>',
      )
      break
  }
}
document.onclick = (e) => {
  const el = e.target.closest('[data-a]')
  if (el) handle(el.dataset.a)
}
document.onchange = (e) => {
  if (d === 21) journalChange(e.target)
  if (!e.target.dataset.side) return
  if (e.target.dataset.side === 'tutor') {
    tutors.set(y + '-' + c, +e.target.value)
    render()
    if (d !== 21) handle('classes')
    return
  }
  if (e.target.dataset.side === 'other') {
    other = +e.target.value
    render()
    return
  }
  setYear(+e.target.value)
  if (dialog.open)
    handle(dialog.querySelector('.tiles') ? 'photos' : 'timeline')
}
dialog.oninput = (e) => {
  if (e.target.type === 'search')
    dialog
      .querySelectorAll('.student')
      .forEach(
        (el) =>
          (el.hidden = !el.textContent
            .toLowerCase()
            .includes(e.target.value.toLowerCase())),
      )
}
const safe = (v) =>
  v
    .trim()
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
document.onsubmit = (e) => {
  e.preventDefault()
  const form = e.target,
    k = form.dataset.room,
    fd = new FormData(form)
  if (d === 21 && form.dataset.live) return sendLive(form)
  if (k) {
    const text = safe(form.querySelector('input').value)
    if (!text) return
    const id = roomKey(k)
    threads.set(id, [...(threads.get(id) || []), [0, text]])
    render()
    if (dialog.open) show(talk(k))
    document
      .querySelector(dialog.open ? 'dialog input' : '.talk input')
      ?.focus()
    return
  }
  if (d === 21 && saveJournal(form, fd)) return
  const name = safe(fd.get('name'))
  if (!name) return
  let next
  switch (form.dataset.edit) {
    case 'newTeacher':
      staff.push([name, safe(fd.get('subject')), y, y])
      next = 'staff'
      break
    case 'newPerson':
      classes[c].ids.push(people.push({ name }) - 1)
      next = 'classes'
      break
    case 'newGroup': {
      const members = fd.getAll('member').map(Number)
      if (d === 21 && location.protocol !== 'file:') {
        const report = (text) => {
          let out = form.querySelector('output')
          if (!out) {
            out = document.createElement('output')
            form.append(out)
          }
          out.textContent = text
        }
        if (!connected) return report('Brak połączenia z serwerem czatu.')
        if (members.some((n) => n >= 12))
          return report('W trybie demo wybierz osoby z kontami testowymi.')
        socket
          .timeout(5000)
          .emit(
            'createClub',
            { name: fd.get('name'), year: y, ids: members },
            (error, ok) => {
              if (error || !ok) return report('Nie udało się dodać grupy.')
              goTo('groups')
            },
          )
        return
      }
      groups.push([
        name,
        'book',
        y,
        y,
        members.length ? members : [0],
        'Witajcie w grupie!',
      ])
      next = 'groups'
      break
    }
    case 'add':
      records.push([
        y,
        'Dodano',
        URL.createObjectURL(fd.get('file')),
        name,
        safe(fd.get('desc')),
        fd.get('scope') === '' ? null : +fd.get('scope'),
      ])
      next = 'photos'
      break
  }
  render()
  handle(next)
}
if (d === 21) {
  menu.splice(4, 0, ['plan', 'calendar-blank', 'Plan lekcji'])
  initialiseHistory()
  connectLive()
  refreshChannels()
  if (pop) {
    document.body.classList.add('pop')
    if (channels.has(pop)) selected = pop
  }
}
render()
