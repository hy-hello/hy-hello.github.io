import { Suspense, lazy, memo, useCallback, useEffect, useRef, useState } from 'react'
import profile from '../content/profile.json'
import labels from '../content/labels.json'
import interests from '../content/interests.json'
import contact from '../content/contact.json'
import { timeline, works } from './content.js'
import { introAt, measure, pageAt, scroll } from './scroll.js'
import { Optional } from './Optional.jsx'
import PHOTO_URL from '../assets/intro/photo.webp'

// All text on the page lives in content/ at the top of the repo. Text that differs by
// language is written as { "en": "...", "ko": "..." }; anything else (dates, links, tool
// names) is a plain value. Experience and work keep one file per item (see content.js).
const LANGS = ['en', 'ko']
// narrow screens: the works card pane covers this share of the screen (character above it),
// and grows up to PANE_MAX when the contact card needs more room. Both are shares of the
// window with the browser's address bar fully open, the smallest it gets.
const PANE_SHARE = 0.7
const PANE_MAX = 0.78
// a job is being read when its heading is this far down the pane
const READ_AT = 0.28
// going down, the scene moves in front of the cards as soon as their pane has reached its place;
// going up, it moves back this many pixels earlier. Both are inside the empty top of the first
// card, so the change itself cannot be seen
const OVERLAP = 42

// the window height with the browser's address bar open (svh). Unlike innerHeight it stays the
// same while the bar comes and goes. Browsers that do not know svh keep the first value.
function shortestWindow() {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:100vh;height:100svh'
  document.body.appendChild(probe)
  const height = probe.offsetHeight || window.innerHeight
  probe.remove()
  return height
}
const STORAGE_KEY = 'lang'

function initialLang() {
  // ?lang=ko in the address lets a link open the page in Korean
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  if (LANGS.includes(fromUrl)) return fromUrl
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (LANGS.includes(saved)) return saved
  } catch {
    // storage can be unavailable (private mode); fall back to English
  }
  return 'en'
}

// The 3D scene sits behind the page and loads separately, so every word is readable
// before it arrives, and stays readable if WebGL is missing or the scene fails.
const Scene3D = lazy(() => import('./scene/Scene3D.jsx'))

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

// (memo: nothing here depends on the text, and drawing the scene's plan again costs time)
const Backdrop = memo(function Backdrop({ ok, still, onPicture, frame }) {
  if (!ok) return null
  return (
    <div className="backdrop" aria-hidden="true" ref={frame}>
      <div className="backdrop-stage">
        <Optional>
          <Suspense fallback={null}>
            <Scene3D still={still} onPicture={onPicture} />
          </Suspense>
        </Optional>
      </div>
    </div>
  )
})

// a value in the page's language
const say = (value, lang) => (value && typeof value === 'object' ? value[lang] ?? value.en : value)
const years = (item, lang) => `${item.start} – ${item.end ?? say(labels.present, lang)}`

// a stable React key for a value that may be a plain string or { en, ko }
const keyOf = (v) => (v && typeof v === 'object' ? v.en : String(v))

// fade a block in the first time it scrolls into view
// (again when the layout changes, which puts other blocks on the page)
function useReveal(narrow) {
  useEffect(() => {
    const els = document.querySelectorAll('.reveal')
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('shown'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('shown')
            io.unobserve(e.target)
          }
        })
      },
      { rootMargin: '0px 0px -15% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [narrow])
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.66 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"
      />
    </svg>
  )
}

