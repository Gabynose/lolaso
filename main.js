// Invitation of the bot. While it is empty, every "Agregar a Discord" reads "Próximamente" and goes nowhere.
// To open the bot to everybody, put here the invitation link that Discord gives.
const INVITE_URL = ''

const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
const byId = id => document.getElementById(id)

if (INVITE_URL) {
  for (const link of $$('[data-invite]')) {
    link.href = INVITE_URL
    link.removeAttribute('role')
    link.removeAttribute('aria-disabled')
    link.querySelector('small').remove()
  }
}

// ---------- Animated pictures and videos of the models: they move only while they are in view ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const inView = new Set()
let isPaused = false
let hasAvif = true

const still = name => `img/${name}.webp`
const nameOf = img => img.dataset.name ?? /img\/(.+)\.webp$/.exec(img.getAttribute('src'))[1]

function refresh(img) {
  if (img.matches('video')) {
    // A browser may refuse to play, to save battery: the still picture stays.
    if (inView.has(img) && !isPaused && !calm.matches) img.play().catch(() => {})
    else img.pause()
    return
  }
  const name = img.dataset.name
  const moves = 'anim' in img.dataset && hasAvif && !isPaused && !calm.matches && inView.has(img)
  const wanted = moves ? `img/${name}.avif` : still(name)
  if (img.getAttribute('src') === wanted) return
  if (!moves) { img.src = wanted; return }
  // The still one stays until the animation is ready.
  const film = new Image()
  film.onload = () => { if (img.dataset.name === name && inView.has(img) && !isPaused) img.src = wanted }
  film.onerror = () => { hasAvif = false }
  film.src = wanted
}

const watcher = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) inView.add(target)
    else inView.delete(target)
    refresh(target)
  }
}, { rootMargin: '80px' })

/** Puts another picture of the bot in an image. */
function show(img, name) {
  const [width, height, isAnimated] = PICTURES[name]
  Object.assign(img, { width, height })
  img.dataset.name = name
  img.toggleAttribute('data-anim', Boolean(isAnimated))
  img.src = still(name)
  refresh(img)
}

for (const img of $$('.shot img')) {
  img.dataset.name = nameOf(img)
  watcher.observe(img)
}
$$('video.model').forEach(film => watcher.observe(film))
const refreshAll = () => $$('.shot img, video.model').forEach(refresh)
calm.addEventListener('change', refreshAll)

const press = (buttons, chosen) => buttons.forEach(b => b.setAttribute('aria-pressed', b === chosen))

// ---------- Buttons of the messages ----------
document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  const { pic, go, set } = button.dataset
  // "Resultado", "Vista simple"...: the message keeps its text and changes its last picture.
  if (pic) {
    const message = button.closest('.msg')
    show(message.querySelector('.slot img'), pic)
    press($$('[data-pic]', message), button)
    $$('[data-press]').filter(b => b.dataset.press.split('.')[0] === pic.split('.')[0]).forEach(b => b.setAttribute('aria-pressed', b.dataset.press === pic))
  }
  // The same buttons, from the explanation at the side.
  if (button.dataset.press) document.querySelector(`[data-pic="${button.dataset.press}"]`).click()
  // The live panel, the ranking and the formats of the profile: a whole message in the place of another.
  if (go) {
    const target = byId(go)
    const hadFocus = target.parentElement.contains(button)
    for (const view of target.parentElement.children) view.hidden = view !== target
    if (hadFocus) (target.querySelector(`[data-go="${go}"]`) ?? target.querySelector('.btns button, .sect button'))?.focus({ preventScroll: true })
    else press($$('[data-go]', button.parentElement), button)
  }
  // The emblem and the medal follow the choice.
  if (set) {
    const film = document.querySelector(`.${button.dataset.for}`)
    // The emblems are the official pictures: only the medals of the bot turn.
    if (film.matches('img')) film.src = `img/league-${set}.webp`
    else {
      film.poster = `3d/${set}.webp`
      film.src = `3d/${set}.mp4`
      refresh(film)
    }
    if (!calm.matches) film.animate({ opacity: [0, 1] }, 300)
    if (button.hasAttribute('aria-pressed')) press($$('[data-set]', button.closest('ul')), button)
    // A new level starts with its first example.
    else $$(`#${button.getAttribute('aria-controls')} [data-set]`).forEach((b, i) => b.setAttribute('aria-pressed', i === 0))
  }
  // The bot answers in the same message, without the picture and the button.
  if ('cancel' in button.dataset) {
    const message = button.closest('.msg')
    message.querySelector('.embed').outerHTML = '<p class="txt" tabindex="-1">Frené la verificación. Podés empezar de nuevo con <code>/link</code>.</p>'
    button.parentElement.remove()
    message.querySelector('.txt').focus({ preventScroll: true })
  }
  if (button.matches('.shot')) zoom(button.firstElementChild)
})

