import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DoubleSide, Frustum, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, Sphere } from 'three'
import { scroll } from '../scroll.js'
import { clamp, random, shadeTexture, spring, useKit } from './kit.js'
import { Meadow } from './Meadow.jsx'
import { plantMeadow } from './flowerbeds.js'
import { alive, planted } from './planted.js'
import { SIGNS } from './trail.js'

// Narrow screens: what stands along her path is what stood in her photo (see Intro.jsx):
// birches, a meadow full of daffodils (Meadow.jsx) and the stone tower, in the page's pale
// colors. Near things slide past faster than far ones, which is what makes the camera moves
// read. The pieces come from assets/trail (see sources/trail/README.md) and are drawn as
// instances, to stay light on phones. Plants in the kit are 1 tall and stand on y = 0.
//
// place(s, side, out) gives the point at distance s along the path, `side` to her left.

const KINDS = ['A', 'B', 'C', 'D'] // the four birches
const BIRCHES = 130
const PEBBLES = 46
const TOWER_TALL = 1.55
const TOWER_FOOT = 0.77 // how far it reaches from its middle
const obj = new Object3D()
const view = new Frustum()
const lens = new Matrix4()
const around = new Sphere()

function matrixOf(x, z, wide, tall, ry = 0, rz = 0) {
  obj.position.set(x, 0, z)
  obj.rotation.set(0, ry, rz)
  obj.scale.set(wide, tall, wide)
  obj.updateMatrix()
  return obj.matrix.clone()
}

