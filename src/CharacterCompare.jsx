import { Component, lazy, Suspense, useState } from 'react'
import profile from './data/profile.json'

// Temporary comparison controls. Remove once a character is chosen.
const Viewer = lazy(() => import('./CharacterViewer'))
const files = ['option-1-bust', 'option-2-tpose', 'option-3-standing']
const { ui } = profile

class PreviewBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function supportsWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(gl)
  } catch {
    return false
  }
}

function Preview({ file, t }) {
  const [ready, setReady] = useState(false)
  return (
    <PreviewBoundary fallback={<p role="status">{t(ui.unavailable)}</p>}>
      {!ready && <p role="status">{t(ui.loading)}</p>}
      <Suspense fallback={null}>
        <Viewer url={`/models/drafts/${file}.glb`} onReady={setReady} />
      </Suspense>
    </PreviewBoundary>
  )
}

export default function CharacterCompare({ t }) {
  const [supported] = useState(supportsWebGL)
  const [selected, select] = useState(() => {
    const id = new URLSearchParams(location.search).get('character')
    return ['1', '2', '3'].includes(id) ? Number(id) - 1 : 0
  })

  function choose(index) {
    const url = new URL(location.href)
    url.searchParams.set('character', index + 1)
    history.replaceState(history.state, '', url)
    select(index)
  }

  return (
    <div className="drafts" role="group" aria-label={t(ui.drafts)}>
      <div className="stage" title={t(ui.rotate)}>
        {supported
          ? <Preview key={selected} file={files[selected]} t={t} />
          : <p role="status">{t(ui.unavailable)}</p>}
      </div>
      <div className="choices">
        {t(ui.options).map((label, index) => (
          <button key={index} type="button" aria-pressed={selected === index}
            onClick={() => choose(index)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
