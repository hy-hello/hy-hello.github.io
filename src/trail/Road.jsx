import { Suspense, memo, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { scroll } from '../scroll.js'
import { clamp, random } from './kit.js'
import { Grove } from './Grove.jsx'
import { Signs } from './Signs.jsx'
import { BENDS_FROM, SIGNS, TOWER, TRAIL_END, distance } from './trail.js'
import { Optional } from '../Optional.jsx'

// Narrow screens only: a winding boardwalk (the one in her photo) under her feet, with a
// signpost for each part of the page and each job (Signs.jsx). She walks in place; the path
// slides under her and turns so that she always walks along it. How far she is, and where
// the signposts stand, is worked out in trail.js.

const NARROW = window.matchMedia('(max-width: 899px)')
const WIDTH = 0.9
const STEP = 0.1
const S0 = -8 // the road starts behind her
const S1 = TRAIL_END // and runs on past the last signpost
const GROUND = -0.04 // the boardwalk stands this much above the meadow
const FOG = '#fff3cf' // the far road fades into the lower background color

// the road's direction at distance s along it, in radians from +z toward +x
function heading(s) {
  // one long, gentle bend at a time: short wiggles made the world swing to and fro around her
  return 0.42 * Math.sin((2 * Math.PI * (s - BENDS_FROM)) / 11)
}

// points along the middle of the road, starting from 0 at s = 0
function buildPath() {
  const n = Math.round((S1 - S0) / STEP) + 1
  const xs = new Float32Array(n)
  const zs = new Float32Array(n)
  const hs = new Float32Array(n)
  const i0 = Math.round(-S0 / STEP)
  for (let i = i0 + 1; i < n; i++) {
    const h = heading(S0 + (i - 0.5) * STEP)
    xs[i] = xs[i - 1] + Math.sin(h) * STEP
    zs[i] = zs[i - 1] + Math.cos(h) * STEP
  }
  for (let i = i0 - 1; i >= 0; i--) {
    const h = heading(S0 + (i + 0.5) * STEP)
    xs[i] = xs[i + 1] - Math.sin(h) * STEP
    zs[i] = zs[i + 1] - Math.cos(h) * STEP
  }
  for (let i = 0; i < n; i++) hs[i] = heading(S0 + i * STEP)
  return { n, xs, zs, hs }
}

function at(path, s, out) {
  const f = Math.min(path.n - 1.001, Math.max(0, (s - S0) / STEP))
  const i = Math.floor(f)
  const w = f - i
  out.x = path.xs[i] + (path.xs[i + 1] - path.xs[i]) * w
  out.z = path.zs[i] + (path.zs[i + 1] - path.zs[i]) * w
  out.h = path.hs[i] + (path.hs[i + 1] - path.hs[i]) * w
  return out
}

// a flat ribbon along the path: u across the road, v along it (one texture repeat per 1.2)
function ribbon(path, width = WIDTH, y = 0.002) {
  const pos = new Float32Array(path.n * 2 * 3)
  const uv = new Float32Array(path.n * 2 * 2)
  const index = []
  for (let i = 0; i < path.n; i++) {
    const h = path.hs[i]
    // her left is +x when she faces +z
    const lx = Math.cos(h) * (width / 2)
    const lz = -Math.sin(h) * (width / 2)
    pos.set([path.xs[i] + lx, y, path.zs[i] + lz, path.xs[i] - lx, y, path.zs[i] - lz], i * 6)
    const v = (S0 + i * STEP) / 1.2
    uv.set([0, v, 1, v], i * 4)
    if (i > 0) {
      const a = (i - 1) * 2
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.setIndex(index)
  return g
}

// the two sides of the boardwalk, from its top down to the meadow
function sides(path) {
  const pos = new Float32Array(path.n * 4 * 3)
  const index = []
  for (let i = 0; i < path.n; i++) {
    const lx = Math.cos(path.hs[i]) * (WIDTH / 2)
    const lz = -Math.sin(path.hs[i]) * (WIDTH / 2)
    const [x, z] = [path.xs[i], path.zs[i]]
    pos.set([x + lx, 0.002, z + lz, x + lx, GROUND, z + lz, x - lx, 0.002, z - lz, x - lx, GROUND, z - lz], i * 12)
    if (i > 0) {
      const a = (i - 1) * 4
      for (const k of [a, a + 2]) index.push(k, k + 1, k + 4, k + 4, k + 1, k + 5)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setIndex(index)
  return g
}

// pale weathered planks laid across the path: twelve to one texture repeat, each a little
// different, with a dark gap between them and a nail near each end
function deckTexture() {
  const w = 512
  const h = 1024
  const n = 12
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const tones = ['#ead9bf', '#e4d0b3', '#efe0c9', '#e0cbad', '#ebdac2', '#e6d4ba']
  const rnd = random(41)
  g.fillStyle = '#b39a7b'
  g.fillRect(0, 0, w, h)
  const tall = h / n
  for (let i = 0; i < n; i++) {
    const y = i * tall + 4
    const b = tall - 8
    g.fillStyle = tones[(i * 5 + Math.floor(rnd() * 2)) % tones.length]
    g.beginPath()
    g.roundRect(rnd() * 5, y, w - 5 - rnd() * 5, b, 5)
    g.fill()
    // the grain runs along the plank
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = `rgba(${k % 3 ? '158, 128, 94' : '255, 247, 230'}, ${0.1 + rnd() * 0.16})`
      g.lineWidth = 1 + rnd() * 2.4
      const gy = y + 6 + rnd() * (b - 12)
      const x0 = rnd() * w * 0.6
      g.beginPath()
      g.moveTo(x0, gy)
      g.bezierCurveTo(x0 + 80, gy + rnd() * 5 - 2.5, x0 + 170, gy + rnd() * 5 - 2.5, x0 + 120 + rnd() * 260, gy)
      g.stroke()
    }
    g.fillStyle = 'rgba(255, 250, 236, 0.4)' // light catches the near edge
    g.fillRect(6, y + b - 5, w - 12, 3)
    g.fillStyle = 'rgba(112, 88, 66, 0.55)'
    for (const x of [30, w - 30]) {
      g.beginPath()
      g.arc(x, y + b / 2, 4, 0, 7)
      g.fill()
    }
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.anisotropy = 8
  return tex
}

// the shade the boardwalk throws on the grass beside it
function edgeTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 1
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 128, 0)
  for (const [at, a] of [[0, 0], [0.12, 0.42], [0.88, 0.42], [1, 0]]) grad.addColorStop(at, `rgba(104, 112, 62, ${a})`)
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 1)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

// the meadow under everything: pale grass in soft patches. It repeats without a seam and
// reaches past the fog on every side, so each tree stands on it
const MEADOW = 80
function grassTexture() {
  const size = 256
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  g.fillStyle = '#d8e3a8'
  g.fillRect(0, 0, size, size)
  const rnd = random(23)
  for (let i = 0; i < 46; i++) {
    const x = rnd() * size
    const y = rnd() * size
    const r = 22 + rnd() * 46
    const tint = ['208, 222, 158', '230, 235, 182', '215, 226, 164'][i % 3]
    // drawn again across each edge, so the tile meets itself
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
        grad.addColorStop(0, `rgba(${tint}, 0.4)`)
        grad.addColorStop(1, `rgba(${tint}, 0)`)
        g.fillStyle = grad
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
      }
    }
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(MEADOW / 5, MEADOW / 5)
  tex.anisotropy = 4
  return tex
}

// the ground thins out with distance and lets the page's own gradient through, where fog
// would paint a visible band along the horizon
function fadeAway(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <fog_fragment>',
    '#ifdef USE_FOG\n  gl_FragColor.a *= 1.0 - smoothstep(fogNear - 1.5, fogFar - 3.0, vFogDepth);\n#endif',
  )
}

// where each signpost stands, and which way it is turned: beside her as she reaches its stop
// (trail.js), but never on the boardwalk where the path bends toward it
const CLEAR = WIDTH / 2 + 0.17
function placeSigns(path) {
  const p = { x: 0, z: 0, h: 0 }
  return SIGNS.map((s) => {
    at(path, s.stop, p)
    const h = p.h
    const spot = {
      x: p.x + Math.sin(h) * s.ahead + Math.cos(h) * s.side,
      z: p.z + Math.cos(h) * s.ahead - Math.sin(h) * s.side,
      turn: h + s.face,
    }
    let near = Infinity
    let foot = 0
    for (let i = 0; i < path.n; i++) {
      const d = Math.hypot(spot.x - path.xs[i], spot.z - path.zs[i])
      if (d < near) [near, foot] = [d, i]
    }
    if (near < CLEAR) {
      spot.x = path.xs[foot] + Math.cos(path.hs[foot]) * CLEAR
      spot.z = path.zs[foot] - Math.sin(path.hs[foot]) * CLEAR
    }
    return spot
  })
}

const Y = new Vector3(0, 1, 0)
const here = { x: 0, z: 0, h: 0 }

function useNarrow() {
  const [narrow, setNarrow] = useState(NARROW.matches)
  useEffect(() => {
    const sync = () => setNarrow(NARROW.matches)
    NARROW.addEventListener('change', sync)
    return () => NARROW.removeEventListener('change', sync)
  }, [])
  return narrow
}

// the far road fades into the background (narrow screens; she is always nearer than this).
// Placed at the top of the scene, where the fog attaches.
export function RoadFog() {
  const narrow = useNarrow()
  // the haze starts a little beyond her, however far back the camera is
  const fog = useRef(null)
  useFrame(({ camera }) => {
    if (!fog.current) return
    const d = Math.hypot(camera.position.x, camera.position.y, camera.position.z)
    fog.current.near = d + 3
    fog.current.far = d + 14
  })
  return narrow ? <fog ref={fog} attach="fog" args={[FOG, 8, 19]} /> : null
}

// wide screens have no path, and never load the trees and flowers
export function Road() {
  return useNarrow() ? <Path /> : null
}

function makeLooks() {
  return { deck: deckTexture(), edge: edgeTexture(), grass: grassTexture() }
}
function makeShapes(path) {
  return { deck: ribbon(path), walls: sides(path), edge: ribbon(path, WIDTH + 0.3, GROUND + 0.002) }
}

// (memo: the page draws itself again at every scroll step, and nothing here depends on it)
const Path = memo(function Path() {
  const group = useRef(null)
  const path = useMemo(() => buildPath(), [])
  const shapes = useMemo(() => makeShapes(path), [path])
  const looks = useMemo(() => makeLooks(), [])
  useEffect(() => () => Object.values(shapes).forEach((g) => g.dispose()), [shapes])
  useEffect(() => () => Object.values(looks).forEach((t) => t.dispose()), [looks])
  const beside = useMemo(
    () => (s, side, out) => {
      at(path, s, out)
      out.x += Math.cos(out.h) * side
      out.z -= Math.sin(out.h) * side
      return out
    },
    [path],
  )
  const spots = useMemo(() => placeSigns(path), [path])
  const mats = useRef([])
  // how far along she is, following the scroll smoothly like the camera does, so the road
  // and signposts glide instead of jumping with each scroll step
  const along = useRef(null)

  useFrame((_, delta) => {
    const g = group.current
    if (!g) return
    // place the road so that the point she has reached is under her and runs along +z
    const goal = distance(scroll.t, scroll.marks, scroll.jobs)
    if (along.current === null) along.current = goal
    const before = along.current
    along.current += (goal - along.current) * (1 - Math.exp(-Math.min(delta, 0.1) * 6))
    // road units per second, for her step (Scene3D.jsx)
    scroll.pace = (along.current - before) / Math.max(delta, 0.001)
    at(path, along.current, here)
    g.rotation.y = -here.h
    g.position.set(-here.x, 0, -here.z).applyAxisAngle(Y, -here.h)
    // the road appears as the camera pulls back from the first screen
    const fade = clamp((scroll.t - 0.05) / 0.5)
    for (const m of mats.current) if (m) m.opacity = fade
  })

  const mat = (i) => (el) => {
    mats.current[i] = el
  }
  return (
    <group ref={group}>
      <Optional>
        <Suspense fallback={null}>
          <group position={[0, GROUND, 0]}>
            <Grove place={beside} from={S0 + 1} to={S1 - 1} tower={TOWER} signs={spots} />
            <Signs spots={spots} />
          </group>
        </Suspense>
      </Optional>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND, MEADOW / 4]} renderOrder={-6}>
        <planeGeometry args={[MEADOW, MEADOW]} />
        <meshBasicMaterial ref={mat(1)} onBeforeCompile={fadeAway} toneMapped={false} map={looks.grass} transparent depthWrite={false} />
      </mesh>
      <mesh geometry={shapes.edge} renderOrder={-5}>
        <meshBasicMaterial ref={mat(2)} onBeforeCompile={fadeAway} toneMapped={false} map={looks.edge} transparent depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh geometry={shapes.walls} renderOrder={-3}>
        <meshBasicMaterial ref={mat(3)} onBeforeCompile={fadeAway} toneMapped={false} color="#c4ab8a" transparent side={DoubleSide} />
      </mesh>
      <mesh geometry={shapes.deck} renderOrder={-2}>
        <meshBasicMaterial ref={mat(0)} onBeforeCompile={fadeAway} toneMapped={false} map={looks.deck} transparent depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  )
})
