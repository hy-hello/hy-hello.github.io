import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DoubleSide, Frustum, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, ShaderChunk, Sphere, Vector3 } from 'three'
import { scroll } from './scroll.js'
import { clamp, random, shadeTexture, spring, useKit } from './kit.js'

// Narrow screens: what stands along her path is what stood in her photo (see Intro.jsx):
// birches, a meadow full of daffodils and the stone tower, in the page's pale colors. Near
// things slide past faster than far ones, which is what makes the camera moves read. The
// pieces come from assets/models/road-kit (see its README) and are drawn as instances, to
// stay light on phones. Plants in the kit are 1 tall and stand on y = 0.
//
// place(s, side, out) gives the point at distance s along the path, `side` to her left.

const KINDS = ['A', 'B', 'C', 'D'] // the four birches
const BIRCHES = 130
const FLOWERS = 4200
const BEDS = 230
const TUFTS = 2500
// the meadow is planted in stretches of about this length, and only those in the picture are
// drawn
const BAY = 5.2
// until here along the path the camera is close by, so the daffodils beside it and on the
// camera's side are finer ones
const CLOSE_UP = 6.5
// the small flowers between the daffodils
const PETALS = ['#ffffff', '#ffffff', '#ffcfe0', '#ff9fc3', '#e2d2ff'].map((c) => new Color(c).multiplyScalar(1.25))
const PEBBLES = 46
const TOWER_TALL = 1.55
const TOWER_FOOT = 0.77 // how far it reaches from its middle
const obj = new Object3D()
const eye = new Vector3()
const her = new Vector3()
const view = new Frustum()
const lens = new Matrix4()
const around = new Sphere()
// shared by every swaying material
const wind = { value: 0 }
const meadow = { uShown: { value: 0 }, uFar: { value: 20 } }

