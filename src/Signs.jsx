import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { scroll } from './scroll.js'
import { clamp, random, shadeTexture, spring, useKit } from './kit.js'
import { SIGNS } from './trail.js'

// The signposts along her path (narrow screens): a big one for each part of the page, with its
// number, and a small one for each job, with its full name and years. Their posts are brown
// timber, like those of real trails, to stand apart from the white birches behind. The shapes
// come from the road kit; the wood, paint and lettering of each board are drawn here, because
// the words change with the language. A job's board is as large as its name needs.
//
// A board's picture: the top three quarters are its front, the rest is bare wood for its
// edges and back (see signs in assets/models/road-kit).
const FONT = '"Gowun Batang", serif'
const PINK = '#df688f'
const BIG = { W: 640, front: 180, plank: 0.885 } // its picture, and where its point begins

// A job's board, in scene units. The lettering has one size on all of them; the name breaks
// into as many lines as it needs to keep the board from growing longer than LONGEST, so that
// all of it shows beside her
const PX = 620 // pixels of the picture to one unit
const NAME = 0.083
const NOTE = 0.062
const LINE = 1.16
const LONGEST = 0.98
const SHORTEST = 0.62
const PAD = 0.05
// the lower edge of a board above the grass; a tall one hangs lower, clear of the page's title
const low = (h) => 0.4 - Math.min(0.15, Math.max(0, h - 0.3) * 0.6)
// the small board as it is in the kit: its ends, where its point begins, its middle, its height
const KIT = { x0: -0.25, point: 0.4, x1: 0.47, y: 0.545, h: 0.25, post: 0.72 }

function wood(g, rnd, tone, W, front) {
  const H = (front * 4) / 3
  g.fillStyle = tone
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < front / 5.3; i++) {
    const y = rnd() * H
    const dark = rnd() < 0.62
    g.strokeStyle = dark ? `rgba(168, 128, 84, ${0.1 + rnd() * 0.2})` : `rgba(255, 246, 226, ${0.2 + rnd() * 0.3})`
    g.lineWidth = 1 + rnd() * 3
    g.beginPath()
    const a = (rnd() - 0.5) * 14
    g.moveTo(-5, y)
    g.bezierCurveTo(W * 0.3, y + a, W * 0.65, y - a, W + 5, y + (rnd() - 0.5) * 10)
    g.stroke()
  }
  // a knot, with the grain running round it
  const kx = W * (0.3 + rnd() * 0.5)
  const ky = rnd() < 0.5 ? 26 : front - 24
  for (let k = 4; k > 0; k--) {
    g.strokeStyle = `rgba(150, 108, 68, ${0.34 - k * 0.05})`
    g.lineWidth = 2
    g.beginPath()
    g.ellipse(kx, ky, k * 7, k * 3.2, 0, 0, 7)
    g.stroke()
  }
}

// pink paint on rough wood: a flat color with the grain showing through near its edge
function paint(g, rnd, x0, x1, W, front) {
  g.fillStyle = PINK
  g.fillRect(x0, 0, x1 - x0, front)
  g.fillStyle = 'rgba(255, 255, 255, 0.10)'
  for (let i = 0; i < 9; i++) g.fillRect(x0, rnd() * front, x1 - x0, 1 + rnd() * 3)
  g.fillStyle = 'rgba(240, 218, 184, 0.75)'
  for (const x of [x0, x1]) {
    if (x <= 0 || x >= W) continue
    for (let y = 0; y < front; y += 3 + rnd() * 7) g.fillRect(x - rnd() * 5, y, 3 + rnd() * 6, 1 + rnd() * 3)
  }
}

// letters cut into the wood: dark, with light catching their lower edge
function carve(g, text, x, y, color = '#58402f') {
  g.fillStyle = 'rgba(255, 250, 236, 0.85)'
  g.fillText(text, x + 1, y + 2.5)
  g.fillStyle = color
  g.fillText(text, x, y)
}