// ---------- Tabs: click, arrows, Home and End ----------
for (const box of $$('[data-tabs]')) {
  const tabs = $$('[role=tab]', box)
  const open = (index, focus) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', i === index)
      tab.tabIndex = i === index ? 0 : -1
      byId(tab.getAttribute('aria-controls')).hidden = i !== index
    })
    if (focus) tabs[index].focus()
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => open(i))
    tab.addEventListener('keydown', event => {
      const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[event.key]
      if (next === undefined) return
      event.preventDefault()
      tabs[(next + tabs.length) % tabs.length].click()
      tabs[(next + tabs.length) % tabs.length].focus()
    })
  })
}

// ---------- /logros: the menu, the filters and the pages, as in Discord ----------
for (const box of $$('[data-logros]')) {
  const [img, menu, pages] = [box.querySelector('.slot img'), box.querySelector('select'), box.querySelector('.pages')]
  const filters = $$('[data-filter]', box)
  let view = { filter: 'home', category: 'every', page: 1 }
  const nameFor = ({ filter, category, page }) => `logros-${filter}-${category}-${page}`
  const count = v => { let n = 1; while (PICTURES[nameFor({ ...v, page: n + 1 })]) n++; return n }
  const move = change => {
    view = { ...view, page: 1, ...change }
    const total = count(view)
    show(img, nameFor(view))
    img.alt = `Logros: ${menu.selectedOptions[0].text}, página ${view.page} de ${total}`
    filters.forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === view.filter))
    pages.hidden = total < 2
    pages.children[1].textContent = `${view.page} / ${total}`
    pages.children[0].disabled = view.page < 2
    pages.children[2].disabled = view.page >= total
  }
  menu.addEventListener('change', () => move(menu.value === 'home' ? { filter: 'home', category: 'every' } : { filter: 'all', category: menu.value }))
  filters.forEach(b => b.addEventListener('click', () => move({ filter: b.dataset.filter })))
  $$('[data-step]', pages).forEach(b => b.addEventListener('click', () => move({ page: view.page + Number(b.dataset.step) })))
  // Sharing publishes the picture in view for everybody, in a message of its own.
  box.querySelector('[data-share]').addEventListener('click', () => {
    const post = box.closest('.post')
    const shared = post.cloneNode(true)
    shared.classList.remove('private')
    shared.querySelector('.used')?.remove()
    shared.querySelector('.only')?.remove()
    const content = shared.querySelector('[data-logros]')
    content.replaceChildren(content.querySelector('.slot'))
    content.insertAdjacentHTML('beforebegin', '<p class="txt"><span class="at">@Vos</span> compartió sus logros</p>')
    post.parentElement.querySelector('.shared')?.remove()
    shared.classList.add('shared')
    post.after(shared)
    shared.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' })
  })
}

// ---------- A picture at its real size ----------
const dialog = document.querySelector('.zoom')
function zoom(img) {
  const large = dialog.querySelector('img')
  large.src = img.src
  large.alt = img.alt
  large.width = img.width
  large.style.aspectRatio = `${img.getAttribute('width')} / ${img.getAttribute('height')}`
  dialog.showModal()
}
dialog.addEventListener('click', event => { if (!event.target.closest('img, button')) dialog.close() })

// ---------- The presentation video: it has sound, so it plays only when somebody asks ----------
const film = document.querySelector('.film video')
const cover = document.querySelector('.film button')
film.controls = cover.hidden = false
film.addEventListener('play', () => { film.controls = cover.hidden = true })
for (const link of $$('[data-watch]')) link.addEventListener('click', () => {
  film.controls = true
  film.play().catch(() => {})
  film.focus({ preventScroll: true })
})

// ---------- Pause and menu ----------
const pause = document.querySelector('.pause')
pause.hidden = calm.matches
pause.addEventListener('click', () => {
  isPaused = !isPaused
  pause.setAttribute('aria-pressed', isPaused)
  pause.querySelector('span').textContent = isPaused ? 'Seguir con las animaciones' : 'Pausar animaciones'
  refreshAll()
})

const menu = document.querySelector('.menu')
menu.addEventListener('click', event => { if (event.target.closest('a')) menu.open = false })
menu.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return
  menu.open = false
  menu.querySelector('summary').focus()
})
