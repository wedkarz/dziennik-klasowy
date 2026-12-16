const main = document.querySelector('main')
const dialog = document.querySelector('dialog')
const design = Number(new URLSearchParams(location.search).get('d')) || 1
document.body.className = 'd' + design
document.title = directions[design - 1]?.[0] + ' · Dziennik Klasowy'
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
const people = names.map((name, i) => ({
  name,
  key: 'abidkfmhnjgp'[i],
  city: ['Kraków', 'Warszawa', 'Gdańsk', 'Poznań', 'Paryż', 'Wrocław'][i % 6],
}))
const photos = [
  ['class', 'Ostatni dzień szkoły', 'Kraków', '1998'],
  ['lake', 'Zielona szkoła', 'Dolomity', '1996'],
  ['friends', 'Wakacje nad morzem', 'Hel', '1997'],
  ['gym', 'Finał międzyszkolny', 'Kraków', '1996'],
  ['bus', 'Noc w autokarze', 'Bolzano', '1995'],
  ['classroom', 'Lekcja z profesorem', 'Kraków', '1997'],
  ['walk', 'Droga na szczyt', 'Dolomity', '1996'],
  ['crowd', 'Zjazd po 20 latach', 'Kraków', '2018'],
  ['concert', 'Pierwszy koncert', 'Katowice', '1997'],
  ['book', 'Przed maturą', 'Kraków', '1998'],
  ['forest', 'Rajd klasowy', 'Beskidy', '1995'],
  ['cafe', 'Znowu przy jednym stole', 'Kraków', '2023'],
  ['mountain', 'Widok z przełęczy', 'Dolomity', '1996'],
]
const school = 'II LO im. Jana III Sobieskiego'
const years = '1994–1998'
const eventTitle = 'Zjazd po 30 latach'
const date = '17 czerwca 2028'
const place = 'Kraków, Stare Miasto'
const pad = (n) => String(n).padStart(2, '0')
const icon = (k) => `<i class="ph ph-${k}" aria-hidden="true"></i>`
const img = (key, alt = '', cls = '') =>
  `<img class="${cls}" src="${key === 'class' ? '../public/class.jpg' : 'assets/' + key + '.jpg'}" alt="${alt}">`
const portrait = (i) => img(people[i].key, people[i].name, 'avatar')
const faces = (n = 4) =>
  `<span class="faces">${people
    .slice(0, n)
    .map((_, i) => portrait(i))
    .join('')}</span>`
const button = (act, html, cls = '', label = '') =>
  `<button data-do="${act}" class="${cls}" ${label ? 'aria-label="' + label + '"' : ''}>${html}</button>`
const arrow = icon('arrow-up-right')
const brand = (label = 'Dziennik Klasowy') =>
  button('home', icon('book-open') + label, 'brand')
const account = () => button('person:0', portrait(0), 'account', 'Profil Anny')
const menu = (items) =>
  `<nav>${items.map(([action, text, symbol]) => button(action, (symbol ? icon(symbol) : '') + text)).join('')}</nav>`
const links = [
  ['home', 'Moja klasa'],
  ['people', 'Osoby'],
  ['album', 'Zdjęcia'],
  ['event', 'Spotkania'],
  ['chat', 'Czat'],
]
const photo = (i, cls = '') =>
  button('photo:' + i, img(photos[i][0], photos[i][1]), 'photo ' + cls)
const heading = (label, action) =>
  `<h3>${label}${action ? button(action, arrow, '', 'Otwórz ' + label) : ''}</h3>`
const tag = (i) => button('person:' + i, portrait(i) + people[i].name, 'person')
const marker = () => `<div class="dateblock"><b>17</b>CZE</div>`
let going = false,
  liked = false
let slide = 0,
  selected = 1,
  query = '',
  year = '',
  vote = 0
