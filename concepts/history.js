// Class identity is its index. Grade and roster are projections at a date.
// Both endpoints of an attendance interval are inclusive, in school-local dates.
const begin = (t) => t + '-09-01',
  finish = (t) => t + '-08-31'
const schoolYear = (s) => Number(s.slice(0, 4)) - (s.slice(5, 7) < '09' ? 1 : 0)
function previousDay(s) {
  const date = new Date(s + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}
const displayDate = (s) => s.split('-').reverse().join('.')
const grades = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']
const dayNames = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek']
const hours = [
  '8:00',
  '8:55',
  '9:50',
  '10:50',
  '11:45',
  '12:40',
  '13:35',
  '14:30',
]
const pageNames = {
  photos: 'Zdjęcia',
  groups: 'Grupy',
  chat: 'Rozmowy',
  classes: 'Klasy',
  staff: 'Kadra',
  plan: 'Plan lekcji',
}
const storageKey = 'dk-register-3'
let at,
  periods = [],
  lessons = [],
  half = 1
const historyPage = () =>
  location.hash.startsWith('#photos/')
    ? 'photos'
    : Object.hasOwn(pageNames, location.hash.slice(1))
      ? location.hash.slice(1)
      : ''
const className = (i) =>
  classes[i].letter + ' · ' + classes[i].start + '–' + classes[i].end
const membersAt = (i, s) =>
  periods
    .filter((p) => p.group === i && p.from <= s && s <= p.to)
    .map((p) => p.student)
const periodList = (id) =>
  periods
    .filter((p) => p.student === id)
    .sort((a, b) => a.from.localeCompare(b.from))
const teacherAt = (i) => tutors.get(y + '-' + i) ?? classes[i].mentor
function initialiseHistory() {
  for (const [group, cl] of classes.entries()) {
    cl.start = cl.end - 4
    cl.mentor = group
    for (const student of cl.ids)
      periods.push({
        student,
        group,
        from: begin(cl.start),
        to: finish(cl.end),
      })
  }
  // Julia changed profiles during second year. Tomek repeated year one.
  periods.find((p) => p.student === 2).from = '1996-02-01'
  periods.push(
    { student: 2, group: 1, from: begin(1994), to: '1996-01-31' },
    { student: 9, group: 0, from: begin(1994), to: finish(1995) },
  )
  staff[4][3] = 1998
  staff[1][3] = 1998
  staff[2][3] = 1998
  staff.push(
    ['Ewa Kot', 'Biologia', 1994, 1998],
    ['Jacek Lis', 'Fizyka', 1994, 1998],
    ['Piotr Wójcik', 'WF', 1994, 1998],
    ['Joanna Stach', 'Język angielski', 1994, 1998],
    ['Adam Nowak', 'Geografia', 1994, 1998],
  )
  for (const year of years) {
    const faculty = staff.map((a, i) => i).filter((i) => inYear(staff[i], year))
    for (const semester of [1, 2])
      for (const group of available(year))
        for (let slot = 0; slot < 30; slot++) {
          if (slot >= 25 && (slot + semester + group) % 2 === 0) continue
          const teacher =
            faculty[
              (Math.floor(slot / 5) * 2 +
                (slot % 5) +
                semester +
                group +
                year) %
                faculty.length
            ]
          lessons.push({
            year,
            semester,
            group,
            slot,
            teacher,
            subject: staff[teacher][1],
          })
        }
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey))
    if (saved) {
      for (const [array, data] of [
        [people, saved.people],
        [classes, saved.classes],
        [staff, saved.staff],
        [groups, saved.groups],
      ])
        array.splice(0, array.length, ...data)
      periods = saved.periods
      lessons = saved.lessons
      for (const [k, v] of saved.tutors) tutors.set(k, v)
      at = saved.at
      c = saved.c
      half = saved.half
      y = schoolYear(at)
    }
  } catch {}
  at ??= y + '-10-01'
  updateHistory()
  window.onhashchange = () => {
    dialog.close()
    flip = location.hash.endsWith('/back')
    albumEdit = false
    render()
    scrollTo(0, 0)
  }
}
function updateHistory() {
  years.splice(
    0,
    years.length,
    ...Array.from(
      new Set(
        classes
          .filter((cl) => !book || cl.school === schoolIndex)
          .flatMap((a) =>
            Array.from({ length: a.end - a.start }, (_, n) => a.start + n),
          ),
      ),
    ).sort(),
  )
  if (!available(y).includes(c)) c = available(y)[0]
  classes.forEach((cl, i) => (cl.ids = membersAt(i, at)))
  try {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({
        people,
        classes,
        staff,
        groups,
        periods,
        lessons,
        tutors: [...tutors],
        at,
        c,
        half,
      }),
    )
  } catch {}
}
function chooseDate(s) {
  at = s
  y = schoolYear(s)
  half = s >= y + 1 + '-02-01' ? 2 : 1
  render()
}
function goTo(page) {
  dialog.close()
  if (historyPage() === page) {
    render()
    scrollTo(0, 0)
  } else location.hash = page
}
const opts = (items, selected) =>
  items
    .map(
      ([id, text]) =>
        `<option value="${id}" ${id === selected ? 'selected' : ''}>${text}</option>`,
    )
    .join('')