export default function App() {
  const [lang, setLang] = useState(initialLang)
  const t = (value) => say(value, lang)
  // the opening (photo → drawing → 3D, see Intro.jsx) needs WebGL; without it the page starts
  // on the first screen. It plays, like every camera move, even when the device asks for less
  // motion: the owner chose to show the whole site the same way on every phone.
  const [webgl] = useState(hasWebGL)
  const opening = webgl
  // the photo is on the page at once, and handed to the 3D scene when that is ready
  const [pictureReady, setPictureReady] = useState(false)
  const showPicture = useCallback(() => setPictureReady(true), [])
  const introRef = useRef(null)
  const heroRef = useRef(null)
  const resumeRef = useRef(null)
  const worksRef = useRef(null)
  const trackRef = useRef(null)
  const paneRef = useRef(null)
  const frameRef = useRef(null) // the box around the 3D scene
  const barRef = useRef(null)
  const keepRef = useRef(null)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 899px)').matches)
  // narrow screens: which part of the card pane is at its top (the title above shows it)
  const [paneTopic, setPaneTopic] = useState('experience')

  // the signposts along her path (narrow screens): the section names, and each job's name and
  // years, in the order of SIGNS (trail.js)
  useEffect(() => {
    const part = (label, i) => ({ no: String(i + 1).padStart(2, '0'), title: say(label, lang) })
    const [first, ...rest] = [labels.experience, labels.works, labels.interests, labels.contact].map(part)
    const jobs = timeline.map((e) => ({ title: say(e.org, lang), note: years(e, lang) }))
    scroll.signs = [first, ...jobs, ...rest]
  }, [lang])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 899px)')
    const onChange = () => setNarrow(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useReveal(narrow)

  // Scroll drives the camera (through scroll.t) and, on wide screens, the work cards, which
  // move sideways. On narrow screens the cards are ordinary page content that the browser
  // scrolls by itself: they stay smooth however busy the 3D scene is. (Moved from here, they
  // stuttered on phones with every late frame.)
  //
  // layout() measures the page; it runs when a size changes, not while the page scrolls.
  // move() follows the scroll with those numbers.
  useEffect(() => {
    let frame = 0
    let stale = true
    let page = null
    let lastY = 0
    // writes a style only when it changes, so a scroll step touches as little as it can
    const written = new Map()
    const write = (el, name, value) => {
      if (!el) return
      const known = written.get(el) ?? written.set(el, {}).get(el)
      if (known[name] === value) return
      known[name] = value
      el.style.setProperty(name, value)
    }

    function layout() {
      const wide = window.matchMedia('(min-width: 900px)').matches
      const pane = paneRef.current
      const track = trackRef.current
      const root = document.documentElement
      const width = window.innerWidth
      // the window was turned while the scene stood in front of the cards
      if (scroll.over && page && page.width !== width) frameRef.current.firstElementChild.style.height = `${window.innerHeight}px`
      page = { wide, width, strip: 0, rise: 0, paneHeight: 0, topics: [] }
      if (!wide) {
        // the inline styles of the wide layout
        for (const [el, name] of [[pane, 'transform'], [pane, 'visibility'], [track, 'transform']]) write(el, name, '')
        // The bottom pane takes PANE_SHARE of the screen and the character stands in the strip
        // above. Both are sized on the shortest window, so they keep their place when the
        // address bar comes and goes. The last card (contact) fills the pane so it ends the
        // scroll on its own; if its content is taller (short screens), the pane grows to fit
        // it, up to PANE_MAX.
        const last = track.lastElementChild
        const vh = shortestWindow()
        const top = last.getBoundingClientRect().top
        const content = last.lastElementChild.getBoundingClientRect().bottom - top + parseFloat(getComputedStyle(last).paddingBottom)
        page.paneHeight = Math.round(Math.min(Math.max(content, vh * PANE_SHARE), vh * PANE_MAX))
        page.strip = Math.round(vh - page.paneHeight)
        write(root, '--strip', `${page.strip}px`)
        // where the last card stops; what does not fit in the pane is scrolled past first
        const more = Math.max(0, Math.ceil(content) - page.paneHeight)
        write(root, '--last', `${page.strip - more}px`)
        const from = track.getBoundingClientRect().top
        const down = (el) => el.getBoundingClientRect().top - from
        page.rise = Array.from(track.children).slice(0, -1).reduce((sum, el) => sum + el.offsetHeight, 0) + more
        // the parts of the pane (for its title), and the scroll shares (0-1 through the pane) at
        // which the work, interests and contact cards reach its top: she passes a signpost at each
        page.topics = ['work', 'interests', 'contact'].flatMap((name) => {
          const first = track.querySelector(`[data-topic="${name}"]`)
          return first ? [{ name, top: first === last ? page.rise - more : down(first) }] : []
        })
        const share = (px) => (page.rise > 0 ? Math.min(1, Math.max(0, px / page.rise)) : 1)
        scroll.marks = page.topics.map((q) => share(q.top))
        // the same for each job in the experience card: she reaches its signpost when its
        // heading is a little below the top of the pane
        scroll.jobs = Array.from(track.querySelectorAll('.wk-exp .tl-item'), (el, i) =>
          i === 0 || page.rise <= 0 ? 0 : share(down(el) - page.paneHeight * READ_AT),
        )
      }
      scroll.top = page.strip
      Object.assign(page, measure(introRef.current, heroRef.current, resumeRef.current, worksRef.current, page.strip, page.rise))
    }

    // Narrow screens: the pane starts below the window and scrolls up like the rest of the
    // page. Once it is in place the cards go on scrolling, and the scene, cut to its strip,
    // stands in front of them, so they disappear under it.
    function layer(y) {
      const box = frameRef.current
      if (!box) return
      const inPlace = !page.wide && y >= page.pane + (y < lastY ? OVERLAP : 0)
      if (inPlace !== scroll.over) {
        // the scene keeps its size meanwhile, whatever the address bar does
        box.firstElementChild.style.height = inPlace ? `${box.getBoundingClientRect().height}px` : ''
        box.classList.toggle('over', inPlace)
        scroll.over = inPlace
      }
    }

    function move() {
      frame = 0
      if (!introRef.current || !heroRef.current || !resumeRef.current || !worksRef.current) return
      const y = window.scrollY
      if (stale) layout()
      stale = false
      const hero = heroRef.current
      layer(y)
      lastY = y
      scroll.p = introAt(page, y)
      scroll.t = pageAt(page, y)
      // the first screen's text comes in as she lands
      const said = Math.min(1, Math.max(0, (scroll.p - 0.86) / 0.12))
      write(hero, '--said', said.toFixed(3))
      hero.classList.toggle('unsaid', said === 0)
      // if the 3D print never arrives, the plain photo still makes way for her
      write(hero, '--photo', (1 - Math.min(1, Math.max(0, (scroll.p - 0.55) / 0.15))).toFixed(3))
      // once the camera has finished at her feet, the card pane arrives (from the right on
      // wide screens, from the bottom on narrow ones) and its title fades in
      const e = Math.min(1, Math.max(0, scroll.t - 2))
      write(worksRef.current.querySelector('.works-title'), 'opacity', String(Math.min(1, Math.max(0, (e - 0.5) / 0.5))))
      const w = Math.min(1, Math.max(0, scroll.t - 3))
      if (!page.wide) {
        // the title names the part whose first card has reached the top half of the pane
        const read = page.topics.filter((q) => q.top - w * page.rise < page.paneHeight / 2)
        setPaneTopic(read.at(-1)?.name ?? 'experience')
        return
      }
      const slide = e * e * (3 - 2 * e)
      write(paneRef.current, 'transform', `translate3d(${(1 - slide) * 100}%, 0, 0)`)
      write(paneRef.current, 'visibility', e === 0 ? 'hidden' : 'visible')
      write(barRef.current, 'transform', `scaleX(${Math.max(0.2, w)})`)
      write(keepRef.current, 'opacity', w > 0.95 ? '0' : '1')
      // Wide screens: the cards live in the right pane, one card fills it at a time. Each
      // card holds still for a while, then the next one slides in, so a card is never
      // left half-shown. The character in the left pane is never covered.
      const track = trackRef.current
      const n = track.children.length
      let index = 0
      if (n > 1) {
        const p = w * (n - 1)
        const i = Math.min(n - 2, Math.floor(p))
        const f = Math.min(1, Math.max(0, (p - i - 0.3) / 0.4))
        index = i + f * f * (3 - 2 * f)
      }
      write(track, 'transform', `translate3d(${-index * 100}%, 0, 0)`)
      setPaneTopic(track.children[Math.round(index)]?.dataset.topic ?? 'work')
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(move)
    }
    const onSize = () => {
      stale = true
      onScroll()
    }
    move()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onSize)
    // the text changes height with the language and once the fonts load
    const watch = new ResizeObserver(onSize)
    for (const el of [resumeRef.current, trackRef.current]) watch.observe(el)
    return () => {
      watch.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onSize)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [narrow])

  // the experience list: on the page next to her (wide screens) or as the first card in
  // the card pane (narrow screens)
  const timelineList = (inPane) => (
      <ol className="tl">
        {timeline.map((item) => (
          <li key={`${item.start}-${keyOf(item.org)}`} className="tl-item">
            <span className="tl-dot" aria-hidden="true" />
            <div className={inPane ? 'tl-body' : 'tl-body blur-behind reveal'}>
              <div className="tl-period">{years(item, lang)}</div>
              <h3 className="tl-place">{t(item.org)}</h3>
              <div className="tl-role">{t(item.role)}</div>
              {item.intro && <p className="tl-intro">{t(item.intro)}</p>}
              <ul className="tl-points">
                {item.points.map((point) =>
                  point.items ? (
                    <li key={keyOf(point)} className="tl-group">
                      <span className="tl-group-title">{t(point)}</span>
                      <ul>
                        {point.items.map((sub) => (
                          <li key={keyOf(sub)}>{t(sub)}</li>
                        ))}
                      </ul>
                    </li>
                  ) : (
                    <li key={keyOf(point)}>{t(point)}</li>
                  ),
                )}
              </ul>
            </div>
          </li>
        ))}
      </ol>
  )

  // the links wait, unseen, through the opening: reaching one with the keyboard skips to them
  function showAbout() {
    if (scroll.p < 1) window.scrollTo(0, introRef.current.offsetTop + introRef.current.offsetHeight - heroRef.current.offsetHeight)
  }

  const other = lang === 'en' ? 'ko' : 'en'

  // Only a click on the button is remembered. A ?lang= link sets the first view but is
  // removed from the address once the visitor picks a language, so reloads keep their choice.
  function switchLang() {
    setLang(other)
    try {
      localStorage.setItem(STORAGE_KEY, other)
    } catch {
      // ignore: the choice just won't be remembered
    }
    const url = new URL(window.location.href)
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang')
      window.history.replaceState(null, '', url)
    }
  }

  const github = contact.links.find((l) => /github/i.test(l.href))
  const cards = [
    ...works.map((p) => ({ kind: 'project', topic: 'work', key: `p-${p.start}-${keyOf(p.name)}`, item: p })),
    { kind: 'interests', topic: 'interests', key: 'interests' },
    { kind: 'contact', topic: 'contact', key: 'contact' },
  ]
  // the title above the card pane names the part of the page being read
  const topicTitle = { experience: labels.experience, work: labels.works, interests: labels.interests, contact: labels.contact }

  return (
    <>
      <Backdrop ok={webgl} still={!opening} onPicture={showPicture} frame={frameRef} />
      <div className="grain" aria-hidden="true" />

      <div className="topbar">
        {github && (
          <a className="icon-btn" href={github.href} target="_blank" rel="noreferrer" aria-label="GitHub">
            <GitHubIcon />
          </a>
        )}
        <button type="button" className="lang-toggle" onClick={switchLang} title={t(labels.switchLabel)}>
          <span lang={other}>{t(labels.switchTo)}</span>
        </button>
      </div>

      <main>
        <div className={opening ? 'opening' : undefined} ref={introRef}>
        <header id="intro" className="hero" ref={heroRef}>
          {opening && (
            <img
              className={pictureReady ? 'opening-photo handed' : 'opening-photo'}
              src={PHOTO_URL}
              width="960"
              height="1280"
              alt={t(profile.name)}
              fetchPriority="high"
            />
          )}
          <span className="mark tl" aria-hidden="true">+</span>
          <span className="mark tr" aria-hidden="true">+</span>
          <span className="mark bl" aria-hidden="true">+</span>
          <span className="mark br" aria-hidden="true">+</span>

          <div className="meta meta-tl">
            <span className="meta-name">{t(profile.name)}</span>
            <span className="meta-caps">{t(profile.headline)}</span>
          </div>
          <div className="meta meta-caps meta-tr">{t(labels.portfolio)}</div>
          <div className="meta meta-caps meta-right">{t(profile.hello)}</div>

          <div className="about" onFocus={showAbout}>
            <h1 className="about-title">{t(labels.aboutTitle)}</h1>
            <p className="about-body">{t(profile.subtitle)}</p>
            <ul className="about-links">
              {contact.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                  </a>
                </li>
              ))}
              <li>
                <a href={`mailto:${contact.email}`}>{t(labels.email)}</a>
              </li>
            </ul>
          </div>

          <div className="scroll-cue" aria-hidden="true">
            <span className="scroll-cue-label">{t(labels.scroll)}</span>
            <span className="scroll-cue-line" />
          </div>
        </header>
        </div>

        {narrow ? (
          // narrow screens: an empty stretch of scroll where she walks to the first
          // signpost; the experience list is the first card in the pane below
          <section className="resume resume-spacer" ref={resumeRef} aria-hidden="true" />
        ) : (
          <section id="experience" className="resume" ref={resumeRef} aria-labelledby="experience-title">
            <div className="resume-col">
              <h2 id="experience-title" className="resume-title reveal">
                {t(labels.experience)}
              </h2>
              {timelineList(false)}
            </div>
          </section>
        )}

        <section
          id="work"
          className="works"
          ref={worksRef}
          aria-labelledby="works-title"
          style={{ '--cards': cards.length }}
        >
          <div className="works-stick">
            <h2 id="works-title" className="works-title">
              {t(topicTitle[paneTopic] ?? labels.works)}
            </h2>
            <div className="works-pane" ref={paneRef}>
              <div className="works-track" ref={trackRef}>
                {narrow && (
                  <article className="wk-card wk-exp" id="experience" data-topic="experience">
                    {timelineList(true)}
                  </article>
                )}
                {cards.map((c, i) => (
                  <article key={c.key} className="wk-card" id={c.kind === 'project' ? undefined : c.kind} data-topic={c.topic}>
                    {c.kind === 'project' && <span className="wk-no">{String(i + 1).padStart(2, '0')}</span>}

                    {c.kind === 'project' && (
                      <>
                        <h3 className="wk-title">
                          {c.item.link ? (
                            <a href={c.item.link} target="_blank" rel="noreferrer">
                              {t(c.item.name)}
                            </a>
                          ) : (
                            t(c.item.name)
                          )}
                        </h3>
                        <span className="wk-tagline">{t(c.item.role)}</span>
                        <p className="wk-text">{t(c.item.summary)}</p>
                        <ul className="wk-lines">
                          {c.item.tools.map((tool) => (
                            <li key={keyOf(tool)}>
                              <span className="wk-line-name">{t(tool)}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="wk-foot">
                          <span className="wk-foot-label">{t(labels.period)}</span>
                          <span className="wk-foot-val">{years(c.item, lang)}</span>
                        </p>
                      </>
                    )}

                    {c.kind === 'interests' && (
                      <>
                        <h3 className="wk-title">{t(labels.interests)}</h3>
                        <span className="wk-tagline">{t(labels.learning)}</span>
                        <p className="wk-text">{t(interests.learning)}</p>
                        <ul className="wk-lines">
                          {interests.fields.map((f) => (
                            <li key={keyOf(f.name)}>
                              <span className="wk-line-name">{t(f.name)}</span>
                              <span className="wk-line-note">{t(f.text)}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="wk-foot">
                          <span className="wk-foot-label">{t(labels.tools)}</span>
                          <span className="wk-foot-val">{interests.tools.map((tool) => t(tool)).join(' · ')}</span>
                        </p>
                      </>
                    )}

                    {c.kind === 'contact' && (
                      <>
                        <h3 className="wk-title">{t(labels.contact)}</h3>
                        <span className="wk-tagline">{t(contact.note)}</span>
                        <ul className="wk-lines">
                          <li>
                            <a className="wk-line-name" href={`mailto:${contact.email}`}>
                              {contact.email}
                            </a>
                            <span className="wk-line-accent">{t(labels.email)}</span>
                          </li>
                          {contact.links.map((l) => (
                            <li key={l.href}>
                              <a className="wk-line-name" href={l.href} target="_blank" rel="noreferrer">
                                {l.label}
                              </a>
                            </li>
                          ))}
                        </ul>
                        <p className="wk-foot">
                          <span className="wk-foot-val">© 2026 {t(profile.name)}</span>
                        </p>
                      </>
                    )}
                  </article>
                ))}
              </div>
              <div className="works-progress" aria-hidden="true">
                <span ref={barRef} />
              </div>
              <span className="works-keep" aria-hidden="true" ref={keepRef}>
                {t(labels.keepScrolling)}
              </span>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}
