// The book is a second presentation of the same chronicle data as 11.
const insignia = `<svg viewBox="0 0 64 66" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
<path d="M5 5Q32 0 59 5V34Q58 51 32 63Q6 51 5 34ZM9 9Q32 5 55 9V34Q54 49 32 59Q10 49 9 34Z"/>
<path d="M16 23q8-2 16 3 8-5 16-3v17q-8-2-16 3-8-5-16-3ZM32 26v17m-12-15 8 2m-8 3 8 2m8-5 8-2m-8 7 8-2M32 13v7m-7-5 3 5m11-5-3 5M27 48h10"/></svg>`
const ring = `<svg viewBox="0 0 110 60" aria-hidden="true"><path d="M78 8C32-2 -8 19 6 40S103 58 105 27C107 9 65 0 29 13" fill="none" stroke="currentColor" stroke-width="2"/></svg>`
const sketches = [
  'M5 16H57V46H5ZM7 16 49 2M10 21h42v5H10ZM9 33h22m-22 4h22M9 41h22 M48 36a6 6 0 1 1-12 0 6 6 0 1 1 12 0M52 31v10M14 13h8',
  'M20 38V12L49 5V31M20 18L49 11M20 38c0 8-16 9-16 2s16-10 16-2M49 31c0 8-16 9-16 2s16-10 16-2M7 10l5 4M4 20h6M54 21l5-4',
  'M4 11Q16 6 31 16 46 5 58 11V42Q45 37 31 46 18 37 4 42ZM31 16V46M10 19l14 3m-14 4 14 3m-14 4 14 3m14-14 14-3m-14 10 14-3',
  'M5 43 26 6 48 43ZM14 43l12-20 11 20M41 8l17 30M44 13l-4 3m8 3-4 3m8 3-4 3m8 3-4 3',
]
function schoolClub(i) {
  const [name, , , , ids] = groups[i]
  return b(
    'room:g' + i,
    `<svg viewBox="0 0 64 50" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${sketches[i] || sketches[2]}"/></svg><span>${name}<small>${count(ids.length)}</small></span>` +
      icon('caret-right'),
    'school-club',
  )
}
function registerEntry(i) {
  const [start, date, , heading, copy] = records[i]
  const autumn = ['IX', 'X', 'XI', 'XII'].includes(date.split(' ')[1])
  const fullDate =
    date === 'Dodano' ? term(start) : date + ' ' + (autumn ? start : start + 1)
  const key = 'p' + i
  const replies = threads.get(roomKey(key)) || []
  return `<article class="lesson">
 <div class="report"><time>${fullDate}</time><h2>${heading}</h2><span>${scope(i)}</span></div>
 <div class="print">${photo(i, false)}${b('reverse:' + i, icon('rows') + 'Odwróć', 'reverse', 'Odwróć zdjęcie')}</div>
 <p>${copy}</p>
 <footer>${b('room:' + key, icon('chat-circle') + 'Wspomnienia (' + (2 + replies.length) + ')')}${b('room:' + key, icon('pencil-simple') + 'Dopisz swoje')}</footer>
 </article>`
}
const backs = [
  'Kto by pomyślał, że będziemy tęsknić nawet za kartkówkami…',
  'Nie wracamy dziś do domu przed zachodem słońca!',
  'Pierwsza audycja z nowego studia. Taśma jeszcze się kręci.',
  'Pani Zając i nasze trzy głosy.',
  'Te notatki uratowały pół klasy!',
  'Moja ławka przy oknie.',
]
function backOfPhoto(i) {
  const r = records[i]
  show(
    `<div class="backprint"><small>${scope(i)} &nbsp; / &nbsp; ${term(r[0])}</small><p>${backs[i] || r[4]}</p><strong>${r[3]}</strong></div>${row(b('photo:' + i, icon('arrow-left') + 'Zobacz zdjęcie'), b('room:p' + i, 'Wspomnienia', 'primary'))}`,
  )
}
let rosterOpen = false
function switchLeaf(showRoll) {
  rosterOpen = showRoll
  render()
  window.scrollTo(0, 0)
  document.querySelector('.leaf-tabs .current').focus({ preventScroll: true })
}
function registerView(ids) {
  const page = historyPage()
  const roll = [...classes[c].ids].sort((a, b) =>
    people[a].name
      .split(' ')
      .at(-1)
      .localeCompare(people[b].name.split(' ').at(-1), 'pl'),
  )
  return `<div class="binding" data-page="${page || 'timeline'}"><aside class="cloth">
 ${b('home', insignia + '<span>Dziennik <br>Klasowy</span>', 'wordmark')}
 <div class="exlibris"><strong>II Liceum Ogólnokształcące</strong><small>im. Jana III Sobieskiego</small><span>Kraków</span></div>
 ${nav()}
 ${b('search', icon('magnifying-glass') + 'Znajdź osobę', 'find', 'Znajdź osobę')}
 ${b('person:' + actor, person(actor) + '<span>' + people[actor].name + '<small>Mój profil</small></span>', 'me', 'Mój profil')}
 </aside>
 ${
   page
     ? page === 'groups'
       ? groupsPage()
       : page === 'chat'
         ? chatPage()
         : historyView(page)
     : `<div class="leaf-tabs">${b('leaf:0', 'Kronika', rosterOpen ? '' : 'current')}${b('leaf:1', 'Lista klasy ' + label(), rosterOpen ? 'current' : '')}</div>
 <div class="spread ${rosterOpen ? 'turned' : ''}">
 <section class="chronicle">
 <div class="sheet-title">${title('Kronika szkoły', add)}</div>
 <div class="ruler"><small>Rok szkolny</small>${rail()}</div>
 <div class="columns"><span>Data</span><span>Temat wpisu</span><span>Oddział</span></div>
 ${ids.map(registerEntry).join('') || '<p>Brak zdjęć z tego roku. Dodaj pierwszą fotografię.</p>'}
 </section>
 <aside class="roll"><div class="roll-inner">
 <div class="ribbon" aria-hidden="true"></div><div class="roll-picker">${picker()}</div>
 ${row('<h2>Lista uczniów</h2>', b('classes', ring + label(), 'hand', 'Wybierz klasę ' + label()))}
 <div class="mentor">Wych. ${b('staff', tutor(c))}</div>
 <small>Stan na ${displayDate(at)}</small><div class="register-lines"><div><small>Lp.</small><small>Imię i nazwisko</small></div>
 ${roll.map((j, n) => b('person:' + j, '<small>' + (n + 1) + '.</small>' + person(j) + '<span>' + people[j].name + '</span>' + icon('arrow-up-right'))).join('')}</div>
 <div class="row actions">${b('newPerson', icon('user-plus') + 'Dopisz osobę')}${b('room:c' + c, icon('chat-circle') + 'Czat klasy')}</div>
 ${row('<h2>Po lekcjach</h2>', b('groups', 'Grupy ' + icon('arrow-right')))}
 ${active().map(schoolClub).join('')}
 </div></aside></div>`
 }</div>`
}