const teacherOptions = (id) =>
  opts(
    staff.flatMap(([n, sub], i) =>
      inYear(staff[i]) ? [[i, n + ' · ' + sub]] : [],
    ),
    id,
  )
const classChoices = () =>
  classes.map((cl, i) => [
    i,
    (available(y).includes(i) ? label(i) : cl.letter) +
      ' · ' +
      cl.start +
      '–' +
      cl.end,
  ])
const currentLessons = () =>
  lessons.filter((l) => l.year === y && l.semester === half)
function historyView(page) {
  const buttons = available(y)
    .map((i) =>
      b(
        'class:' + i,
        `<strong>${label(i)}</strong><small>${classes[i].start}–${classes[i].end}</small>`,
        i === c ? 'chosen' : '',
      ),
    )
    .join('')
  return `<section class="book-page">
 ${row('<h1>' + pageNames[page] + '</h1>', picker())}
 <div class="cohorts">${buttons}${b('createClass', icon('plus') + 'Nowa klasa')}</div>
 ${page === 'classes' ? classSheet() : page === 'staff' ? staffSheet() : planSheet()}</section>`
}
const dateControl = () =>
  `<label>Skład na dzień <input type="date" data-date value="${at}" min="${begin(y)}" max="${finish(y + 1)}"></label>`
