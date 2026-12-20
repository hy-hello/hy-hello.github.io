import CharacterCompare from './CharacterCompare'
import { useEffect, useState } from 'react'
import profile from './data/profile.json'
import timeline from './data/timeline.json'
import projects from './data/projects.json'
import interests from './data/interests.json'

// All content lives in src/data/*.json. Text that differs by language is written as
// { "en": "...", "ko": "..." }; anything else (dates, links, tool names) is a plain value.
const LANGS = ['en', 'ko']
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

function Section({ id, title, children }) {
  return (
    <section id={id} className="section" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  )
}

function Links({ t }) {
  return (
    <ul className="links">
      {profile.links.map((l) => (
        <li key={l.href}>
          <a href={l.href} target="_blank" rel="noreferrer">
            {l.label}
          </a>
        </li>
      ))}
      <li>
        <a href={`mailto:${profile.email}`}>{t(profile.ui.email)}</a>
      </li>
    </ul>
  )
}

export default function App() {
  const [lang, setLang] = useState(initialLang)
  const t = (value) => (value && typeof value === 'object' ? value[lang] ?? value.en : value)
  const period = (item) => `${item.start} – ${item.end ?? t(profile.ui.present)}`

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      // ignore: the choice just won't be remembered
    }
  }, [lang])

  const other = lang === 'en' ? 'ko' : 'en'

  return (
    <main className="page">
      <div className="topbar">
        <button
          type="button"
          className="lang-toggle"
          onClick={() => setLang(other)}
          aria-label={t(profile.ui.switchLabel)}
          lang={other}
        >
          {t(profile.ui.switchTo)}
        </button>
      </div>

      <header id="intro" className="intro">
        <CharacterCompare t={t} />
        <p className="hello">{t(profile.hello)}</p>
        <h1>{t(profile.name)}</h1>
        <p className="headline">{t(profile.headline)}</p>
        <p className="subtitle">{t(profile.subtitle)}</p>
        <Links t={t} />
      </header>

      <Section id="experience" title={t(profile.ui.experience)}>
        <ol className="timeline">
          {timeline.map((item) => (
            <li key={`${item.start}-${item.org.en}`} className="card">
              <p className="meta">{period(item)}</p>
              <h3>{t(item.org)}</h3>
              <p className="role">{t(item.role)}</p>
              <p>{t(item.summary)}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="projects" title={t(profile.ui.projects)}>
        <ul className="cards">
          {projects.map((p) => (
            <li key={`${p.start}-${p.name.en}`} className="card">
              <p className="meta">{period(p)}</p>
              <h3>{p.link ? <a href={p.link} target="_blank" rel="noreferrer">{t(p.name)}</a> : t(p.name)}</h3>
              <p className="role">{t(p.role)}</p>
              <p>{t(p.summary)}</p>
              <ul className="tags" aria-label={t(profile.ui.tools)}>
                {p.tools.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="interests" title={t(profile.ui.interests)}>
        <ul className="cards">
          {interests.fields.map((f) => (
            <li key={f.name.en} className="card">
              <h3>{t(f.name)}</h3>
              <p>{t(f.text)}</p>
            </li>
          ))}
        </ul>
        <h3 className="sub">{t(profile.ui.learning)}</h3>
        <p>{t(interests.learning)}</p>
        <h3 className="sub">{t(profile.ui.tools)}</h3>
        <ul className="tags">
          {interests.tools.map((tool) => (
            <li key={tool.en}>{t(tool)}</li>
          ))}
        </ul>
      </Section>

      <Section id="contact" title={t(profile.ui.contact)}>
        <p>{t(profile.contactNote)}</p>
        <p>
          <a className="button" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
        </p>
        <Links t={t} />
      </Section>

      <footer className="footer">© 2026 {t(profile.name)}</footer>
    </main>
  )
}
