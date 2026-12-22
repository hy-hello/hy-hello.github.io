import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, CylinderGeometry, DodecahedronGeometry, IcosahedronGeometry, Object3D, SRGBColorSpace, SphereGeometry, Vector3 } from 'three'
import { scroll } from './scroll.js'

// Narrow screens: what stands along her road is what stood in her photo (see Intro.jsx):
// birches, daffodils and the stone tower, in the page's pale colors. Near things slide past
// faster than far ones, which is what makes the camera moves read. Everything here is drawn
// in six instanced calls, to stay light on phones.
//
// place(s, side, out) gives the point at distance s along the road, `side` to her left.

const BIRCHES = 34
const FLOWERS = 150
const STONES = 15
const obj = new Object3D()
const eye = new Vector3()
const her = new Vector3()
const clamp = (x) => Math.min(1, Math.max(0, x))
// grows a little past full size, then settles
const spring = (f) => 1 + 2.2 * (f - 1) ** 3 + 1.2 * (f - 1) ** 2

function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// white bark with dark dashes
function barkTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#fbf4e6'
  g.fillRect(0, 0, 64, 256)
  const rnd = random(5)
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(92, 74, 72, ${0.25 + rnd() * 0.45})`
    g.beginPath()
    g.ellipse(rnd() * 64, rnd() * 256, 4 + rnd() * 11, 1 + rnd() * 2.4, 0, 0, 7)
    g.fill()
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

export function Grove({ place, from, to, tower }) {
  const root = useRef(null) // its children, in order: trunks, leaves, stems, petals, cups, stones
  const bark = useMemo(() => barkTexture(), [])
  const shapes = useMemo(
    () => ({
      trunk: new CylinderGeometry(0.035, 0.06, 1, 9).translate(0, 0.5, 0),
      leaf: new IcosahedronGeometry(1, 3),
      stem: new CylinderGeometry(0.003, 0.012, 1, 4).translate(0, 0.5, 0),
      petal: new DodecahedronGeometry(1, 0),
      cup: new SphereGeometry(1, 7, 5),
      stone: new SphereGeometry(1, 14, 10),
    }),
    [],
  )
  useEffect(() => () => bark.dispose(), [bark])
  useEffect(() => () => Object.values(shapes).forEach((g) => g.dispose()), [shapes])

  const plan = useMemo(() => {
    const rnd = random(17)
    const p = { x: 0, z: 0, h: 0 }
    const spot = (s, side) => {
      place(s, side, p)
      return { x: p.x, z: p.z }
    }
    // birches: mostly on her left. The camera travels on her right, so there they start
    // well outside its path
    const birches = Array.from({ length: BIRCHES }, (_, i) => {
      const s = from + ((i + rnd() * 0.7) / BIRCHES) * (to - from)
      const right = i % 4 === 3
      return {
        ...spot(s, right ? -5.6 - rnd() * 2 : 1.75 + rnd() * 2.9),
        tall: 2.3 + rnd() * 1.3,
        wide: 0.85 + rnd() * 0.6,
        lean: (rnd() - 0.5) * 0.12,
        turn: rnd() * 6.28,
        late: rnd(),
        puffs: [0, 1, 2].map((k) => [(rnd() - 0.5) * 0.7, 0.66 + k * 0.17 + rnd() * 0.05, (rnd() - 0.5) * 0.7, 0.24 + rnd() * 0.17]),
      }
    })
    // daffodils: in clumps along both edges of the road
    const flowers = Array.from({ length: FLOWERS }, (_, i) => {
      const clump = Math.floor(i / 5)
      const s = from + 5 + ((clump * 0.618) % 1) * (to - from - 5) + rnd() * 0.45
      const side = (clump % 2 ? 1 : -1) * (0.56 + rnd() * 0.3)
      return { ...spot(s, side), tall: 0.09 + rnd() * 0.08, lean: (rnd() - 0.5) * 0.5, turn: rnd() * 6.28, late: rnd() }
    })
    // the stone tower: flat rounded stones, smaller toward the top
    const base = spot(tower.s, tower.side)
    const stones = Array.from({ length: STONES }, (_, i) => {
      const layer = i < 5 ? 0 : i < 9 ? 1 : i < 12 ? 2 : i - 9
      const count = [5, 4, 3][layer] ?? 1
      const a = (i / count) * 6.28 + layer
      const r = count > 1 ? 0.3 - layer * 0.07 : 0
      return { x: base.x + Math.cos(a) * r, z: base.z + Math.sin(a) * r, y: 0.1 + layer * 0.17, size: 0.24 - layer * 0.026, turn: rnd() * 6.28, tone: rnd() }
    })
    return { birches, flowers, stones }
  }, [place, from, to, tower])

  // colors that never change (they live on the meshes)
  useEffect(() => {
    const c = new Color()
    const [, leaves, , , , stones] = root.current.children
    const greens = ['#e2efb4', '#eef3c0', '#d4e8b0', '#f6f2c6']
    plan.birches.forEach((_, i) => [0, 1, 2].forEach((k) => leaves.setColorAt(i * 3 + k, c.set(greens[(i + k) % 4]))))
    plan.stones.forEach((st, i) => stones.setColorAt(i, c.set('#a99f96').lerp(new Color('#d6c8b6'), st.tone)))
    leaves.instanceColor.needsUpdate = true
    stones.instanceColor.needsUpdate = true
  }, [plan])

  useFrame(({ camera }) => {
    const group = root.current
    if (!group) return
    const [trunks, leaves, stems, petals, cups, stones] = group.children
    // the wood comes up around her as she sets off
    const grown = (late) => {
      const f = clamp((scroll.t - 0.06 - late * 0.3) / 0.35)
      return f <= 0 ? 0 : spring(f)
    }
    group.visible = scroll.t > 0.05
    if (!group.visible) return
    group.worldToLocal(eye.copy(camera.position))
    group.worldToLocal(her.set(0, 0, 0))
    const span = Math.hypot(eye.x - her.x, eye.z - her.z)
    const ux = (eye.x - her.x) / span
    const uz = (eye.z - her.z) / span
    // anything about to brush the lens gets out of its way, and so does a tree that would
    // stand between the camera and her
    const clear = (o, tree) => {
      const near = clamp((Math.hypot(o.x - eye.x, o.z - eye.z) - 0.6) / 0.7)
      const ahead = (o.x - her.x) * ux + (o.z - her.z) * uz
      if (!tree || ahead < 0.3 || ahead > span) return near
      const beside = Math.abs((o.x - her.x) * uz - (o.z - her.z) * ux)
      return near * clamp((beside - 1.1) / 0.6)
    }
    const put = (mesh, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
      obj.position.set(x, y, z)
      obj.rotation.set(rx, ry, rz)
      obj.scale.set(sx + 1e-5, sy + 1e-5, sz + 1e-5)
      obj.updateMatrix()
      mesh.setMatrixAt(i, obj.matrix)
    }
    plan.birches.forEach((b, i) => {
      const g = grown(b.late) * clear(b, true)
      put(trunks, i, b.x, 0, b.z, b.wide * g, b.tall * g, b.wide * g, 0, b.turn, b.lean)
      b.puffs.forEach(([x, y, z, r], k) =>
        put(leaves, i * 3 + k, b.x + (x - b.lean * y * b.tall) * g, y * b.tall * g, b.z + z * g, r * 1.25 * g, r * g, r * 1.25 * g, 0, b.turn),
      )
    })
    plan.flowers.forEach((f, i) => {
      const g = grown(f.late) * clear(f)
      const tip = f.tall * g
      put(stems, i, f.x, 0, f.z, g, tip, g, 0, f.turn, f.lean * 0.4)
      const x = f.x - Math.sin(f.lean * 0.4) * tip * Math.cos(f.turn)
      const z = f.z + Math.sin(f.lean * 0.4) * tip * Math.sin(f.turn)
      put(petals, i, x, tip, z, 0.026 * g, 0.012 * g, 0.026 * g, 0.6, f.turn, 0)
      put(cups, i, x, tip + 0.01 * g, z, 0.011 * g, 0.014 * g, 0.011 * g)
    })
    plan.stones.forEach((st, i) => {
      const g = grown(0.5)
      put(stones, i, st.x, st.y * g, st.z, st.size * g, st.size * 0.46 * g, st.size * 0.82 * g, 0, st.turn)
    })
    root.current.children.forEach((m) => {
      m.instanceMatrix.needsUpdate = true
    })
  })

  return (
    <group ref={root} visible={false}>
      <instancedMesh args={[shapes.trunk, undefined, BIRCHES]} frustumCulled={false}>
        <meshLambertMaterial map={bark} />
      </instancedMesh>
      <instancedMesh args={[shapes.leaf, undefined, BIRCHES * 3]} frustumCulled={false}>
        <meshLambertMaterial emissive="#c9d884" emissiveIntensity={0.42} />
      </instancedMesh>
      <instancedMesh args={[shapes.stem, undefined, FLOWERS]} frustumCulled={false}>
        <meshLambertMaterial color="#9dbb74" />
      </instancedMesh>
      <instancedMesh args={[shapes.petal, undefined, FLOWERS]} frustumCulled={false}>
        <meshLambertMaterial color="#ffd94f" emissive="#ffc21a" emissiveIntensity={0.3} />
      </instancedMesh>
      <instancedMesh args={[shapes.cup, undefined, FLOWERS]} frustumCulled={false}>
        <meshLambertMaterial color="#ff9f2e" emissive="#ff8a00" emissiveIntensity={0.2} />
      </instancedMesh>
      <instancedMesh args={[shapes.stone, undefined, STONES]} frustumCulled={false}>
        <meshLambertMaterial />
      </instancedMesh>
    </group>
  )
}