const here = (i) => periodList(i).find((p) => p.from <= at && p.to >= at)
function classSheet() {
  const ids = classes[c].ids
    .slice()
    .sort((i, j) =>
      people[i].name
        .split(' ')
        .at(-1)
        .localeCompare(people[j].name.split(' ').at(-1), 'pl'),
    )
  const changes = periods.filter(
    (p) =>
      p.group === c &&
      (p.from !== begin(classes[c].start) || p.to !== finish(classes[c].end)),
  )
  return `${classAlbum()}<div class="class-spread"><section>
 ${row('<h2>Oddział ' + classes[c].letter + '</h2>', dateControl())}
 <p>${book ? `Administrator · ${classes[c].admin} <br>` : ''}Wychowawca &nbsp;${b('staff', tutor(c), 'ink')}</p>
 <div class="register-lines"><div><small>Lp.</small><small>Imię i nazwisko</small></div>
 ${ids.map((i, n) => b('person:' + i, '<small>' + (n + 1) + '.</small>' + person(i) + '<span>' + people[i].name + '</span>' + icon('arrow-up-right'))).join('') || '<p class="empty">Brak uczniów w tym dniu.</p>'}</div>
 <div class="actions">${b('newPerson', icon('user-plus') + 'Dopisz osobę')}${b('room:c' + c, icon('chat-circle') + 'Czat klasy')}</div>
 </section><aside><h2>Moje klasy</h2>${!hosted ? historyRows(0) : me() >= 0 ? historyRows(me()) : '<p>Wybierz swoje nazwisko na liście i kliknij „To ja”.</p>'}
 ${hosted && me() < 0 ? b('account', pending().length ? 'Wnioski · ' + pending().length : 'Moje konto', 'link') : b('enroll:' + (hosted ? me() : 0), here(hosted ? me() : 0)?.group === c ? 'Zmień okres nauki' : 'Zapisz mnie do ' + label(), 'primary')}
 <h3>Zmiany w składzie</h3>${changes.map((p) => b('person:' + p.student, people[p.student].name + '<small>' + dates(p) + '</small>', 'period')).join('') || '<p>Bez zmian</p>'}
 ${b('plan', icon('calendar-blank') + 'Plan klasy ' + label(), 'link')}
 </aside></div>`
}
const dates = (p) => displayDate(p.from) + ' – ' + displayDate(p.to)
function historyRows(id) {
  return (
    periodList(id)
      .map((p) =>
        b(
          'jump:' + p.group + ':' + p.from,
          'Oddział ' + className(p.group) + '<small>' + dates(p) + '</small>',
          'period',
        ),
      )
      .join('') || '<p>Brak wpisów</p>'
  )
}
function staffSheet() {
  return `<div class="faculty">${row('<h2>Grono pedagogiczne</h2>', b('newTeacher', icon('plus') + 'Dodaj nauczyciela', 'primary'))}
 <p>${changeTutor()}</p>
 ${staff
   .map(([name, subject, start, end], i) => {
     if (!inYear(staff[i])) return ''
     const taught = available(y).filter((j) =>
       lessons.some((l) => l.year === y && l.group === j && l.teacher === i),
     )
     const roles = available(y).filter((j) => teacherAt(j) === i)
     return `<article><div><h3>${name}</h3><small>${subject} · ${start}–${end + 1}</small></div><div>${roles.length ? 'Wych. ' + roles.map((j) => label(j)).join(', ') : ''}</div><div>${taught.map((j) => b('teach:' + i + ':' + j, label(j) + icon('arrow-up-right'))).join('') || 'Brak lekcji w planie'}</div></article>`
   })
   .join('')}
 </div>`
}
function planSheet() {
  const slots = currentLessons().filter((l) => l.group === c)
  return `${row('<h2>Klasa ' + label() + '</h2>', '<div class="halves">' + [1, 2].map((n) => b('half:' + n, (n === 1 ? 'I' : 'II') + ' semestr', half === n ? 'chosen' : '')).join('') + '</div>')}
 <p>Wybierz pole, aby dodać lub poprawić lekcję.</p>
 <div class="week">${dayNames
   .map(
     (day, j) =>
       `<section><h3>${day}</h3>${hours
         .map((hour, n) => {
           const slot = n * 5 + j,
             l = slots.find((a) => a.slot === slot)
           return b(
             'lesson:' + slot,
             '<small>' +
               hour +
               '</small>' +
               (l
                 ? '<strong>' +
                   l.subject +
                   '</strong><span>' +
                   staff[l.teacher][0] +
                   '</span>'
                 : icon('plus')),
             l ? 'filled' : 'free',
             day +
               ' ' +
               hour +
               ' ' +
               (l ? l.subject + ' ' + staff[l.teacher][0] : 'Dodaj lekcję'),
           )
         })
         .join('')}</section>`,
   )
   .join('')}</div>`
}
function journalForm(kind, heading, fields) {
  show(
    `<h2>${heading}</h2><form data-edit="${kind}" class="journal-form">${fields}<output role="alert"></output><button class="primary">Zapisz</button></form>`,
  )
}
const field = (key, label, value, type = 'text') =>
  `<label>${label}<input type="${type}" required name="${key}" value="${value}" maxlength="${key === 'email' ? 254 : type === 'password' ? 128 : 70}"></label>`
