const main = document.querySelector('main')
const ids = directions.map((_, i) => i + 1)
const recent = ids.slice(10, 20)
const picks = [1, 4, 5]
const archive = ids.slice(0, 10).filter((j) => !picks.includes(j))
const order = [21, ...recent, ...picks, ...archive]
const page = (i) => (i > 10 ? 'school' : 'view') + '.html?d=' + i
const num = (i) => (i === 21 ? '11B' : String(i).padStart(2, '0'))
const title = (i) => num(i) + ' / ' + directions[i - 1][0]
const key = 'dk-shortlist'
let saved = []
try {
  saved = JSON.parse(localStorage.getItem(key) || '[]').filter((i) =>
    ids.includes(i),
  )
} catch {}
let phone = false
const star = (i) =>
  `<button class="star" data-id="${i}" aria-label="Wybierz ${directions[i - 1][0]}" aria-pressed="${saved.includes(i)}">${saved.includes(i) ? '★' : '☆'}</button>`
const compare = (i) =>
  [i, ...saved, 11, 21, ...order]
    .filter((v, j, a) => v && a.indexOf(v) === j)
    .slice(0, 2)
    .join('/')
const selector = (i, side) =>
  `<select aria-label="Projekt ${side}" data-side="${side}">${order.map((j) => `<option value="${j}" ${j === i ? 'selected' : ''}>${title(j)}</option>`).join('')}</select>`
const direct = (i) =>
  `<a aria-label="Otwórz ${title(i)} w nowej karcie" href="${page(i)}" target="_blank" rel="noopener">↗</a>`
const frame = (i) =>
  `<div class="frame"><iframe title="${title(i)}" src="${page(i)}"></iframe></div>`
const observer = new ResizeObserver((entries) => {
  for (const {
    target,
    contentRect: { width, height },
  } of entries) {
    const scale = width / 1440
    target.firstChild.style.cssText = `width:1440px;height:${height / scale}px;transform:scale(${scale})`
  }
})
let origin = '#all'
function render() {
  observer.disconnect()
  const [route, a, b] = location.hash.slice(1).split('/')
  const i = Number(route)
  const pair = route === 'compare' && ids.includes(+a) && ids.includes(+b)
  const listed = route === 'saved'
  const back = `<a href="${origin}">← Galeria</a>`
  if (pair || ids.includes(i)) {
    main.className = 'viewer' + (pair ? ' pair' : '') + (phone ? ' phone' : '')
    main.innerHTML = `<header>${back}${pair ? '' : selector(i, 0) + star(i)}<button id="device" aria-pressed="${phone}">${phone ? 'Komputer' : 'Telefon'}</button>${pair ? '' : `<a href="#compare/${compare(i)}">Porównaj</a>${direct(i)}`}</header>
 <section>${pair ? [+a, +b].map((j, k) => `<article><nav>${selector(j, k)}${star(j)}<a href="#${j}">Otwórz</a>${direct(j)}</nav>${frame(j)}</article>`).join('') : frame(i)}</section>`
    document.querySelector('#device').onclick = () => {
      phone = !phone
      main.classList.toggle('phone', phone)
      const btn = document.querySelector('#device')
      btn.textContent = phone ? 'Komputer' : 'Telefon'
      btn.setAttribute('aria-pressed', phone)
      resize()
    }
    resize()
  } else {
    origin = listed
      ? '#saved'
      : route === 'old'
        ? '#old'
        : route === 'picks'
          ? '#picks'
          : '#all'
    const collection = listed
      ? saved
      : route === 'old'
        ? archive
        : route === 'picks'
          ? picks
          : recent
    const heading = listed
      ? 'Wybrane'
      : route === 'old'
        ? 'Archiwum'
        : route === 'picks'
          ? 'Z pierwszej rundy'
          : 'Życie szkoły'
    main.className = 'grid'
    main.innerHTML = `<header><strong>Dziennik Klasowy</strong><a href="#saved">★ Wybrane (${saved.length})</a><a class="dark" href="#compare/${compare()}">Porównaj</a></header>
 <nav class="rounds">${[
   ['#21', '11B · Dziennik'],
   ['#compare/11/21', '11 i 11B'],
   ['#all', '11–20'],
   ['#picks', '01, 04 i 05'],
   ['#old', 'Archiwum'],
 ]
   .map(
     ([href, name]) =>
       '<a href="' +
       href +
       '" class="' +
       (origin === href ? 'dark' : '') +
       '">' +
       name +
       '</a>',
   )
   .join('')}</nav>
 <h1>${heading}</h1>
 <p>${listed ? 'Porównaj dwa projekty. W każdym panelu możesz zmienić wybór.' : 'Otwórz projekt i wypróbuj go na komputerze lub telefonie. Zaznacz gwiazdką dwa projekty do porównania.'}</p>
 <section>${
   collection
     .map(
       (j) => `<article>
 <a href="#${j}"><img width="1440" height="980" src="shots/${j}.jpg" alt="${directions[j - 1][1]}"><h2><small>${num(j)}</small> ${directions[j - 1][0]} ↗</h2><p>${{ 1: 'Codzienna tablica klasy', 4: 'Rocznik z portretami', 5: 'Pamiątkowe odbitki i ręczne podpisy' }[j] || directions[j - 1][2]}</p></a>${star(j)}</article>`,
     )
     .join('') ||
   (listed ? '<a href="#all">Wybierz projekty do porównania →</a>' : '')
 }</section>`
  }
}
function resize() {
  observer.disconnect()
  document.querySelectorAll('.pair .frame').forEach((el) => {
    if (phone) el.firstChild.removeAttribute('style')
    else observer.observe(el)
  })
}
main.onclick = (e) => {
  const btn = e.target.closest('.star')
  if (!btn) return
  const i = +btn.dataset.id
  saved = saved.includes(i) ? saved.filter((j) => j !== i) : [...saved, i]
  try {
    localStorage.setItem(key, JSON.stringify(saved))
  } catch {}
  if (main.classList.contains('grid')) render()
  else {
    btn.outerHTML = star(i)
    const link = document.querySelector('a[href^="#compare"]')
    if (link) link.href = '#compare/' + compare(i)
  }
}
main.onchange = (e) => {
  const menus = [...document.querySelectorAll('select')]
  location.hash =
    menus.length === 1
      ? e.target.value
      : 'compare/' + menus.map((m) => m.value).join('/')
}
window.onhashchange = render
render()
