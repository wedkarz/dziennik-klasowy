const main = document.querySelector('main')
const ids = directions.map((_, i) => i + 1)
const num = (i) => String(i).padStart(2, '0')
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
  `<button class="star" data-id="${i}" aria-label="Shortlist ${directions[i - 1][0]}" aria-pressed="${saved.includes(i)}">${saved.includes(i) ? '★' : '☆'}</button>`
const compare = (i) =>
  [i, ...saved, ...ids]
    .filter((v, j, a) => v && a.indexOf(v) === j)
    .slice(0, 2)
    .join('/')
const selector = (i, side) =>
  `<select aria-label="Direction ${side}" data-side="${side}">${ids.map((j) => `<option value="${j}" ${j === i ? 'selected' : ''}>${title(j)}</option>`).join('')}</select>`
const direct = (i) =>
  `<a aria-label="Open ${title(i)} in new tab" href="view.html?d=${i}" target="_blank" rel="noopener">↗</a>`
const frame = (i) =>
  `<div class="frame"><iframe title="${title(i)}" src="view.html?d=${i}"></iframe></div>`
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
  const back = `<a href="${origin}">← Gallery</a>`
  if (pair || ids.includes(i)) {
    main.className = 'viewer' + (pair ? ' pair' : '') + (phone ? ' phone' : '')
    main.innerHTML = `<header>${back}${pair ? '' : selector(i, 0) + star(i)}<button id="device" aria-pressed="${phone}">${phone ? 'Desktop' : 'Mobile'}</button>${pair ? '' : `<a href="#compare/${compare(i)}">Compare</a>${direct(i)}`}</header>
 <section>${pair ? [+a, +b].map((j, k) => `<article><nav>${selector(j, k)}${star(j)}<a href="#${j}">Expand</a>${direct(j)}</nav>${frame(j)}</article>`).join('') : frame(i)}</section>`
    document.querySelector('#device').onclick = () => {
      phone = !phone
      main.classList.toggle('phone', phone)
      const btn = document.querySelector('#device')
      btn.textContent = phone ? 'Desktop' : 'Mobile'
      btn.setAttribute('aria-pressed', phone)
      resize()
    }
    resize()
  } else {
    origin = listed ? '#saved' : '#all'
    main.className = 'grid'
    main.innerHTML = `<header><strong>Dziennik Klasowy</strong><a href="${listed ? '#all' : '#saved'}">${listed ? 'All 10' : '★ Shortlist ' + saved.length}</a><a class="dark" href="#compare/${compare()}">Compare</a></header>
 <h1>${listed ? 'Shortlist' : 'One class, ten directions.'}</h1>
 <p>${listed ? 'Compare opens the first two picks. Change either design using its menu.' : 'Open a design to explore it on desktop or mobile. Star your picks to compare them side by side.'}</p>
 <section>${
   (listed ? saved : ids)
     .map(
       (j) => `<article>
 <a href="#${j}"><img width="1440" height="980" src="shots/${j}.jpg" alt="${directions[j - 1][1]}"><h2><small>${num(j)}</small> ${directions[j - 1][0]} ↗</h2><p>${directions[j - 1][2]}</p></a>${star(j)}</article>`,
     )
     .join('') ||
   (listed ? '<a href="#all">No picks yet. Browse all designs →</a>' : '')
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