function enrollmentForm(id) {
  const p = id >= 0 ? here(id) : null
  const same = p?.group === c
  journalForm(
    'attendance',
    'Przebieg nauki',
    `<label>Uczeń<select name="student">${opts([[-1, 'Nowa osoba'], ...people.flatMap((a, i) => (!hosted || i === me() ? [[i, a.name]] : []))], id)}</select></label>
 ${id === -1 ? field('name', 'Imię i nazwisko', '') : historyRows(id)}
 <label>Oddział<select name="group">${opts(classChoices(), c)}</select></label>
 ${field('from', 'Od dnia', same ? p.from : p ? at : begin(classes[c].start), 'date')}
 ${field('to', 'Do dnia włącznie', same ? p.to : finish(classes[c].end), 'date')}
 ${p ? `<input type="hidden" name="old" value="${periods.indexOf(p)}"><label><input type="checkbox" name="replace" ${same ? 'checked' : ''}> ${same ? 'Zastąp obecny okres nauki' : 'Zakończ poprzedni wpis dzień przed przeniesieniem'}</label>` : ''}`,
  )
}
function historyAction(a, k, arg) {
  const i = +k
  if (bookAction(a, k)) return true
  if (liveAction(a, k)) return true
  if (Object.hasOwn(pageNames, a) || a === 'home' || a === 'timeline') {
    rosterOpen = false
    goTo(pageNames[a] ? a : '')
    return true
  }
  switch (a) {
    case 'jump':
      selectClass(i)
      at = arg
      y = schoolYear(at)
      half = at >= y + 1 + '-02-01' ? 2 : 1
      goTo('classes')
      break
    case 'class':
      c = i
      render()
      break
    case 'half':
      half = i
      at = half === 1 ? begin(y) : y + 1 + '-02-01'
      render()
      break
    case 'teach':
      c = +arg
      half = lessons.find(
        (l) => l.year === y && l.teacher === i && l.group === c,
      ).semester
      at = half === 1 ? begin(y) : y + 1 + '-02-01'
      goTo('plan')
      break
    case 'person':
      show(
        '<div class="profile">' +
          person(i) +
          '</div><h2>' +
          people[i].name +
          '</h2>' +
          historyRows(i) +
          personRights(i) +
          active()
            .filter((j) => groups[j][4].includes(i))
            .map(club)
            .join('') +
          (i !== actor ? b('room:u' + i, 'Napisz prywatnie', 'primary') : ''),
      )
      break
    case 'newPerson':
      enrollmentForm(-1)
      break
    case 'enroll':
      enrollmentForm(i)
      break
    case 'createClass':
      journalForm(
        'cohort',
        'Nowa klasa',
        field('letter', 'Oznaczenie oddziału', 'D') +
          field('start', 'Pierwszy rok nauki', y, 'number') +
          field('end', 'Rok ukończenia', y + 4, 'number'),
      )
      break
    case 'newTeacher':
      journalForm(
        'faculty',
        'Dodaj nauczyciela',
        field('name', 'Imię i nazwisko', '') +
          field('subject', 'Przedmiot', '') +
          field('start', 'Pierwszy rok szkolny', y, 'number') +
          field('end', 'Ostatni rok szkolny (rok rozpoczęcia)', y, 'number'),
      )
      break
    case 'lesson': {
      const l = currentLessons().find((a) => a.group === c && a.slot === i)
      journalForm(
        'slot',
        dayNames[i % 5] + ' · ' + hours[Math.floor(i / 5)],
        `<input type="hidden" name="slot" value="${i}"><label>Prowadzący<select required name="teacher"><option value="">Wybierz osobę</option>${teacherOptions(l?.teacher)}</select></label>${field('subject', 'Przedmiot', l?.subject || '')}${l ? b('clear:' + i, 'Usuń lekcję', 'link') : ''}`,
      )
      break
    }
    case 'clear':
      lessons = lessons.filter(
        (l) =>
          !(
            l.group === c &&
            l.year === y &&
            l.semester === half &&
            l.slot === i
          ),
      )
      dialog.close()
      render()
      break
    default:
      return false
  }
  return true
}

