// M2: the content lives here for now. In M4 it moves to src/data/*.json.

const profile = {
  name: 'Hyeyeon Kim',
  headline: 'Project Orchestrator. I Get Things Done.',
  subtitle:
    'From a 1.1GW offshore wind project to global health grants, I take complex work end to end.',
  email: 'hannahkim0218@gmail.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/hy-hello' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/hyeyeon-kim-22baa9331' },
  ],
}

const timeline = [
  {
    period: '2026.08 – Present',
    org: 'International Vaccine Institute (IVI)',
    role: 'Project Administrator, Science Unit',
    summary:
      'Manages grant administration, project budgets, and financial reporting for global health research.',
  },
  {
    period: '2025.10 – 2026.08',
    org: 'OW Korea (Ocean Winds)',
    role: 'Business Development Intern, Hanbando Offshore Wind Project',
    summary:
      "Led end-to-end procurement and project delivery for a ~1.1GW offshore wind project, one of Korea's largest.",
  },
  {
    period: '2025.04 – 2025.06',
    org: 'Kearney',
    role: 'Research Assistant, MCS Division',
    summary:
      'Supported a semiconductor data transformation project through data standardization and product taxonomy design.',
  },
  {
    period: '2025.01 – 2025.04',
    org: 'Strategy&, PwC',
    role: 'Research Assistant',
    summary:
      'Supported a global automotive market entry strategy across Southeast Asia through dealer network research and KPI modeling.',
  },
  {
    period: '2024.06 – 2024.07',
    org: 'Bank of Korea',
    role: 'Statistics Research Assistant, National B/S Team',
    summary:
      'Reconciled corporate disclosure data (DART) with BOK statistics on construction in progress.',
  },
  {
    period: '2017.03 – 2025.02',
    org: 'Ewha Womans University',
    role: 'B.A. International Studies (International Business & Economics Track), Minor in Business Administration',
    summary: 'Graduated with a GPA of 4.07/4.5.',
  },
]

const projects = [
  {
    name: 'Personal Profile Site',
    period: '2026.12 – Present',
    role: 'Solo builder (planning, content, AI-directed development)',
    tools: ['Claude Code', 'GitHub', 'Markdown'],
    summary:
      'Built my own profile site end to end by directing an AI coding agent — from positioning and copywriting to shipping, with no prior coding background.',
  },
]

const interests = {
  fields: [
    {
      name: 'Energy transition',
      text: 'Large-scale renewable projects like offshore wind, and the stakeholder work that gets them built.',
    },
    {
      name: 'Global health',
      text: 'How research funding and grants turn into real-world impact.',
    },
    {
      name: 'Vibe coding',
      text: 'Directing AI agents to turn ideas into working products, without a traditional engineering background.',
    },
  ],
  learning:
    'Building this profile site end to end with an AI coding agent: scoping the content, writing clear briefs, reviewing the output, and iterating until it ships. The same project-management loop I run at work, applied to software.',
  tools: ['Claude Code', 'GitHub', 'Markdown', 'Excel', 'QGIS', 'PowerPoint'],
}

function Section({ id, title, children }) {
  return (
    <section id={id} className="section" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  )
}

export default function App() {
  return (
    <main className="page">
      <header id="intro" className="intro">
        <p className="hello">Hi, I&rsquo;m Hyeyeon.</p>
        <h1>{profile.name}</h1>
        <p className="headline">{profile.headline}</p>
        <p className="subtitle">{profile.subtitle}</p>
        <ul className="links">
          {profile.links.map((l) => (
            <li key={l.label}>
              <a href={l.href} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            </li>
          ))}
          <li>
            <a href={`mailto:${profile.email}`}>Email</a>
          </li>
        </ul>
      </header>

      <Section id="experience" title="Experience">
        <ol className="timeline">
          {timeline.map((t) => (
            <li key={t.org} className="card">
              <p className="meta">{t.period}</p>
              <h3>{t.org}</h3>
              <p className="role">{t.role}</p>
              <p>{t.summary}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="projects" title="Projects">
        <ul className="cards">
          {projects.map((p) => (
            <li key={p.name} className="card">
              <p className="meta">{p.period}</p>
              <h3>{p.name}</h3>
              <p className="role">{p.role}</p>
              <p>{p.summary}</p>
              <ul className="tags" aria-label="Tools">
                {p.tools.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="interests" title="Interests">
        <ul className="cards">
          {interests.fields.map((f) => (
            <li key={f.name} className="card">
              <h3>{f.name}</h3>
              <p>{f.text}</p>
            </li>
          ))}
        </ul>
        <h3 className="sub">Currently learning</h3>
        <p>{interests.learning}</p>
        <h3 className="sub">Tools</h3>
        <ul className="tags">
          {interests.tools.map((tool) => (
            <li key={tool}>{tool}</li>
          ))}
        </ul>
      </Section>

      <Section id="contact" title="Contact">
        <p>Let&rsquo;s talk — I read every message.</p>
        <p>
          <a className="button" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
        </p>
        <ul className="links">
          {profile.links.map((l) => (
            <li key={l.label}>
              <a href={l.href} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <footer className="footer">© 2026 Hyeyeon Kim</footer>
    </main>
  )
}