const posts = []
let notes = [
  'Pamiętacie, kto zrobił to zdjęcie?',
  'Chyba pan Andrzej, nasz wychowawca!',
]
function social() {
  return `<header>${brand()}${button('people', icon('magnifying-glass') + 'Szukaj osób w klasie', 'searchbox')}<div>${button('chat', icon('chat-circle-dots'), '', 'Czat') + button('activity', icon('bell'), '', 'Powiadomienia') + account()}</div></header>
 <section class="social">
 <aside><div class="school"><b>4B</b><div><strong>Klasa IV B</strong><small>${years} · Kraków</small></div></div>
 ${menu([
   ['home', 'Tablica', 'house'],
   ['people', 'Osoby z klasy', 'users'],
   ['album', 'Albumy', 'images'],
   ['event', 'Spotkania', 'calendar-blank'],
   ['chat', 'Czat klasowy', 'chat-circle'],
 ])}
 <hr><small>MOJA SZKOŁA</small><p>${school}</p><small>Kraków</small></aside>
 <section><div class="row"><h1>Tablica klasy</h1>${button('write', icon('plus') + 'Dodaj wpis', 'cta')}</div>
 ${posts.map((text) => `<article>${tag(0)}<p>${text}</p></article>`).join('')}
 <article><div class="by">${tag(1)}<small>2 godz. temu</small></div>
 <p>Znalazłem wczoraj zdjęcie z zakończenia szkoły. Kto jeszcze pamięta, co było zaraz potem?</p>
 ${photo(0)}<div class="react">${likeButton()}${button('chat', icon('chat-circle') + notes.length + ' komentarze')}</div>
 <div class="by">${portrait(0)}<p><b>Anna</b> &nbsp; ${notes[0]}</p></div></article>
 <article>${tag(2)}<p>${notes[1]}</p></article></section>
 <aside><article>${heading('Najbliższe spotkanie', 'event')}${photo(11)}<h4>${eventTitle}</h4><small>${date} · Kraków</small><div class="row">${faces()}${button('event', 'Szczegóły →')}</div></article>
 <article>${heading('Nasza klasa', 'people')}${[0, 2, 3, 5].map(tag).join('')}</article></aside>
 </section>`
}
function newspaper() {
  return `<section class="gazette"><header><span>KRAKÓW · ROCZNIK 1998</span>${brand()}${button('chat', 'Poczta ' + icon('envelope'))}</header>
 <div class="rule"><span>Wydanie klasowe</span>${menu(links)}<span>Klasa IV B</span></div>
 <div class="columns"><article><div class="eyebrow">Z ARCHIWUM PAWŁA MAZURA</div>
 <h1>Ostatni dzwonek,<br><em>pierwsze wspomnienia</em></h1>
 ${photo(0)}<small>Klasa IV B przed szkołą, czerwiec 1998 r.</small>
 <p>W starym pudełku po butach, między świadectwem a kasetą z muzyką, Paweł odnalazł naszą ostatnią wspólną fotografię.</p></article>
 <aside><b class="rubric">Kalendarz towarzyski</b><h2>Zjazd po trzydziestu latach</h2><p>W sobotę 17 czerwca wracamy do Krakowa. Anna i Michał zbierają zgłoszenia.</p>
 ${button('event', 'Potwierdź udział ' + arrow, 'cta')}<hr>
 <b class="rubric">Kartka z podróży</b>${photo(1)}<h2>Zielona szkoła w Dolomitach</h2>${button('album', 'Zobacz fotoreportaż ' + arrow)}</aside></div></section>`
}
function film() {
  const [key, title, city, year] = photos[slide]
  return `<header>${brand()}<span>IV B &nbsp; / &nbsp; ${years}</span>${button('album', icon('squares-four') + 'Wszystkie zdjęcia')}</header>
 <section class="darkroom"><div class="screen"><div class="row"><span>ARCHIWUM KLASY</span><span>${pad(slide + 1)} / ${photos.length}</span></div>
 ${photo(slide, 'projected')}
 <div class="filmstrip">${photos.map(([key, title], i) => button('slide:' + i, img(key, title), i === slide ? 'current' : '')).join('')}</div>
 </div><aside><div class="row"><b>${city} · ${year}</b>${likeButton()}</div>
 <h1>${title}</h1>${tag(1)}
 <hr>${heading('Komentarze (' + notes.length + ')', 'chat')}
 ${comments()}${button('write', 'Dopisz wspomnienie ' + icon('plus'), 'outline')}
 <div class="controls">${button('prev', icon('arrow-left'), '', 'Poprzednie zdjęcie') + button('next', icon('arrow-right'), '', 'Następne zdjęcie')}</div></aside></section>`
}
function yearbook() {
  return `<header>${brand('dziennik klasowy') + menu(links) + account()}</header>
 <section class="yearbook"><div class="row"><h1>Klasa IV B<span>.</span></h1><div><strong>Kraków, ’98</strong><br>${school}</div>${button('people', icon('magnifying-glass') + 'Znajdź osobę', 'cta')}</div>
 <div class="portraits">${people.map((p, i) => button('person:' + i, portrait(i) + '<span>' + p.name + arrow + '</span>')).join('')}</div></section>`
}
function scrapbook() {
  const print = (id, text) =>
    button(
      'photo:' + id,
      img(photos[id][0], photos[id][1]) + '<span>' + text + '</span>',
      'print p' + id,
    )
  return `<header>${brand()}${menu(links)}${account()}</header><section class="board"><div class="scribble"><small>${school} · Kraków</small><h1>Nasza IV B</h1><div>1994 — 1998</div></div>
 ${print(0, 'Ostatni dzwonek, czerwiec ’98 ♡') + print(2, 'Hel, lato 1997') + print(1, 'Zielona szkoła, 1996')}
 ${button('event', '<b>Rezerwujcie termin!</b>17 czerwca 2028<br>Zjazd w Krakowie<br><em>Do zobaczenia! – Ania</em>', 'sticky')}
 ${button('chat', icon('chat-circle') + 'Co u Was słychać?', 'note')}
 </section>`
}
function travel() {
  return `<section class="landscape"><header>${brand()}${menu(links)}${account()}</header>
 <article><div class="eyebrow">KLASA IV B &nbsp; / &nbsp; WYJAZD ROCZNICOWY</div><h1>Wracamy<br><em>w Dolomity.</em></h1><p>Trzydzieści lat po maturze spotykamy się na szlaku, którym szliśmy razem na zielonej szkole.</p>
 ${button('travel', 'Zobacz plan wyjazdu ' + arrow, 'cta')}</article>
 <footer><span>${icon('calendar-blank')} 17–19 czerwca 2028</span><span>${icon('map-pin')} Bolzano</span>${button('people', faces(5) + (going ? 10 : 9) + ' osób jedzie')}</footer></section>
 <div class="trail">${photo(6)}<div><em>Z albumu klasy</em><h2>Tak było w 1996</h2>${button('album', 'Wszystkie wspomnienia ' + arrow)}</div></div>`
}
function poster() {
  return `<header>${brand()}${menu(links)}${button('people', 'IV B / 1998 ' + arrow)}</header>
 <section class="poster"><article><div class="row"><span>SOBOTA · 18:00</span><span>KRAKÓW, POLSKA</span></div><h1>30 LAT<br>PO MATURZE<span>!</span></h1><div class="row">${button('rsvp', going ? 'Jestem na liście ✓' : 'Będę na zjeździe ' + icon('arrow-up-right'), 'cta')}${button('people', faces() + ' ' + (going ? 10 : 9) + ' potwierdzeń')}</div></article>
 <aside><strong>17.06<span>’28</span></strong>${photo(7)}<div class="row"><b>Gdzie się widzimy?</b>${button('vote', 'Głosuj ' + arrow)}</div></aside></section>
 <section class="lineup">${heading('PROGRAM', 'event')}<div>18:00 &nbsp; Pod szkołą</div><div>19:00 &nbsp; Wspólne zdjęcie</div><div>20:00 &nbsp; Kolacja</div></section>`
}
function directory() {
  const p = people[selected]
  return `<header>${brand()}${menu(links)}${account()}</header>
 <section class="directory"><aside><small>II LO &nbsp; / &nbsp; KRAKÓW &nbsp; / &nbsp; IV B</small><h1>Absolwenci</h1>
 <label>${icon('magnifying-glass')}<input type="search" aria-label="Wyszukaj" placeholder="Imię lub nazwisko"></label>
 <div class="register">${people.map((p, i) => button('select:' + i, portrait(i) + p.name + icon('caret-right'), selected === i ? 'current' : '')).join('')}</div></aside>
 <article><div class="row"><small>KARTA ABSOLWENTA</small><span>${pad(selected + 1)} / 12</span></div><div class="diptych">${portrait(selected) + photo(0)}</div>
 <h2>${p.name}</h2><p>${p.city} &nbsp; · &nbsp; IV B, ${years}</p><div class="links">${button('message:' + selected, icon('envelope') + 'Napisz wiadomość', 'cta') + button('person:' + selected, 'Pełny profil ' + arrow)}</div></article></section>`
}
function ledger() {
  return `<section class="notebook"><header>${brand()}${menu(links)}${account()}</header>
 <div class="pages"><article><div class="row"><small>II LO · Kraków</small><small>1994 — 1998</small></div>
 <h1>Klasa IV B</h1>${photo(0)}<p>Nasza ostatnia wspólna lekcja</p>${button('album', 'Zajrzyj do albumu ' + arrow)}</article>
 <article><div class="row"><h2>Dziennik klasy</h2>${button('write', icon('pencil-simple'), '', 'Nowy wpis')}</div>
 ${[...posts.map((text, i) => ['Dziś', text, 'post:' + i]), ['17 VI', 'Zjazd absolwentów', 'event'], ['12 VI', 'Paweł dodał zdjęcie', 'photo:0'], ['09 VI', 'Kto pamięta zieloną szkołę?', 'photo:1'], ['08 VI', 'Nowa wiadomość od Julii', 'chat'], ['06 VI', 'Głosujemy na miejsce zjazdu', 'vote'], ['02 VI', 'Ola dołączyła do klasy', 'person:4']].map(([d, t, a]) => button(a, '<small>' + d + '</small><span>' + t + '</span>' + arrow)).join('')}
 ${button('people', faces(5) + 'Lista obecności →', 'roll')}</article></div></section>`
}
function gallery() {
  return `<header>${brand('Dziennik Klasowy.') + menu(links) + button('chat', 'Rozmowy ' + arrow)}</header>
 <section class="museum"><div class="row"><h1>Archiwum <em>IV B</em></h1><div><p>${school}<br>Kraków · ${years}</p></div></div><div class="filters">${['', '1995', '1996', '1997', '1998', '2018', '2023'].map((y) => button('year:' + y, y || 'Wszystkie', year === y ? 'current' : '')).join('')}</div>
 <div class="collection">${[1, 0, 2, 6, 7, 9, 10, 5, 11, 4, 8, 12, 3]
   .filter((i) => !year || year === photos[i][3])
   .map(
     (i) =>
       `<article>${photo(i)}<div class="row">${photos[i][1]}<small>${photos[i][3]}</small></div></article>`,
   )
   .join('')}</div></section>`
}
const messages = new Map()
function likeButton() {
  return button(
    'like',
    icon('heart') + ' ' + (liked ? 9 : 8),
    liked ? 'liked' : '',
    'Polub zdjęcie',
  )
}
function comments() {
  return notes
    .slice(-3)
    .map(
      (text, i) =>
        `<div class="comment">${portrait(i % 2 ? 2 : 0)}<p>${text}</p></div>`,
    )
    .join('')
}
function show(html, cls = '') {
  dialog.className = cls
  dialog.innerHTML = button('close', icon('x'), 'close', 'Zamknij') + html
  if (!dialog.open) dialog.showModal()
}
let light = 0
function lightbox(id) {
  light = id
  const [key, title, city, year] = photos[id]
  show(
    `${img(key, title)}<div class="row"><div><h2>${title}</h2><p>${city}, ${year}</p></div><div class="links">${button('back', icon('arrow-left'), '', 'Poprzednie') + button('forward', icon('arrow-right'), '', 'Następne')}</div></div>${button('chat', 'Rozmowa klasy ' + arrow)}`,
    'lightbox',
  )
}
function render() {
  main.innerHTML = [
    social,
    newspaper,
    film,
    yearbook,
    scrapbook,
    travel,
    poster,
    directory,
    ledger,
    gallery,
  ][design - 1]()
  const search = main.querySelector('[type=search]')
  if (search) {
    search.value = query
    search.oninput = () => {
      query = search.value
      const clean = (s) =>
        s
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replaceAll('ł', 'l')
      const entries = document.querySelectorAll('.register button')
      entries.forEach(
        (b, i) => (b.hidden = !clean(names[i]).includes(clean(query))),
      )
    }
    search.oninput()
  }
  document
    .querySelector('.filmstrip .current')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function openChat(id) {
  const direct = Number.isInteger(id)
  const list = direct ? messages.get(id) || [] : notes
  show(`<h2>${direct ? names[id] : 'Czat klasy IV B'}</h2><section class="talk">${list.map((text, i) => `<div class="comment">${portrait(!direct && i === 1 ? 2 : 0)}<p>${text}</p></div>`).join('')}</section>
 <form><input aria-label="Wiadomość" placeholder="Napisz wiadomość…" maxlength="500" required><button class="cta" aria-label="Wyślij">${icon('paper-plane-tilt')}</button></form>`)
  const field = dialog.querySelector('input')
  field.focus()
  dialog.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    if (!field.value.trim()) return
    list.push(
      field.value.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
    )
    if (direct) messages.set(id, list)
    render()
    openChat(id)
    dialog.querySelector('.talk').scrollTop = 99999
  }
}
let trip = false
function eventView() {
  show(
    `<h2>${trip ? 'Wyjazd w Dolomity' : eventTitle}</h2>${img(trip ? 'lake' : 'crowd', 'Spotkanie', 'cover')}<h3>${date}</h3><p>${trip ? 'Bolzano · 10:00, dworzec kolejowy' : place + ' · 18:00, przed szkołą'}</p><p>${trip ? 'Sobota · spacer i wspólna kolacja<br>Niedziela · wycieczka nad jezioro<br>Poniedziałek · powrót' : '19:00 · Pamiątkowe zdjęcie<br>20:00 · Wspólna kolacja'}</p>${faces()}<p>${going ? 10 : 9} potwierdzeń</p>${button('rsvp', going ? 'Zrezygnuj z udziału' : 'Potwierdź udział', 'cta')}`,
  )
}
function handle(action) {
  const [key, arg] = action.split(':')
  const id = Number(arg)
  switch (key) {
    case 'close':
      dialog.close()
      break
    case 'home':
      dialog.close()
      year = ''
      query = ''
      slide = 0
      selected = 1
      render()
      scrollTo(0, 0)
      break
    case 'people':
      show(
        '<h2>Osoby z IV B</h2><input type="search" aria-label="Szukaj osób" placeholder="Imię lub nazwisko"><div class="roster">' +
          people.map((_, i) => tag(i)).join('') +
          '</div>',
      )
      dialog.querySelector('input').oninput = (e) =>
        dialog
          .querySelectorAll('.person')
          .forEach(
            (b) =>
              (b.hidden = !b.textContent
                .toLowerCase()
                .includes(e.target.value.trim().toLowerCase())),
          )
      break
    case 'person':
      show(
        `${portrait(id)}<h2>${names[id]}</h2><p>${people[id].city} · IV B · ${years}</p><p>${school}</p>${button('message:' + id, 'Napisz wiadomość', 'cta')}`,
      )
      break
    case 'album':
      show(
        '<h2>Album klasy</h2><div class="thumbs">' +
          photos.map((_, i) => photo(i)).join('') +
          '</div>',
      )
      break
    case 'photo':
      lightbox(id)
      break
    case 'forward':
    case 'back':
      lightbox(
        (light + photos.length + (key === 'forward' ? 1 : -1)) % photos.length,
      )
      break
    case 'activity':
      show(
        '<h2>Aktualności</h2>' +
          button('photo:0', 'Paweł dodał zdjęcie ' + arrow) +
          button('event', 'Anna zaprasza na zjazd ' + arrow) +
          button('chat', 'Nowy komentarz Julii ' + arrow),
      )
      break
    case 'select':
      selected = id
      render()
      if (innerWidth < 740)
        document.querySelector('.directory article').scrollIntoView()
      break
    case 'year':
      year = arg
      render()
      break
    case 'like':
      liked = !liked
      render()
      break
    case 'slide':
      slide = id
      render()
      break
    case 'next':
    case 'prev':
      slide =
        (slide + photos.length + (key === 'next' ? 1 : -1)) % photos.length
      render()
      break
    case 'post':
      show('<h2>Wpis Anny</h2><p>' + posts[id] + '</p>')
      break
    case 'write':
      if (design === 3) {
        openChat(id)
        break
      }
      show(
        '<h2>Nowy wpis</h2><form><input placeholder="Co słychać?" aria-label="Treść wpisu" maxlength="160" required><button class="cta">Dodaj</button></form>',
      )
      dialog.querySelector('form').onsubmit = (e) => {
        e.preventDefault()
        const text = dialog.querySelector('input').value.trim()
        if (!text) return
        posts.unshift(text.replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
        dialog.close()
        render()
      }
      break
    case 'chat':
    case 'message':
      openChat(id)
      break
    case 'travel':
    case 'event':
      trip = key === 'travel' || design === 6
      eventView()
      break
    case 'rsvp':
      going = !going
      render()
      if (dialog.open) eventView()
      break
    case 'vote':
      if (arg) vote = id
      show(
        '<h2>Gdzie zjemy kolację?</h2>' +
          ['Kazimierz', 'Rynek Główny', 'Podgórze']
            .map((v, i) =>
              button(
                'vote:' + (i + 1),
                v +
                  ' · ' +
                  ([5, 3, 1][i] + Number(vote === i + 1)) +
                  (vote === i + 1 ? ' ✓' : ''),
                'outline',
              ),
            )
            .join(''),
      )
      break
  }
}
document.addEventListener('click', (e) => {
  const item = e.target.closest('[data-do]')
  if (item) handle(item.dataset.do)
  else if (
    e.target === dialog &&
    e.target.getBoundingClientRect().top > e.clientY
  )
    dialog.close()
})
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input')) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const right = e.key === 'ArrowRight'
    if (dialog.open && dialog.classList.contains('lightbox'))
      handle(right ? 'forward' : 'back')
    else if (!dialog.open && design === 3) handle(right ? 'next' : 'prev')
  }
})
render()