function saveJournal(form, fd) {
  const type = form.dataset.edit
  if (!['cohort', 'slot', 'attendance', 'faculty'].includes(type)) return false
  const fail = (text) => {
    form.querySelector('output').textContent = text
    return true
  }
  const value = (k) => safe(fd.get(k) || '')
  const start = +value('start'),
    end = +value('end')
  if (type === 'attendance') {
    const group = +value('group'),
      cl = classes[group],
      from = value('from'),
      to = value('to')
    let student = +value('student')
    if (from > to || from < begin(cl.start) || to > finish(cl.end))
      return fail(
        'Podaj okres w granicach ' +
          displayDate(begin(cl.start)) +
          ' – ' +
          displayDate(finish(cl.end)) +
          '.',
      )
    // Apply the transfer and validate the entire replacement before committing either change.
    const next = periods.map((p) => ({ ...p }))
    if (fd.has('replace')) {
      const n = +value('old'),
        old = next[n]
      if (old.group === group) next.splice(n, 1)
      else {
        if (from <= old.from || from > old.to)
          return fail(
            'Data przeniesienia musi wypadać w trakcie poprzedniego okresu nauki.',
          )
        old.to = previousDay(from)
      }
    }
    const conflict = next.find(
      (p) => p.student === student && from <= p.to && p.from <= to,
    )
    if (conflict)
      return fail(
        'W tym czasie uczeń jest już w oddziale ' +
          className(conflict.group) +
          ' (' +
          dates(conflict) +
          '). Zmień daty albo najpierw skróć poprzedni wpis.',
      )
    if (student === -1) {
      if (!value('name')) return fail('Wpisz imię i nazwisko.')
      student = people.push({ name: value('name') }) - 1
    }
    next.push({ student, group, from, to })
    periods = next
    c = group
    if (at < from || at > to) {
      at = from
      y = schoolYear(at)
      half = at >= y + 1 + '-02-01' ? 2 : 1
    }
  } else if (type === 'slot') {
    const slot = +value('slot'),
      teacher = +value('teacher')
    if (!value('subject')) return fail('Podaj przedmiot.')
    const conflict = currentLessons().find(
      (l) => l.group !== c && l.teacher === teacher && l.slot === slot,
    )
    if (conflict)
      return fail(
        'W tym czasie ta osoba prowadzi lekcję w klasie ' +
          label(conflict.group) +
          '.',
      )
    const l = currentLessons().find((l) => l.group === c && l.slot === slot)
    if (l) Object.assign(l, { teacher, subject: value('subject') })
    else
      lessons.push({
        year: y,
        group: c,
        semester: half,
        teacher,
        subject: value('subject'),
        slot,
      })
  } else {
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 1800 ||
      end > 2200 ||
      start > end
    )
      return fail('Sprawdź zakres lat (1800–2200).')
    if (type === 'cohort') {
      const letter = value('letter').toUpperCase()
      if (!/^[A-Z0-9]{1,5}$/.test(letter) || end <= start || end - start > 8)
        return fail('Podaj oznaczenie, np. D, i okres nauki od 1 do 8 lat.')
      if (classes.some((a) => a.start === start && a.letter === letter))
        return fail('Taki oddział już istnieje w tym roczniku.')
      c = classes.push({ letter, start, end, ids: [], mentor: -1 }) - 1
      if (y < start || y >= end) {
        y = start
        at = begin(y)
        half = 1
      }
    } else {
      if (!value('name') || !value('subject') || start > y || end < y)
        return fail(
          'Wpisz imię, nazwisko, przedmiot i okres obejmujący wybrany rok.',
        )
      staff.push([value('name'), value('subject'), start, end])
    }
  }
  dialog.close()
  render()
  return true
}
function journalChange(el) {
  if (el.hasAttribute('data-date') && el.value && el.validity.valid)
    chooseDate(el.value)
  else if (el.name === 'student') enrollmentForm(+el.value)
  else if (el.name === 'teacher' && el.value)
    el.form.elements.subject.value = staff[+el.value][1]
  else if (el.name === 'group') {
    const cl = classes[+el.value],
      f = el.form.elements
    const old = f.old && periods[+f.old.value]
    const same = old?.group === +el.value
    f.from.value = same
      ? old.from
      : old && begin(cl.start) <= at && at <= finish(cl.end)
        ? at
        : begin(cl.start)
    f.to.value = same ? old.to : finish(cl.end)
    if (f.replace) {
      f.replace.checked = same
      f.replace.parentElement.lastChild.textContent = same
        ? ' Zastąp obecny okres nauki'
        : ' Zakończ poprzedni wpis dzień przed przeniesieniem'
    }
  }
}