export function Grove({ place, from, to, tower, signs }) {
  const root = useRef(null)
  const parts = useRef({})
  const gl = useThree((s) => s.gl)
  const ready = useRef(false)
  const { shapes, maps } = useKit()
  const looks = useMemo(() => {
    const shade = shadeTexture()
    const flat = () => new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, toneMapped: false })
    return {
      bark: planted(new MeshLambertMaterial({ map: maps.bark, emissive: '#fff4e2', emissiveIntensity: 0.12 }), 0.006, true),
      leaf: planted(
        new MeshLambertMaterial({ map: maps.leaf, alphaTest: 0.5, side: DoubleSide, vertexColors: true, emissive: '#ffffff', emissiveMap: maps.leaf, emissiveIntensity: 0.28 }),
        0.006,
        true,
      ),
      pebble: planted(new MeshLambertMaterial({ vertexColors: true }), 0, false),
      stone: new MeshBasicMaterial({ map: maps.tower }), // its light is in the picture
      shade: planted(flat(), 0, false),
      treeShade: planted(flat(), 0, true),
    }
  }, [maps])
  const flat = useMemo(() => new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), [])
  useEffect(
    () => () => {
      looks.shade.map.dispose()
      Object.values(looks).forEach((m) => m.dispose())
    },
    [looks],
  )
  useEffect(() => () => flat.dispose(), [flat])

  const plan = useMemo(() => {
    const rnd = random(17)
    const p = { x: 0, z: 0, h: 0 }
    const spot = (s, side) => {
      place(s, side, p)
      return { x: p.x, z: p.z }
    }
    const base = spot(tower.s, tower.side)
    const free = (x, z, room) =>
      Math.hypot(base.x - x, base.z - z) > TOWER_FOOT + room / 2 && signs.every((q) => Math.hypot(q.x - x, q.z - z) > room)
    // a trunk right behind a signpost, as the camera sees it, would run into its post
    const behindSign = (x, z) =>
      signs.some((q) => {
        const [sin, cos] = [Math.sin(q.turn), Math.cos(q.turn)]
        return (x - q.x) * sin + (z - q.z) * cos < 0 && Math.abs((x - q.x) * cos - (z - q.z) * sin) < 0.22
      })
    // birches: straight and close together, like the wood in her photo, with a young one here
    // and there. Mostly on her left: the camera travels on her right, so there they start well
    // outside its path. Of a few spots, each takes the one with the most room around it.
    const birches = []
    for (let i = 0; i < BIRCHES; i++) {
      const right = i % 5 === 4
      let best = null
      for (let k = 0; k < 6; k++) {
        const s = from + ((i + rnd() * 2) / (BIRCHES + 1)) * (to - from)
        const q = spot(s, right ? -5.6 - rnd() * 2.4 : 1.75 + rnd() ** 1.3 * 4.6)
        const room = free(q.x, q.z, 0.5) && !behindSign(q.x, q.z) ? Math.min(9, ...birches.map((b) => Math.hypot(b.x - q.x, b.z - q.z))) : 0
        if (!best || room > best.room) best = { ...q, room }
      }
      const young = !right && i % 4 === 1
      const { x, z } = best
      const kind = Math.floor(rnd() * 4)
      const tall = young ? 1.5 + rnd() * 0.6 : 2.9 + rnd() * 1.2
      const wide = tall * (0.9 + rnd() * 0.25)
      const lean = (rnd() - 0.5) * 0.035
      birches.push({ x, z, kind, tall, matrix: matrixOf(x, z, wide, tall, rnd() * 6.28, lean), shade: matrixOf(x, z, wide * 0.19, 1) })
      rnd() // (one number to spare per tree: without it every tree would stand somewhere else)
    }
    const { bays, beds } = plantMeadow(place, from, to, free)
    const pebbles = Array.from({ length: PEBBLES }, (_, i) => {
      const q = spot(from + rnd() * (to - from), (i % 2 ? 1 : -1) * (0.52 + rnd() * 0.16))
      const size = 0.018 + rnd() * 0.028
      return matrixOf(q.x, q.z, size, size, rnd() * 6.28)
    })
    // the shade on the grass: under the thickest flowers, the signposts and the tower
    const shades = [
      ...beds.map((q) => matrixOf(q.x, q.z, q.size, 1)),
      ...signs.map((q, i) => matrixOf(q.x, q.z, SIGNS[i].big ? 0.26 : 0.2, 1)),
      matrixOf(base.x, base.z, 1.25, 1),
    ]
    const kinds = KINDS.map((_, kind) => birches.filter((b) => b.kind === kind).length)
    return { birches, bays, shades, pebbles, kinds, base }
  }, [place, from, to, tower, signs])

  // these never move (planted.js lets them grow)
  useLayoutEffect(() => {
    const { pebbles, shades, treeShades } = parts.current
    plan.pebbles.forEach((m, i) => pebbles.setMatrixAt(i, m))
    plan.shades.forEach((m, i) => shades.setMatrixAt(i, m))
    plan.birches.forEach((b, i) => treeShades.setMatrixAt(i, b.shade))
  }, [plan])

  // which trees are drawn: only those in the picture, with some room to spare around it
  const drawn = useRef('')
  const pickTrees = (group, camera) => {
    view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const seen = plan.birches.filter((b) => {
      group.localToWorld(around.center.set(b.x, b.tall / 2, b.z))
      around.radius = b.tall * 0.55 + 0.6
      return view.intersectsSphere(around)
    })
    const names = seen.map((b) => plan.birches.indexOf(b)).join()
    if (names === drawn.current) return
    drawn.current = names
    KINDS.forEach((_, kind) => {
      const trees = seen.filter((b) => b.kind === kind)
      for (const mesh of [parts.current[`bark${kind}`], parts.current[`leaf${kind}`]]) {
        trees.forEach((b, i) => mesh.setMatrixAt(i, b.matrix))
        mesh.count = trees.length
        mesh.instanceMatrix.needsUpdate = true
      }
    })
  }

  useFrame(({ clock, camera, scene }) => {
    const group = root.current
    if (!group) return
    // the materials and pictures get ready before she sets off, so the first scroll does not
    // stutter (the parent: the signposts beside this group as well)
    if (!ready.current) {
      ready.current = true
      gl.compile(group.parent, camera, scene)
      for (const map of Object.values(maps)) gl.initTexture(map)
    }
    group.visible = scroll.t > 0.05
    if (!group.visible) return
    alive.uWind.value = clock.elapsedTime
    alive.uShown.value = scroll.t
    alive.uFar.value = scene.fog?.far ?? 20
    pickTrees(group, camera)
    parts.current.tower.scale.setScalar(TOWER_TALL * spring(clamp((scroll.t - 0.21) / 0.35)) + 1e-5)
  })

  const many = (name, shape, look, count, order = 0) => (
    <instancedMesh
      key={name}
      ref={(el) => {
        parts.current[name] = el
      }}
      args={[shape, look, count]}
      frustumCulled={false}
      renderOrder={order}
    />
  )
  return (
    <group ref={root} visible={false}>
      {many('shades', flat, looks.shade, plan.shades.length, -4)}
      {many('treeShades', flat, looks.treeShade, BIRCHES, -4)}
      {KINDS.map((k, i) => many(`bark${i}`, shapes[`birch${k}_bark`], looks.bark, plan.kinds[i]))}
      {KINDS.map((k, i) => many(`leaf${i}`, shapes[`birch${k}_leaf`], looks.leaf, plan.kinds[i]))}
      <Meadow bays={plan.bays} sheet={maps.meadow} />
      {many('pebbles', shapes.pebble, looks.pebble, PEBBLES)}
      <mesh
        ref={(el) => {
          parts.current.tower = el
        }}
        geometry={shapes.tower}
        material={looks.stone}
        position={[plan.base.x, 0, plan.base.z]}
      />
    </group>
  )
}
