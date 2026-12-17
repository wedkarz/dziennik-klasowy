// Preview identity is separate from school records. Only sample profiles have a chat login.
const liveParams = new URLSearchParams(location.search)
const actor = /^([0-9]|1[01])$/.test(liveParams.get('as'))
  ? Number(liveParams.get('as'))
  : 0
const pop = liveParams.get('pop')
let selected = 's',
  socket,
  connected = false,
  online = [],
  alertTimer
const windows = [],
  minimized = new Set(),
  drafts = new Map(),
  unread = new Map(),
  logs = new Map()
const channels = new Map()
let threadType = 'Wszystkie'
const inboxTitle = document.title
function chatKey(k) {
  if (k.startsWith('c') && +k.slice(1) >= 3) {
    const cl = classes[+k.slice(1)]
    return 'z' + cl.start + '-' + cl.letter + '-' + (cl.school ?? 0)
  }
  if (k.startsWith('g') && +k.slice(1) >= 4)
    return groups[+k.slice(1)]?.[6] || k
  return k
}
function refreshChannels() {
  channels.clear()
  channels.set('s', { name: 'Cała szkoła', type: 'Szkoła', image: 'school' })
  classes.forEach((cl, i) =>
    channels.set(chatKey('c' + i), {
      name: 'Klasa ' + (available(y).includes(i) ? label(i) : cl.letter),
      type: 'Klasy',
      image: 'class',
      meta: className(i),
    }),
  )
  groups.forEach(([name, image, from, to, ids], i) =>
    channels.set(chatKey('g' + i), {
      name,
      image,
      type: 'Grupy',
      meta: from + '–' + (to + 1),
      group: i,
    }),
  )
  people.slice(0, 12).forEach(({ name, key }, i) => {
    if (i !== actor)
      channels.set('u' + i, { name, image: key, type: 'Prywatne', user: i })
  })
  if (!channels.has(selected)) selected = 's'
  socket?.emit('watch', [...channels.keys()])
}
function senderRoom(m) {
  if (!m.id.startsWith('dm-')) return m.id
  return (
    'u' +
    m.id
      .split('-')
      .slice(1)
      .map(Number)
      .find((n) => n !== actor)
  )
}
function logFor(k) {
  if (!logs.has(k)) logs.set(k, [])
  return logs.get(k)
}
function visibleChat(k) {
  return (
    !document.hidden &&
    !dialog.open &&
    [...document.querySelectorAll('.conversation')].some(
      (el) => el.dataset.key === k && el.offsetWidth > 0,
    )
  )
}
function showBadges() {
  const total = [...unread.values()].reduce((a, b) => a + b, 0)
  document.title = (total ? '(' + total + ') ' : '') + inboxTitle
  document.querySelectorAll('[data-count]').forEach((el) => {
    const n = el.dataset.count === '*' ? total : unread.get(el.dataset.count)
    el.textContent = n || ''
  })
}
function receive(m, live) {
  const key = senderRoom(m),
    channel = channels.get(key)
  if (!channel || (pop && key !== pop)) return
  const log = logFor(key)
  if (log.some((item) => item.seq === m.seq && item.time === m.time)) return
  log.push(m)
  if (log.length > 200) log.shift()
  if (live && m.user !== actor && !visibleChat(key)) {
    unread.set(key, (unread.get(key) || 0) + 1)
    const toast = document.querySelector('#chat-alert')
    toast.innerHTML = b(
      'room:' + key,
      icon('bell') +
        '<span>' +
        channel.name +
        '<small>' +
        people[m.user].name +
        ' · Nowa wiadomość</small></span>',
    )
    clearTimeout(alertTimer)
    alertTimer = setTimeout(() => toast.replaceChildren(), 6500)
    if (document.hidden && window.Notification?.permission === 'granted') {
      try {
        const alert = new Notification(channel.name, {
          body: people[m.user].name + ' · Nowa wiadomość',
          tag: key,
        })
        alert.onclick = () => {
          window.focus()
          openChat(key)
        }
      } catch {}
    }
  }
  if (live) {
    paintLog(key)
    showBadges()
  }
}
function paintLog(k) {
  for (const el of document.querySelectorAll('.mail-log')) {
    if (el.dataset.log !== k) continue
    const channel = channels.get(k),
      group = groups[channel.group]
    const msgs = logFor(k)
    el.innerHTML =
      (group
        ? '<div class="pinned">' + icon('push-pin') + group[5] + '</div>'
        : '') +
      msgs
        .map(
          (m) =>
            `<div class="bubble ${actor === m.user ? 'mine' : ''}">${person(m.user)}<div><small>${people[m.user].name} · ${new Date(m.time).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</small><p>${safe(m.text)}</p></div></div>`,
        )
        .join('') +
      (!msgs.length
        ? '<p class="start-chat">Napisz pierwszą wiadomość.</p>'
        : '')
    el.scrollTop = el.scrollHeight
  }
}
function status() {
  document.querySelectorAll('.network').forEach((el) => {
    el.textContent = connected ? 'Połączono' : 'Brak połączenia'
    el.classList.toggle('up', connected)
  })
  document
    .querySelectorAll('[data-presence]')
    .forEach(
      (el) =>
        (el.textContent = online.includes(+el.dataset.presence)
          ? 'Dostępny'
          : 'Poza siecią'),
    )
  document
    .querySelectorAll('[data-send]')
    .forEach((el) => (el.disabled = !connected))
}
function connectLive() {
  document.body.insertAdjacentHTML(
    'beforeend',
    '<aside id="dock"></aside><div id="chat-alert" role="status"></div>',
  )
  document.addEventListener('visibilitychange', readVisible)
  dialog.addEventListener('close', readVisible)
  document.addEventListener('input', (e) => {
    if (e.target.matches('[data-draft]'))
      drafts.set(e.target.dataset.draft, e.target.value)
    if (e.target.id === 'filter-threads') {
      const q = e.target.value.toLocaleLowerCase('pl')
      document
        .querySelectorAll('.threads button')
        .forEach(
          (el) =>
            (el.hidden = !el.textContent.toLocaleLowerCase('pl').includes(q)),
        )
    }
  })
  if (location.protocol === 'file:') return
  const script = document.createElement('script')
  script.src = '/socket.io/socket.io.js'
  script.onload = () => {
    socket = io({ transports: ['websocket'], auth: { user: actor } })
    socket.on('book-change', bookChanged)
    socket.on('connect', () => {
      connected = true
      refreshChannels()
      status()
    })
    socket.on('disconnect', () => {
      connected = false
      status()
    })
    socket.on('online', (ids) => {
      online = ids
      status()
    })
    socket.on('history', (msgs) => {
      for (const m of msgs) receive(m, false)
      if (msgs.length) paintLog(senderRoom(msgs[0]))
    })
    socket.on('message', (m) => receive(m, true))
    socket.on('catalog', (items) => {
      let changed = false
      for (const item of items) {
        if (groups.some((g) => g[6] === item.id)) continue
        groups.push([
          safe(item.name),
          'book',
          item.year,
          item.year,
          item.ids,
          'Witajcie w grupie!',
          item.id,
        ])
        changed = true
      }
      if (changed) {
        refreshChannels()
        if (pop && channels.has(pop)) selected = pop
        if (['groups', 'chat'].includes(historyPage())) render()
      }
    })
  }
  document.head.append(script)
}
function readVisible() {
  for (const key of unread.keys()) if (visibleChat(key)) unread.delete(key)
  showBadges()
}
function badge(key) {
  return `<span class="counter" data-count="${key}"></span>`
}
function conversation(key, small = false) {
  const channel = channels.get(key)
  const collapsed = small && minimized.has(key)
  const info =
    channel.user != null
      ? `<small data-presence="${channel.user}"></small>`
      : '<small>' + channel.type + ' · ' + (channel.meta || school) + '</small>'
  const controls = small
    ? b(
        'min:' + key,
        icon(collapsed ? 'plus' : 'arrow-down'),
        '',
        'Zwiń lub rozwiń',
      ) + b('dismiss:' + key, icon('x'), '', 'Zamknij okno')
    : pop
      ? ''
      : b('dock:' + key, icon('squares-four'), '', 'Przypnij okienko') +
        b('popup:' + key, icon('arrow-square-out'), '', 'Otwórz osobne okno')
  return `<section class="${collapsed ? 'collapsed' : 'conversation'}" data-key="${key}"><div class="room-heading">
 ${pic(channel.image)}<div><strong>${channel.name}</strong>${info}</div>${badge(key)}${controls}</div>
 ${
   collapsed
     ? ''
     : `<div class="mail-log" role="log" data-log="${key}"></div>
 <form data-live="${key}"><input data-draft="${key}" aria-label="Wiadomość" placeholder="Napisz wiadomość…" maxlength="1500" autocomplete="off" required><button data-send class="primary" aria-label="Wyślij">${icon('paper-plane-tilt')}</button></form><output role="alert"></output>`
 }</section>`
}
function paintWindows() {
  const dock = document.querySelector('#dock')
  dock.innerHTML = windows.map((k) => conversation(k, true)).join('')
  document
    .querySelectorAll('.mail-log')
    .forEach((el) => paintLog(el.dataset.log))
  document
    .querySelectorAll('[data-draft]')
    .forEach((el) => (el.value = drafts.get(el.dataset.draft) || ''))
  readVisible()
  status()
}
function openChat(k) {
  const key = chatKey(k)
  if (!channels.has(key)) {
    show(
      '<h2>Brak konta czatu</h2><p>W tym podglądzie wiadomości prywatne działają między 12 kontami demonstracyjnymi.</p>',
    )
    return
  }
  selected = key
  if (
    threadType !== 'Wszystkie' &&
    (threadType === 'Prywatne') !== key.startsWith('u')
  )
    threadType = 'Wszystkie'
  document.querySelector('#chat-alert').replaceChildren()
  goTo('chat')
  requestAnimationFrame(() =>
    document
      .querySelector('.threads .chosen')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
  )
}
function chatPage() {
  const groupsByType = ['Szkoła', 'Klasy', 'Grupy', 'Prywatne']
    .filter(
      (type) =>
        threadType === 'Wszystkie' ||
        (threadType === 'Prywatne') === (type === 'Prywatne'),
    )
    .map(
      (type) =>
        `<h3>${type}</h3>${[...channels]
          .filter(([key, a]) => a.type === type)
          .map(([key, a]) =>
            b(
              'room:' + key,
              pic(a.image) +
                '<span>' +
                a.name +
                (a.meta
                  ? '<small>' + a.meta + '</small>'
                  : a.user != null
                    ? '<small data-presence="' + a.user + '"></small>'
                    : '') +
                '</span>' +
                badge(key),
              key === selected ? 'chosen' : '',
            ),
          )
          .join('')}`,
    )
    .join('')
  if (pop && !channels.has(pop))
    return '<section class="book-page">Oczekiwanie na rozmowę…</section>'
  if (pop)
    return `<section class="book-page detached"><span class="network"></span>${conversation(selected)}</section>`
  return `<section class="book-page mail">
 ${row('<h1>Rozmowy</h1>', '<span class="network"></span>' + b('notify', icon('bell') + 'Powiadomienia', 'link'))}
 <div class="demo">${location.protocol === 'file:' ? '<a href="http://127.0.0.1:3190/school.html?d=21#chat">Otwórz czat na lokalnym serwerze ↗</a> · ' : ''}Konto demo · ${people[actor].name} <a target="_blank" rel="noopener" href="school.html?d=21&as=${actor === 0 ? 1 : 0}#chat">Otwórz jako ${actor === 0 ? 'Paweł' : 'Anna'} ↗</a><small>Rozmowy wspólne są otwarte dla wszystkich kont demo.</small></div>
 <div class="mail-tabs">${['Wszystkie', 'Prywatne', 'Wspólne'].map((type) => b('threadType:' + type, type, threadType === type ? 'chosen' : '')).join('')}</div><div class="mail-grid"><aside class="threads"><input id="filter-threads" type="search" placeholder="Znajdź rozmowę" aria-label="Znajdź rozmowę">${groupsByType}</aside>
 ${conversation(selected)}</div></section>`
}
function groupsPage() {
  return `<section class="book-page societies">
 ${row('<h1>Grupy</h1>', picker())}
 ${row('<p>Koła i zespoły działające w roku ' + term(y) + '</p>', b('newGroup', icon('plus') + 'Dodaj grupę', 'primary'))}
 <div class="societies-grid">${
   active()
     .map((i) => {
       const [name, image, start, end, ids, caption] = groups[i]
       return `<article>${pic(image, name)}<div><small>${start}–${end + 1} &nbsp; / &nbsp; ${count(ids.length)}</small><h2>${name}</h2><p>${caption}</p></div>
 ${row(b('members:' + i, faces(ids.slice(0, 4)) + 'Skład', ''), b('room:g' + i, icon('chat-circle') + 'Rozmowa' + badge(chatKey('g' + i)), 'link'))}</article>`
     })
     .join('') || '<p>Brak grup w tym roku. Dodaj pierwszą.</p>'
 }</div></section>`
}
function liveAction(a, k) {
  if (a === 'threadType') {
    threadType = k
    if (k === 'Prywatne' && !selected.startsWith('u'))
      selected = actor === 0 ? 'u1' : 'u0'
    if (k === 'Wspólne' && selected.startsWith('u')) selected = 's'
    render()
  } else if (a === 'room' && !k.startsWith('p')) openChat(k)
  else if (a === 'popup') {
    const win = window.open(
      'school.html?d=21&as=' +
        actor +
        '&pop=' +
        encodeURIComponent(k) +
        '#chat',
      'dk-' + actor + '-' + k,
      'popup,width=450,height=620',
    )
    if (!win) return liveAction('dock', k)
    win.focus()
  } else if (a === 'notify') {
    const explain = () =>
      show(
        '<h2>Powiadomienia</h2><p>Liczniki i alerty w dzienniku działają automatycznie. ' +
          (window.Notification?.permission === 'granted'
            ? 'Gdy karta jest w tle, przeglądarka może również pokazywać powiadomienia systemowe.'
            : 'Powiadomienia systemowe są wyłączone. Sprawdź ustawienia przeglądarki.') +
          '</p>',
      )
    if (window.Notification?.permission === 'default')
      Notification.requestPermission().then(explain).catch(explain)
    else explain()
  } else if (['dock', 'min', 'dismiss'].includes(a)) {
    if (a === 'dock') {
      if (!windows.includes(k)) windows.push(k)
      minimized.delete(k)
    } else if (a === 'dismiss') windows.splice(windows.indexOf(k), 1)
    else if (minimized.has(k)) minimized.delete(k)
    else minimized.add(k)
    paintWindows()
    document.querySelector('#dock').scrollLeft = 99999
  } else return false
  return true
}
function sendLive(form) {
  const input = form.querySelector('input'),
    key = form.dataset.live
  const text = input.value.trim()
  if (!connected || !text || form.dataset.sending) return
  form.dataset.sending = 'yes'
  socket.timeout(5000).emit('post', { key, text }, (error, ok) => {
    delete form.dataset.sending
    if (error || !ok) {
      form.nextElementSibling.textContent =
        'Nie potwierdzono wysłania. Sprawdź połączenie.'
      return
    }
    form.nextElementSibling.textContent = ''
    if (drafts.get(key)?.trim() === text) {
      drafts.delete(key)
      document.querySelectorAll('[data-draft]').forEach((el) => {
        if (el.dataset.draft === key) el.value = ''
      })
    }
    input.focus()
  })
}