// the name in the fewest lines that fit the width, and those as even as they can be. It may
// break at a space, after a hyphen or a middle dot, and before a bracket, which is the best
// place when it costs no extra line: "한국은행 / (Bank of Korea)"
function split(g, text, room) {
  if (!text) return { lines: [''], width: 0 } // a name not filled in yet
  const wide = (t) => g.measureText(t.trim()).width
  const cut = (part) => {
    const words = part.match(/\(?[^\s·(-]*[\s·-]*/g).filter(Boolean)
    const least = Math.max(...words.map(wide))
    const wrap = (limit) => {
      const lines = ['']
      for (const w of words) {
        if (lines.at(-1) && wide(lines.at(-1) + w) > limit) lines.push(w)
        else lines[lines.length - 1] += w
      }
      return lines.map((t) => t.trim())
    }
    let lines = wrap(Math.max(room, least))
    for (let limit = room; limit >= least; limit -= room / 80) {
      const tighter = wrap(limit)
      if (tighter.length > lines.length) break
      lines = tighter
    }
    return lines
  }
  let lines = cut(text)
  const bracket = text.indexOf('(')
  if (lines.length > 1 && bracket > 0) {
    const apart = [...cut(text.slice(0, bracket)), ...cut(text.slice(bracket))]
    if (apart.length <= lines.length) lines = apart
  }
  return { lines, width: Math.max(...lines.map(wide)) }
}

// the kit's small board made longer and taller; its point keeps its shape
function resize(kit, x0, x1, point, y, h) {
  const g = kit.clone()
  const from = kit.attributes.position
  const uv = kit.attributes.uv
  const pos = []
  const map = []
  for (let i = 0; i < from.count; i++) {
    const x = from.getX(i)
    const to =
      x <= KIT.point
        ? x0 + ((x - KIT.x0) / (KIT.point - KIT.x0)) * (point - x0)
        : point + ((x - KIT.point) / (KIT.x1 - KIT.point)) * (x1 - point)
    pos.push(to, y + ((from.getY(i) - KIT.y) / KIT.h) * h, from.getZ(i))
    map.push(Math.min(0.998, Math.max(0.002, (to - x0) / (x1 - x0))), uv.getY(i))
  }
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(map, 2))
  g.computeBoundingSphere()
  return g
}

// gives the board a picture of this size; the graphics card keeps the old size otherwise
function canvasOf(board, W, front) {
  const c = board.g.canvas
  board.tex.dispose()
  c.width = W
  c.height = Math.round((front * 4) / 3)
  board.g.textBaseline = 'middle'
  board.g.textAlign = 'center'
}
const TONES = ['#f0dcb8', '#ecd5ae', '#f3e1c2']

function drawBig(board, words) {
  const { g, tex, seed } = board
  const { W, front } = BIG
  const rnd = random(seed)
  canvasOf(board, W, front)
  wood(g, rnd, TONES[seed % 3], W, front)
  const mid = front / 2 + 4
  const band = 122
  const end = W * BIG.plank - 14
  paint(g, rnd, 0, band, W, front)
  paint(g, rnd, end, W, W, front)
  g.fillStyle = '#fffaf0'
  g.font = `700 76px ${FONT}`
  g.fillText(words.no, band / 2 + 2, mid)
  const room = end - band - 40
  g.font = `700 88px ${FONT}`
  const w = g.measureText(words.title).width
  if (w > room) g.font = `700 ${Math.floor((88 * room) / w)}px ${FONT}`
  carve(g, words.title, band + 20 + room / 2, mid)
  tex.needsUpdate = true
}

function drawSmall(board, words, kit, parts) {
  const { g, tex, seed } = board
  const rnd = random(seed)
  const pointOf = (h) => 0.05 + h * 0.12
  const font = (size) => `700 ${size * PX}px ${FONT}`
  g.font = font(NOTE)
  const note = g.measureText(words.note).width / PX
  g.font = font(NAME)
  const room = LONGEST - PAD * 2 - pointOf(0.4)
  const { lines, width } = split(g, words.title, room * PX)
  // one word longer than the longest board: smaller letters, the only exception to one size
  const size = NAME * Math.min(1, (room * PX) / width)
  const text = Math.max((width / PX) * (size / NAME), note)
  const h = lines.length * size * LINE + NOTE * 1.25 + PAD * 1.5
  const long = Math.max(SHORTEST, text + PAD * 2 + pointOf(h))
  const x0 = -0.36 * long
  const x1 = x0 + long
  board.shape?.dispose()
  board.shape = resize(kit, x0, x1, x1 - pointOf(h), low(h) + h / 2, h)
  parts.board.geometry = board.shape
  const tall = (low(h) + h + 0.05) / KIT.post
  const thick = 1 + Math.max(0, h - 0.25) * 0.7
  parts.post.scale.set(thick, tall, thick)

  const W = Math.round(long * PX)
  const front = Math.round(h * PX)
  canvasOf(board, W, front)
  wood(g, rnd, TONES[seed % 3], W, front)
  const plank = W - pointOf(h) * PX
  paint(g, rnd, plank + 4, W, W, front)
  const mid = plank / 2 + 4
  g.font = font(size)
  let y = (PAD * 0.8 + (size * LINE) / 2) * PX
  for (const line of lines) {
    carve(g, line, mid, y)
    y += size * LINE * PX
  }
  g.font = font(NOTE)
  carve(g, words.note, mid, front - (PAD * 0.75 + NOTE * 0.55) * PX, '#8a5a48')
  tex.needsUpdate = true
}

function makeBoards() {
  return SIGNS.map((s, i) => {
    const tex = new CanvasTexture(document.createElement('canvas'))
    tex.colorSpace = SRGBColorSpace
    tex.flipY = false // the kit's own direction, as in every glTF file
    tex.anisotropy = 8
    return {
      g: tex.image.getContext('2d'),
      tex,
      shape: null, // a small board's own shape, once its name is known
      seed: i * 7 + 3,
      look: new MeshBasicMaterial({ map: tex, vertexColors: true, toneMapped: false }),
    }
  })
}

// the words come from the page (App.jsx) and change with the language. Letters are drawn
// again once the font has arrived
function write(boards, parts, kit, drawn) {
  const words = scroll.signs
  if (!words || words === drawn.current) return
  drawn.current = words
  const all = () =>
    boards.forEach((b, i) => {
      if (!parts[i]?.board) return // taken down while the font was loading
      if (SIGNS[i].big) drawBig(b, words[i])
      else drawSmall(b, words[i], kit, parts[i])
    })
  all()
  const text = words.map((w) => `${w.no ?? ''}${w.title}${w.note ?? ''}`).join('')
  if (document.fonts.check(`700 40px ${FONT}`, text)) return
  document.fonts.load(`700 40px ${FONT}`, text).then(
    () => drawn.current === words && all(),
    () => {},
  )
}

// spots: where each one stands, and which way it is turned (Road.jsx)
export function Signs({ spots }) {
  const { shapes } = useKit()
  const root = useRef(null)
  const parts = useRef([])
  const drawn = useRef(null)
  const boards = useMemo(() => makeBoards(), [])
  const looks = useMemo(
    () => ({
      timber: new MeshLambertMaterial({ vertexColors: true }),
      foot: new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
      shade: new MeshBasicMaterial({ map: shadeTexture(), transparent: true, depthWrite: false, toneMapped: false }),
    }),
    [],
  )
  const flat = useMemo(() => new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), [])
  // everything made here is freed again; the kit's own shapes and pictures stay loaded
  useEffect(
    () => () => {
      for (const b of boards) {
        b.tex.dispose()
        b.look.dispose()
        b.shape?.dispose()
      }
    },
    [boards],
  )
  useEffect(
    () => () => {
      looks.shade.map.dispose()
      Object.values(looks).forEach((m) => m.dispose())
    },
    [looks],
  )
  useEffect(() => () => flat.dispose(), [flat])

  useFrame(() => {
    write(boards, parts.current, shapes.stake_board, drawn)
    // they come up with the wood as she sets off, all of them, and stay where they are
    const start = clamp((scroll.t - 0.1) / 0.35)
    root.current.visible = start > 0
    for (const p of parts.current) p?.root?.scale.setScalar(spring(start) + 1e-4)
  })

  const part = (i, name) => (el) => {
    parts.current[i] = { ...parts.current[i], [name]: el }
  }
  return (
    <group ref={root}>
      {SIGNS.map((s, i) => {
        const kind = s.big ? 'sign' : 'stake'
        return (
          <group key={i} ref={part(i, 'root')} position={[spots[i].x, 0, spots[i].z]} rotation={[0, spots[i].turn, 0]}>
            <mesh geometry={flat} material={looks.shade} scale={s.big ? 0.26 : 0.2} position={[0, 0.0015, 0]} renderOrder={-4} />
            <mesh ref={part(i, 'post')} geometry={shapes[`${kind}_post`]} material={looks.timber} />
            <mesh geometry={shapes[`${kind}_foot`]} material={looks.foot} />
            {/* the small boards were nailed on by hand, none quite level */}
            <mesh
              ref={part(i, 'board')}
              geometry={shapes[`${kind}_board`]}
              material={boards[i].look}
              rotation={[0, 0, s.big ? 0 : ((i % 3) - 1) * 0.018]}
            />
          </group>
        )
      })}
    </group>
  )
}
