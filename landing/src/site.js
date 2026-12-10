// The Smartest Cat AI landing: painted cats, the office waking up, the scroll-driven conveyor.
(() => {
  const RM = document.documentElement.classList.contains('rm')
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const NAMES = JSON.parse(document.body.dataset.names || '{}') // cat names in the page language, from i18n/strings.json

  // ---------- analytics: Google Analytics only when an ID is set in build.mjs ----------
  const GA = document.querySelector('meta[name=ga]')?.content
  window.dataLayer = window.dataLayer || []
  const gtag = function () { window.dataLayer.push(arguments) }
  if (GA) {
    const s = document.createElement('script')
    s.async = true
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA
    document.head.appendChild(s)
    gtag('js', new Date())
    gtag('config', GA)
  }
  // visitors from a Google ad buy through a Whop tracking link, so Whop counts Google's sales on their own
  const q = new URLSearchParams(location.search)
  const fromGoogle = q.has('gclid') || q.has('gbraid') || q.has('wbraid') || q.get('utm_source') === 'google'
  try { if (fromGoogle) sessionStorage.setItem('fromGoogle', '1') } catch { /* private mode */ }
  let googleVisit = fromGoogle
  try { googleVisit = googleVisit || sessionStorage.getItem('fromGoogle') === '1' } catch { /* private mode */ }
  const buyGoogle = document.querySelector('meta[name=buy-google]')?.content
  document.querySelectorAll('[data-buy]').forEach((a) => {
    if (googleVisit && buyGoogle) a.href = buyGoogle
    a.addEventListener('click', () => gtag('event', 'begin_checkout', { currency: 'USD', value: 98, transport_type: 'beacon' }))
  })
  document.querySelectorAll('[data-trial]').forEach((a) => a.addEventListener('click', () => gtag('event', 'trial_download', { transport_type: 'beacon' })))

  // ---------- painted cats: same layers and pivots as the app (CatRig.tsx) ----------
  const LAYERS = /*CATS*/{} // which painted layers each cat has: filled in from assets/cats/cats.json by build.mjs
  let seed = 0
  function buildCat(seat) {
    const id = seat.dataset.cat
    const has = new Set(LAYERS[id] || [])
    const src = (n) => `/assets/cats/${id}/${n}.webp`
    const img = (n, cls = '') => (has.has(n) ? `<img class="rl ${cls}" src="${src(n)}" alt="" draggable="false" decoding="async">` : '')
    const mask = `-webkit-mask-image:url(${src('eyemask')});mask-image:url(${src('eyemask')})`
    seat.innerHTML = `<div class="rig rig-idle" style="--d:${-((seed++ * 0.73) % 7)}s"><div class="rig-in">
      ${img('back')}${img('glow', 'r-glow')}${img('tail', 'r-tail')}
      <div class="rl r-body">${img('body')}${img('neck')}</div>
      <div class="rl r-head">${img('earL', 'r-earL')}${img('earR', 'r-earR')}${img('head')}${img('socket')}
        <div class="rl r-eyes" style="${mask}">${img('iris', 'r-iris r-look')}</div>${img('lids', 'r-lids')}${img('acc')}</div>
      ${img('desk')}${img('pawL', 'r-pawL')}${img('pawR', 'r-pawR')}${img('steam', 'r-steam')}
    </div></div><span class="plate">${NAMES[id] || ''}</span>`
  }
  // cats outside the first screen are built when they come near, so the first screen loads light
  // (a whole section at a time: a seat inside the conveyor's clipped strip never counts as visible on its own)
  const later = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return
    later.unobserve(e.target)
    $$('.seat', e.target).forEach(buildCat)
  }), { rootMargin: '800px 0px' })
  $$('.hero .seat').forEach((s) => { if (s.offsetParent) buildCat(s) }) // the hero cat sits beside the video on wide screens only
  $$('.conveyor, .trial, .end').forEach((sec) => later.observe(sec))

  // eyes follow the finger or the cursor
  let lookRaf = 0
  const look = (x, y) => {
    cancelAnimationFrame(lookRaf)
    lookRaf = requestAnimationFrame(() => {
      $$('.r-look').forEach((iris) => {
        const r = iris.closest('.rig').getBoundingClientRect()
        if (r.bottom < 0 || r.top > innerHeight) return
        const dx = Math.max(-1, Math.min(1, (x - (r.left + r.width * 0.44)) / (innerWidth * 0.5)))
        const dy = Math.max(-1, Math.min(1, (y - (r.top + r.height * 0.3)) / (innerHeight * 0.5)))
        iris.style.transform = `translate(${(dx * 1.3).toFixed(2)}%, ${(dy * 0.9).toFixed(2)}%)`
      })
    })
  }
  addEventListener('pointermove', (e) => look(e.clientX, e.clientY), { passive: true })
  addEventListener('touchstart', (e) => look(e.touches[0].clientX, e.touches[0].clientY), { passive: true })

  // ---------- buttons ----------
  const toast = $('.toast')
  const say = (t) => {
    toast.textContent = t
    toast.classList.add('show')
    clearTimeout(say.t)
    say.t = setTimeout(() => toast.classList.remove('show'), 3600)
  }
  const onWindows = /Windows NT/.test(navigator.userAgent)
  $$('[data-trial]').forEach((a) => a.addEventListener('click', async (e) => {
    if (onWindows) return // a Windows PC downloads the installer at once
    e.preventDefault() // a phone or a Mac cannot run it: hand over the link instead
    try { await navigator.clipboard.writeText(a.href) } catch { /* old browsers: the toast still says what to do */ }
    say(a.dataset.copied)
  }))

  // Buy: Whop's checkout opens in a window over the page. The script loads on the first click only. If it can't load,
  // the click goes on to the Whop page as before; Ctrl/Cmd-click still opens that page in a new tab.
  const pay = $('[data-pay]')
  const PLAN = document.querySelector('meta[name=whop-plan]')?.content
  let whop = null
  let mounted = false
  const loadWhop = () => (whop ||= new Promise((ok, fail) => {
    if (window.WhopElements) return ok()
    const s = document.createElement('script')
    s.src = 'https://cdn.whop.com/elements/amber/elements.js'
    s.setAttribute('data-whop-elements', '')
    s.onload = () => (window.WhopElements ? ok() : fail(new Error('no WhopElements')))
    s.onerror = () => { whop = null; fail(new Error('script')) }
    document.head.appendChild(s)
    setTimeout(() => fail(new Error('timeout')), 15000)
  }))
  const here = location.origin + location.pathname
  const utm = (k) => q.get('utm_' + k) || undefined
  // purchase-once:start
  // one purchase event per Whop payment id, so a payment reported by both paths below is counted once
  const sendPurchase = (id) => {
    try {
      if (id && localStorage.getItem('purchase:' + id)) return
      if (id) localStorage.setItem('purchase:' + id, '1')
    } catch { /* storage blocked: send anyway */ }
    gtag('event', 'purchase', { currency: 'USD', value: 98, transaction_id: id || undefined })
  }
  // purchase-once:end
  const mountCheckout = () => {
    const lang = document.documentElement.lang
    const W = window.WhopElements({ appearance: { theme: { appearance: 'dark', accentColor: 'orange' } }, locale: ['es', 'pt', 'de', 'fr', 'it', 'ja', 'tr'].includes(lang) ? lang : 'en' })
    const attribution = { utmSource: utm('source'), utmMedium: utm('medium'), utmCampaign: utm('campaign'), utmTerm: utm('term'), utmContent: utm('content') }
    const checkout = W.checkout.create({
      plan: PLAN,
      returnUrl: here + '?checkout=done', // only after a bank or 3-D Secure page; Whop adds payment= and status=
      ...(Object.values(attribution).some(Boolean) ? { attribution } : {}),
      onLoadingChange: ({ loading }) => pay.classList.toggle('loading', loading),
      onComplete: (c) => {
        if (c.result !== 'payment') return
        sendPurchase(c.paymentId)
        $('.pay-done', pay).hidden = false
      },
    })
    checkout.create('checkout').mount('#whop-checkout')
    mounted = true
  }
  const closePay = () => pay.open && pay.close()
  if (pay && PLAN && typeof pay.showModal === 'function') {
    $$('[data-buy]').forEach((a) => a.addEventListener('click', async (e) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if (googleVisit && buyGoogle) return // the Google tracking link counts that sale on Whop's side
      e.preventDefault()
      pay.classList.add('loading')
      pay.showModal()
      window.__lenis?.stop()
      if (mounted) return pay.classList.remove('loading')
      try {
        await loadWhop()
        mountCheckout()
      } catch {
        closePay()
        location.href = a.href
      }
    }))
    $('[data-pay-close]', pay).addEventListener('click', closePay)
    pay.addEventListener('click', (e) => { if (e.target === pay) closePay() }) // a click on the dimmed page around it
    pay.addEventListener('close', () => window.__lenis?.start())
  }
  // back from a bank or 3-D Secure page
  if (q.get('checkout') === 'done' && q.get('status')) {
    const ok = q.get('status') === 'succeeded'
    if (ok) sendPurchase(q.get('payment'))
    setTimeout(() => say(ok ? pay.dataset.ok : pay.dataset.fail), 600)
    history.replaceState(null, '', here)
  }

  // the sample video: muted until asked, then it starts over with the narrator's voice
  const sample = $('[data-sample]')
  const soundBtn = $('[data-sound]')
  soundBtn.addEventListener('click', () => {
    const on = sample.muted
    sample.muted = !on
    if (on) { sample.currentTime = 0; sample.play().catch(() => {}) }
    soundBtn.classList.toggle('on', on)
    $('span', soundBtn).textContent = on ? soundBtn.dataset.off : soundBtn.dataset.on
  })

  // phone: a buy bar at the bottom whenever no buy button is on screen
  const bar = $('[data-buybar]')
  const seen = new Set()
  const watch = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)))
    bar.classList.toggle('show', seen.size === 0)
  })
  $$('.hero .ctas, .cmp-us .btn, [data-endbuy], .trial-copy .btn').forEach((el) => watch.observe(el))

  // money: videos a month at about $0.50 each (the Uruk video cost $0.49)
  const range = $('[data-range]')
  const paint = () => {
    const n = +range.value
    $('[data-n]').textContent = n
    $('[data-cheap]').textContent = '$' + Math.round(n * 0.5)
    range.style.setProperty('--p', ((n - range.min) / (range.max - range.min)) * 100 + '%')
  }
  range.addEventListener('input', paint)
  paint()

  // videos play only while they are on screen
  const vids = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting) { v.preload = 'auto'; v.play().catch(() => {}) } else v.pause()
  }), { threshold: 0.35 })
  $$('[data-lazyvideo]').forEach((v) => vids.observe(v))

  // waveform for Bram
  const wave = $('.wave')
  for (let i = 0; i < 46; i++) wave.appendChild(document.createElement('i'))
  const bars = $$('i', wave)
  let waveOn = false
  const waveTick = (t) => {
    if (waveOn) bars.forEach((b, i) => {
      const v = 0.18 + 0.82 * Math.abs(Math.sin(t / 260 + i * 0.55) * Math.sin(t / 610 + i * 0.21))
      b.style.setProperty('--h', v.toFixed(3))
    })
    requestAnimationFrame(waveTick)
  }

  // ---------- the app: tabs switch the real screenshots (works with and without motion) ----------
  const appTabs = $$('.app-tab')
  const appShots = $$('.app-shot')
  const appDesc = $('.app-desc')
  const appView = $('#app-view')
  const showShot = (i, focus) => {
    appTabs.forEach((t, k) => {
      const on = k === i
      t.setAttribute('aria-selected', on)
      t.tabIndex = on ? 0 : -1
      if (on && focus) t.focus({ preventScroll: true })
      if (on && t.parentElement.scrollWidth > t.parentElement.clientWidth) {
        t.parentElement.scrollTo({ left: t.offsetLeft - t.parentElement.offsetLeft - 16, behavior: RM ? 'auto' : 'smooth' })
      }
    })
    appShots.forEach((s, k) => {
      const on = k === i
      s.classList.toggle('on', on)
      if (on) { s.removeAttribute('aria-hidden'); s.removeAttribute('tabindex') } else { s.setAttribute('aria-hidden', 'true'); s.tabIndex = -1 }
    })
    if (appDesc) appDesc.textContent = $('span', appTabs[i]).textContent
    if (appView) appView.setAttribute('aria-labelledby', appTabs[i].id)
  }
  appTabs.forEach((t, i) => {
    t.addEventListener('click', () => showShot(i))
    t.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (!d) return
      e.preventDefault()
      showShot((i + d + appTabs.length) % appTabs.length, true)
    })
  })

  if (RM || !window.gsap) {
    // calm version: no scrolling strip, so each cat sits beside its own step (seats and stations share one order)
    const calmSeats = $$('.conv-track .seat')
    $$('.station').forEach((st, i) => { if (calmSeats[i]) st.prepend(calmSeats[i]) })
    bars.forEach((b, i) => b.style.setProperty('--h', (0.25 + 0.7 * Math.abs(Math.sin(i * 0.7))).toFixed(2)))
    return
  }
  requestAnimationFrame(waveTick)

  // ---------- motion ----------
  gsap.registerPlugin(ScrollTrigger)
  const lenis = new Lenis({ lerp: 0.11, smoothWheel: true })
  window.__lenis = lenis // the Buy window stops the smooth scroll while it is open
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const t = $(a.getAttribute('href'))
    if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: -70 }) }
  }))

  // first screen: the headline rises word by word, then the screen recording of the app
  const h1 = $('[data-split]')
  h1.innerHTML = h1.textContent.trim().split(/\s+/).map((w) => `<span class="w"><span>${w}</span></span>`).join(' ')
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } })
  intro
    .from('.hero-sky img', { scale: 1.12, opacity: 0, duration: 2.4, ease: 'power2.out' }, 0)
    .from('.h1 .w > span', { yPercent: 105, duration: 1, stagger: 0.06 }, 0.1)
    .from('.lead', { y: 18, opacity: 0, duration: 0.9 }, 0.45)
    .from('.sample', { y: 50, scale: 0.94, opacity: 0, duration: 1.2 }, 0.5)
    .from('.hero .ctas .btn, .hero-act .note', { y: 18, opacity: 0, duration: 0.8, stagger: 0.08 }, 0.65)
    .from('.hero-cat', { y: 60, opacity: 0, duration: 1 }, 1.2)
  // the room drifts as you leave it
  gsap.to('.hero-sky img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })

  // ---------- the conveyor ----------
  const stations = $$('.station')
  const seats = $$('.conv-track .seat')
  const track = $('.conv-track')
  const beltFill = $('.belt i')
  const belt = $('.belt')
  const N = stations.length
  gsap.set(stations, { autoAlpha: 0 })
  let active = -1
  const setActive = (i) => {
    if (i === active) return
    active = i
    seats.forEach((s, k) => {
      s.classList.toggle('on', k === i)
      const rig = $('.rig', s)
      if (rig) rig.className = 'rig ' + (k === i ? 'rig-working' : k < i ? 'rig-done' : 'rig-idle')
    })
    waveOn = stations[i] && !!$('.wave', stations[i])
  }
  const seatStep = () => seats[0].offsetWidth // layout width: inactive seats are scaled down, which a bounding box would include
  const conv = gsap.timeline({
    defaults: { ease: 'power3.out' },
    scrollTrigger: {
      trigger: '.conv-pin', pin: true, start: 'top top', end: () => '+=' + N * innerHeight * 0.85, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: (st) => {
        setActive(Math.min(N - 1, Math.floor(st.progress * N * 0.999)))
        beltFill.style.width = (st.progress * 100).toFixed(2) + '%'
        belt.style.setProperty('--belt', (st.progress * N * 120).toFixed(1) + 'px')
      },
      onLeaveBack: () => setActive(0),
    },
  })
  stations.forEach((st, i) => {
    const at = i
    conv.to(track, { x: () => -seatStep() * i, duration: 0.45, ease: 'power2.inOut' }, at)
    conv.to(st, { autoAlpha: 1, duration: 0.2 }, at + 0.1)
    conv.from($$('h3, :scope > p', st), { y: 22, duration: 0.3, stagger: 0.05 }, at + 0.1)
    const art = st.lastElementChild
    if (art.matches('.paper-sources')) conv.from([art, ...$$('li', art)], { x: -30, opacity: 0, duration: 0.3, stagger: 0.06 }, at + 0.18)
    else if (art.matches('.paper-script')) {
      conv.from(art, { y: 40, opacity: 0, duration: 0.25 }, at + 0.15)
      conv.fromTo($$('.line', art), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.18, stagger: 0.09, ease: 'none' }, at + 0.25)
    } else if (art.matches('.paper-note')) {
      conv.from(art, { scale: 1.25, rotate: -10, opacity: 0, duration: 0.3, ease: 'back.out(1.6)' }, at + 0.15)
      conv.from($('.stamp', art), { scale: 2.4, opacity: 0, duration: 0.2, ease: 'power4.in' }, at + 0.42)
    } else if (art.matches('.paper-fact')) {
      conv.from(art, { y: 40, opacity: 0, duration: 0.25 }, at + 0.15)
      conv.fromTo(art, { '--strike': '0%' }, { '--strike': '100%', duration: 0.2, ease: 'none' }, at + 0.32)
      conv.from([$('p', art), $('.fix', art)], { y: 14, opacity: 0, duration: 0.2, stagger: 0.08 }, at + 0.48)
    } else if (art.matches('.print')) {
      conv.from(art, { y: -90, rotate: i % 2 ? -12 : 10, opacity: 0, duration: 0.35, ease: 'back.out(1.2)' }, at + 0.15)
    } else if (art.matches('.tape')) {
      conv.from(art, { scaleX: 0.6, opacity: 0, duration: 0.3, transformOrigin: '0 50%' }, at + 0.15)
    } else if (art.matches('.thumbs')) {
      const [a, b] = $$('img', art)
      conv.from(a, { x: 60, rotate: 14, opacity: 0, duration: 0.3 }, at + 0.15)
      conv.from(b, { x: 120, rotate: 22, opacity: 0, duration: 0.3 }, at + 0.22)
      conv.from($$('.titles li', art), { y: 12, opacity: 0, duration: 0.2, stagger: 0.06 }, at + 0.36)
    }
    if (i < N - 1) conv.to(st, { autoAlpha: 0, y: -16, duration: 0.15, ease: 'power2.in' }, at + 0.85)
  })
  conv.to({}, { duration: 0.3 }) // hold on the last station before the page moves on

  // ---------- what comes out: the desk spreads as it arrives ----------
  const outTl = gsap.timeline({ scrollTrigger: { trigger: '.out-desk', start: 'top 85%', end: 'center 55%', scrub: 0.8 } })
  outTl.from('.phone', { y: 140, rotate: -8, ease: 'none' }, 0)
    .from('.yt', { x: 120, rotate: 6, opacity: 0, ease: 'none' }, 0)
    .from('.out-thumb', { x: 160, rotate: 16, opacity: 0, ease: 'none' }, 0.1)
    .from('.file', { y: 60, rotate: -14, opacity: 0, ease: 'none', stagger: 0.1 }, 0.2)
  gsap.from('.out-list li', { x: -20, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.out-list', start: 'top 80%' } })
  gsap.from('.memo', { y: 80, rotate: 6, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.memo', start: 'top 95%', end: 'top 55%', scrub: 0.8 } })
  gsap.from('.costs > div', { y: 24, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.costs', start: 'top 80%' } })
  gsap.from('.steps li', { y: 30, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.steps', start: 'top 78%' } })

  // ---------- the close: the office goes to sleep, one lamp at a time ----------
  const endSeats = $$('.end .seat')
  ScrollTrigger.create({
    trigger: '.end', start: 'top 70%', end: 'bottom bottom',
    onUpdate: (st) => endSeats.forEach((s, i) => {
      const rig = $('.rig', s)
      if (rig) rig.classList.toggle('rig-sleep', st.progress > 0.15 + i * 0.18)
    }),
  })
  gsap.from('.end-h', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.end-h', start: 'top 85%' } })

  addEventListener('load', () => ScrollTrigger.refresh())
})()