// A light wind bends a plant by the square of the height, so its foot stays put. Leaves and
// petals are lit by the direction set in the model whichever side shows, or the back of
// every other leaf would turn dark. planted: things that never move from their place. They come
// up, thin out in the distance and make way for the lens here, on the graphics card, because
// there are too many of them to place again every frame. A color given to a flower is for its
// white petals only.
function sway(material, bend, planted) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uWind: wind, uBend: { value: bend } }, planted ? meadow : null)
    shader.vertexShader =
      `uniform float uWind;\nuniform float uBend;\n${planted ? 'uniform float uShown;\nuniform float uFar;\n' : ''}` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 foot = instanceMatrix[3].xyz;
        float gust = sin(uWind * 1.3 + foot.x * 1.1 + foot.z * 0.7) + 0.5 * sin(uWind * 2.9 + foot.x * 2.3);
        transformed.x += gust * uBend * position.y * position.y;
        ${
          planted
            ? `float late = fract(sin(dot(foot.xz, vec2(12.99, 78.23))) * 437.6);
        float up = clamp((uShown - 0.06 - late * 0.3) / 0.35, 0.0, 1.0) - 1.0;
        float off = distance((modelMatrix * vec4(foot, 1.0)).xz, cameraPosition.xz);
        transformed *= max(0.0, 1.0 + 2.2 * up * up * up + 1.2 * up * up) * smoothstep(0.5, 1.3, off) * (1.0 - smoothstep(uFar * 0.55, uFar, off));` // (spring in kit.js)
            : ''
        }`,
      ).replace(
        '#include <color_vertex>',
        ShaderChunk.color_vertex.replace('*= instanceColor.rgb', '*= mix(vec3(1.0), instanceColor.rgb, step(0.6, color.b))'),
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
    )
  }
  material.customProgramCacheKey = () => `sway-${planted ? 'planted' : 'tree'}`
  return material
}

function put(mesh, i, x, y, z, sx, sy, sz, ry = 0, rz = 0) {
  obj.position.set(x, y, z)
  obj.rotation.set(0, ry, rz)
  obj.scale.set(sx + 1e-5, sy + 1e-5, sz + 1e-5)
  obj.updateMatrix()
  mesh.setMatrixAt(i, obj.matrix)
}

// How thick the flowers stand, 0 to 1, at distance s along the path and `side` to her left:
// thickest along the boardwalk, then in drifts with grass showing between them. On her right,
// where the camera is, they keep to the edge.
function thick(s, side) {
  const away = Math.abs(side) - 0.56
  const drift = 0.5 + 0.5 * Math.sin(s * 1.15 + side * 1.9) * Math.sin(s * 0.62 - side * 1.3 + 2)
  const edge = Math.exp(-((away / 0.42) ** 2))
  const field = (0.16 + 0.84 * clamp(drift * 2.1 - 0.5)) * (1 - clamp((away - (side > 0 ? 2.6 : 1.5)) / 1.4))
  return Math.max(edge * (0.45 + 0.55 * drift), field)
}

// Everything that grows in the meadow, sorted into bays (see BAY). Each has the point in its
// middle and a list of plants for each shape in the kit. free(x, z, room): whether nothing
// else stands there.
function plantMeadow(place, from, to, free) {
  const rnd = random(17)
  const p = { x: 0, z: 0, h: 0 }
  const count = Math.ceil((to - from) / BAY)
  const long = (to - from) / count
  const bays = Array.from({ length: count }, (_, i) => {
    place(from + (i + 0.5) * long, 0, p)
    return { x: p.x, z: p.z, plants: {} }
  })
  const add = (shape, s, side, plant) => {
    place(s, side, p)
    const { plants } = bays[Math.min(count - 1, Math.floor((s - from) / long))]
    ;(plants[shape] ??= []).push({ x: p.x, z: p.z, lean: 0, ...plant })
  }
  // tries spots until enough of them fall where flowers grow
  const sow = (many, reach, room, each) => {
    for (let left = many, k = 0; left > 0 && k < many * 40; k++) {
      const s = from + rnd() * (to - from)
      const side = (k % 5 < 3 ? 1 : -1) * (0.56 + rnd() ** 1.5 * reach)
      if (rnd() > thick(s, side)) continue
      place(s, side, p)
      if (!free(p.x, p.z, room)) continue
      each(s, side, p.h)
      left--
    }
  }
  sow(FLOWERS, 4, 0.16, (s, side, h) => {
    // each drift has its own kind, with a few strays in it
    const hue = Math.sin(s * 0.83 + side * 1.4 + 1) + Math.sin(s * 0.37 - side * 0.9) + (rnd() - 0.5) * 1.1
    // most of them look toward the camera's side of the path; where that camera is far away and
    // the picture is cut off below her feet, those in front of her stay low
    const turn = h - 1.3 + (rnd() - 0.5) * 2.4 - Math.PI / 2
    const low = side > 0 ? 1 : s < CLOSE_UP ? 0.85 : 0.62
    if (rnd() < 0.3) add('wildflower', s, side, { tall: (0.07 + rnd() * 0.05) * (0.5 + low / 2), turn, color: PETALS[Math.floor(rnd() * PETALS.length)] })
    else add(`daffodil_${hue > -0.25 ? 'yellow' : 'pale'}${s < CLOSE_UP && side < 1.5 ? '' : '_far'}`, s, side, { tall: (0.15 + rnd() * 0.09) * low, turn, lean: (rnd() - 0.5) * 0.25 })
  })
  // the shade under the thickest of them
  sow(BEDS, 3.2, 0, (s, side) => {
    if (thick(s, side) > 0.5) add('shade', s, side, { tall: 0.22 + rnd() * 0.2, turn: 0 })
  })
  // grass: thick along the path, thinner away from it
  for (let i = 0; i < TUFTS; i++) {
    const side = (i % 2 ? 1 : -1) * (0.5 + rnd() ** 2.2 * 3.4)
    add('grass', from + rnd() * (to - from), side, { tall: 0.07 + rnd() * 0.08, turn: rnd() * 6.28 })
  }
  return bays
}

// The haze hides more of a bay the further away it is, so fewer plants are drawn there: the
// first ones of each list, which are spread over the whole bay.
function thin(group, plants, share) {
  for (const mesh of group.children) mesh.count = Math.ceil(plants[mesh.name].length * share)
}

// one bay: planted once, and left out of the picture when the camera looks elsewhere
function Bay({ x, z, plants, shapes, looks, flat }) {
  const root = useRef(null)
  useLayoutEffect(() => {
    for (const mesh of root.current.children) {
      plants[mesh.name].forEach((q, i) => {
        put(mesh, i, q.x, 0, q.z, q.tall, q.tall, q.tall, q.turn, q.lean)
        if (q.color) mesh.setColorAt(i, q.color)
      })
      mesh.computeBoundingSphere()
    }
  }, [plants])
  useFrame(({ camera }) => {
    const group = root.current
    const off = group.parent.localToWorld(eye.set(x, 0, z)).distanceTo(camera.position)
    const far = meadow.uFar.value
    group.visible = off < far + BAY
    thin(group, plants, 1 - 0.7 * clamp((off - far * 0.5) / (far * 0.4)))
  })
  return (
    <group ref={root}>
      {Object.entries(plants).map(([name, list]) => {
        const shade = name === 'shade'
        const look = shade ? looks.bed : name === 'grass' ? looks.grass : looks.flower
        return <instancedMesh key={name} name={name} args={[shade ? flat : shapes[name], look, list.length]} renderOrder={shade ? -4 : 0} />
      })}
    </group>
  )
}

export function Grove({ place, from, to, tower, signs }) {
  const root = useRef(null)
  const parts = useRef({})
  const gl = useThree((s) => s.gl)
  const ready = useRef(false)
  const { shapes, maps } = useKit()
  const looks = useMemo(() => {
    const shade = shadeTexture()
    return {
      bark: sway(new MeshLambertMaterial({ map: maps.bark, emissive: '#fff4e2', emissiveIntensity: 0.12 }), 0.006),
      leaf: sway(
        new MeshLambertMaterial({ map: maps.leaf, alphaTest: 0.5, side: DoubleSide, vertexColors: true, emissive: '#ffffff', emissiveMap: maps.leaf, emissiveIntensity: 0.28 }),
        0.006,
      ),
      flower: sway(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 0.045, true),
      // its root has the meadow's own color, so it takes no light, like the meadow
      grass: sway(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), 0.09, true),
      pebble: sway(new MeshLambertMaterial({ vertexColors: true }), 0, true),
      stone: new MeshLambertMaterial({ vertexColors: true }),
      bed: sway(new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, toneMapped: false }), 0, true),
      shade: new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, toneMapped: false }),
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
      birches.push({
        x: best.x,
        z: best.z,
        kind: Math.floor(rnd() * 4),
        tall: young ? 1.5 + rnd() * 0.6 : 2.9 + rnd() * 1.2,
        wide: 0.9 + rnd() * 0.25,
        lean: (rnd() - 0.5) * 0.035,
        turn: rnd() * 6.28,
        late: rnd(),
      })
    }
    const bays = plantMeadow(place, from, to, free)
    const pebbles = Array.from({ length: PEBBLES }, (_, i) => ({
      ...spot(from + rnd() * (to - from), (i % 2 ? 1 : -1) * (0.52 + rnd() * 0.16)),
      size: 0.018 + rnd() * 0.028,
      turn: rnd() * 6.28,
    }))
    const kinds = KINDS.map((_, kind) => birches.filter((b) => b.kind === kind).length)
    return { birches, bays, pebbles, kinds, base }
  }, [place, from, to, tower, signs])

  // the pebbles never move
  useLayoutEffect(() => {
    const { pebbles } = parts.current
    plan.pebbles.forEach((q, i) => put(pebbles, i, q.x, 0, q.z, q.size, q.size, q.size, q.turn))
  }, [plan])

  useFrame(({ clock, camera, scene }) => {
    const group = root.current
    if (!group) return
    // the materials get ready before she sets off, so the first scroll does not stutter
    // (the parent: the signposts beside this group as well)
    if (!ready.current) {
      ready.current = true
      gl.compile(group.parent, camera, scene)
    }
    // the wood comes up around her as she sets off
    const grown = (late) => {
      const f = clamp((scroll.t - 0.06 - late * 0.3) / 0.35)
      return f <= 0 ? 0 : spring(f)
    }
    group.visible = scroll.t > 0.05
    if (!group.visible) return
    wind.value = clock.elapsedTime
    meadow.uShown.value = scroll.t
    meadow.uFar.value = scene.fog?.far ?? 20
    const m = parts.current
    group.worldToLocal(eye.copy(camera.position))
    group.worldToLocal(her.set(0, 0, 0))
    const span = Math.hypot(eye.x - her.x, eye.z - her.z)
    const ux = (eye.x - her.x) / span
    const uz = (eye.z - her.z) / span
    // a tree gets out of the way when it is about to brush the lens or would stand between the
    // camera and her
    const clear = (o) => {
      const near = clamp((Math.hypot(o.x - eye.x, o.z - eye.z) - 0.6) / 0.7)
      const ahead = (o.x - her.x) * ux + (o.z - her.z) * uz
      if (ahead < 0.3 || ahead > span) return near
      const beside = Math.abs((o.x - her.x) * uz - (o.z - her.z) * ux)
      return near * clamp((beside - 1.1) / 0.6)
    }
    // only the trees in the picture are drawn (with some room to spare around it)
    view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const drawn = [0, 0, 0, 0]
    plan.birches.forEach((b, i) => {
      const g = grown(b.late) * clear(b)
      const w = b.tall * b.wide * g
      put(m.shades, i, b.x, 0.001, b.z, w * 0.19, 1, w * 0.19)
      group.localToWorld(around.center.set(b.x, b.tall / 2, b.z))
      around.radius = b.tall * 0.55 + 0.6
      if (g <= 0 || !view.intersectsSphere(around)) return
      const at = drawn[b.kind]++
      put(m[`bark${b.kind}`], at, b.x, 0, b.z, w, b.tall * g, w, b.turn, b.lean)
      put(m[`leaf${b.kind}`], at, b.x, 0, b.z, w, b.tall * g, w, b.turn, b.lean)
    })
    drawn.forEach((n, kind) => {
      m[`bark${kind}`].count = m[`leaf${kind}`].count = n
    })
    const pile = grown(0.5)
    m.tower.scale.setScalar(TOWER_TALL * pile + 1e-5)
    put(m.shades, BIRCHES, plan.base.x, 0.001, plan.base.z, 1.25 * pile, 1, 1.25 * pile)
    for (const mesh of Object.values(m)) if (mesh?.isInstancedMesh && mesh !== m.pebbles) mesh.instanceMatrix.needsUpdate = true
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
      {many('shades', flat, looks.shade, BIRCHES + 1, -4)}
      {KINDS.map((k, i) => many(`bark${i}`, shapes[`birch${k}_bark`], looks.bark, plan.kinds[i]))}
      {KINDS.map((k, i) => many(`leaf${i}`, shapes[`birch${k}_leaf`], looks.leaf, plan.kinds[i]))}
      {plan.bays.map((bay, i) => (
        <Bay key={i} {...bay} shapes={shapes} looks={looks} flat={flat} />
      ))}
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
