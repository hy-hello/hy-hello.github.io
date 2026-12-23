import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { CanvasTexture, DoubleSide, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, ShaderChunk, SRGBColorSpace, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { scroll } from './scroll.js'
import KIT_URL from '../assets/models/road-kit/road-kit.glb?url'

// Narrow screens: what stands along her path is what stood in her photo (see Intro.jsx):
// birches, daffodils and the stone tower, in the page's pale colors. Near things slide past
// faster than far ones, which is what makes the camera moves read. The pieces come from
// assets/models/road-kit (see its README) and are drawn as instances, to stay light on
// phones. Plants in the kit are 1 tall and stand on y = 0.
//
// place(s, side, out) gives the point at distance s along the path, `side` to her left.

const KINDS = ['A', 'B', 'C', 'D'] // the four birches
const BIRCHES = 34
const CLUMPS = 34
const PER_CLUMP = 5
const FLOWERS = CLUMPS * PER_CLUMP
const TUFTS = 2200
const PEBBLES = 46
const TOWER_TALL = 1.55
const obj = new Object3D()
const eye = new Vector3()
const her = new Vector3()
const clamp = (x) => Math.min(1, Math.max(0, x))
// grows a little past full size, then settles
const spring = (f) => 1 + 2.2 * (f - 1) ** 3 + 1.2 * (f - 1) ** 2

function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// a soft patch of shade, darkest where the thing touches the ground
function shadeTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(84, 96, 52, 0.55)')
  grad.addColorStop(0.16, 'rgba(96, 110, 60, 0.32)')
  grad.addColorStop(0.6, 'rgba(110, 126, 70, 0.13)')
  grad.addColorStop(1, 'rgba(110, 126, 70, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

// shared by every swaying material
const wind = { value: 0 }
const grass = { uGrow: { value: 0 }, uFar: { value: 20 } }

// A light wind bends a plant by the square of the height, so its foot stays put. Leaves and
// petals are lit by the direction set in the model whichever side shows, or the back of
// every other leaf would turn dark. blades: grass also grows and thins out here, on the
// graphics card, because there is too much of it to place again every frame.
function sway(material, bend, blades) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uWind: wind, uBend: { value: bend } }, blades ? grass : null)
    shader.vertexShader =
      `uniform float uWind;\nuniform float uBend;\n${blades ? 'uniform float uGrow;\nuniform float uFar;\n' : ''}` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 foot = instanceMatrix[3].xyz;
        float gust = sin(uWind * 1.3 + foot.x * 1.1 + foot.z * 0.7) + 0.5 * sin(uWind * 2.9 + foot.x * 2.3);
        transformed.x += gust * uBend * position.y * position.y;
        ${
          blades
            ? `float off = distance((modelMatrix * vec4(foot, 1.0)).xz, cameraPosition.xz);
        transformed *= uGrow * smoothstep(0.5, 1.3, off) * (1.0 - smoothstep(uFar * 0.55, uFar, off));`
            : ''
        }`,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
    )
  }
  material.customProgramCacheKey = () => `sway-${blades ? 'blades' : 'plant'}`
  return material
}

export function Grove({ place, from, to, tower }) {
  const root = useRef(null)
  const parts = useRef({})
  const gl = useThree((s) => s.gl)
  const ready = useRef(false)
  const kit = useLoader(GLTFLoader, KIT_URL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder))
  const shapes = useMemo(() => {
    const out = {}
    kit.scene.traverse((o) => {
      if (o.isMesh) out[o.name] = o.geometry
    })
    return out
  }, [kit])
  const looks = useMemo(() => {
    const map = (name) => kit.scene.getObjectByName(name).material.map
    const leaf = map('birchA_leaf')
    return {
      bark: sway(new MeshLambertMaterial({ map: map('birchA_bark'), emissive: '#fff4e2', emissiveIntensity: 0.12 }), 0.006),
      leaf: sway(
        new MeshLambertMaterial({ map: leaf, alphaTest: 0.5, side: DoubleSide, vertexColors: true, emissive: '#ffffff', emissiveMap: leaf, emissiveIntensity: 0.28 }),
        0.006,
      ),
      flower: sway(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 0.045),
      // its root has the meadow's own color, so it takes no light, like the meadow
      grass: sway(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), 0.09, true),
      stone: new MeshLambertMaterial({ vertexColors: true }),
      shade: new MeshBasicMaterial({ map: shadeTexture(), transparent: true, depthWrite: false, toneMapped: false }),
    }
  }, [kit])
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
    // birches: mostly on her left. The camera travels on her right, so there they start
    // well outside its path
    const birches = Array.from({ length: BIRCHES }, (_, i) => {
      const s = from + ((i + rnd() * 0.7) / BIRCHES) * (to - from)
      const right = i % 4 === 3
      return {
        ...spot(s, right ? -5.6 - rnd() * 2 : 1.85 + rnd() * 3),
        kind: Math.floor(rnd() * 4),
        tall: 2.7 + rnd() * 1.1,
        wide: 0.9 + rnd() * 0.25,
        lean: (rnd() - 0.5) * 0.1,
        turn: rnd() * 6.28,
        late: rnd(),
      }
    })
    // daffodils: in clumps along both edges of the path, some clumps of the pale kind
    const clumps = Array.from({ length: CLUMPS }, (_, i) => ({
      ...spot(from + 3 + ((i * 0.618) % 1) * (to - from - 3), (i % 2 ? 1 : -1) * (0.68 + rnd() * 0.3)),
      late: rnd(),
      pale: i % 3 === 2,
    }))
    const flowers = Array.from({ length: FLOWERS }, (_, i) => {
      const c = clumps[Math.floor(i / PER_CLUMP)]
      const a = (i % PER_CLUMP) * 2.4 + rnd()
      const r = 0.035 + rnd() * 0.09
      return { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, pale: c.pale, tall: 0.15 + rnd() * 0.09, lean: (rnd() - 0.5) * 0.25, turn: a + rnd() * 1.5, late: c.late }
    })
    // grass: thick along the path, thinner away from it
    const tufts = Array.from({ length: TUFTS }, (_, i) => {
      const side = (i % 2 ? 1 : -1) * (0.5 + rnd() ** 2.2 * 3.4)
      return { ...spot(from + rnd() * (to - from), side), tall: 0.07 + rnd() * 0.08, turn: rnd() * 6.28 }
    })
    const pebbles = Array.from({ length: PEBBLES }, (_, i) => ({
      ...spot(from + rnd() * (to - from), (i % 2 ? 1 : -1) * (0.52 + rnd() * 0.16)),
      size: 0.018 + rnd() * 0.028,
      turn: rnd() * 6.28,
    }))
    // which copy of its own kind each one is
    const kinds = [0, 0, 0, 0]
    for (const b of birches) b.at = kinds[b.kind]++
    const colors = { yellow: 0, pale: 0 }
    for (const f of flowers) f.at = f.pale ? colors.pale++ : colors.yellow++
    return { birches, clumps, flowers, tufts, pebbles, kinds, colors, base: spot(tower.s, tower.side) }
  }, [place, from, to, tower])

  const put = (mesh, i, x, y, z, sx, sy, sz, ry = 0, rz = 0) => {
    obj.position.set(x, y, z)
    obj.rotation.set(0, ry, rz)
    obj.scale.set(sx + 1e-5, sy + 1e-5, sz + 1e-5)
    obj.updateMatrix()
    mesh.setMatrixAt(i, obj.matrix)
  }

  // the grass is placed once
  useEffect(() => {
    const { tufts } = parts.current
    plan.tufts.forEach((t, i) => put(tufts, i, t.x, 0, t.z, t.tall, t.tall, t.tall, t.turn))
    tufts.instanceMatrix.needsUpdate = true
  }, [plan])

  useFrame(({ clock, camera, scene }) => {
    const group = root.current
    if (!group) return
    // the materials get ready before she sets off, so the first scroll does not stutter
    if (!ready.current) {
      ready.current = true
      gl.compile(group, camera, scene)
    }
    // the wood comes up around her as she sets off
    const grown = (late) => {
      const f = clamp((scroll.t - 0.06 - late * 0.3) / 0.35)
      return f <= 0 ? 0 : spring(f)
    }
    group.visible = scroll.t > 0.05
    if (!group.visible) return
    wind.value = clock.elapsedTime
    grass.uGrow.value = grown(0.2)
    grass.uFar.value = scene.fog?.far ?? 20
    const m = parts.current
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
    plan.birches.forEach((b, i) => {
      const g = grown(b.late) * clear(b, true)
      const w = b.tall * b.wide * g
      put(m[`bark${b.kind}`], b.at, b.x, 0, b.z, w, b.tall * g, w, b.turn, b.lean)
      put(m[`leaf${b.kind}`], b.at, b.x, 0, b.z, w, b.tall * g, w, b.turn, b.lean)
      put(m.shades, i, b.x, 0.001, b.z, w * 0.19, 1, w * 0.19)
    })
    plan.clumps.forEach((c, i) => {
      const r = 0.24 * grown(c.late) * clear(c)
      put(m.shades, BIRCHES + i, c.x, 0.001, c.z, r, 1, r)
    })
    plan.flowers.forEach((f) => {
      const g = f.tall * grown(f.late) * clear(f)
      put(f.pale ? m.pale : m.yellow, f.at, f.x, 0, f.z, g, g, g, f.turn, f.lean)
    })
    const pile = grown(0.5)
    plan.pebbles.forEach((q, i) => put(m.pebbles, i, q.x, 0, q.z, q.size * pile, q.size * pile, q.size * pile, q.turn))
    m.tower.scale.setScalar(TOWER_TALL * pile + 1e-5)
    put(m.shades, BIRCHES + CLUMPS, plan.base.x, 0.001, plan.base.z, 1.25 * pile, 1, 1.25 * pile)
    for (const mesh of Object.values(m)) if (mesh?.isInstancedMesh && mesh !== m.tufts) mesh.instanceMatrix.needsUpdate = true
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
      {many('shades', flat, looks.shade, BIRCHES + CLUMPS + 1, -4)}
      {KINDS.map((k, i) => many(`bark${i}`, shapes[`birch${k}_bark`], looks.bark, plan.kinds[i]))}
      {KINDS.map((k, i) => many(`leaf${i}`, shapes[`birch${k}_leaf`], looks.leaf, plan.kinds[i]))}
      {many('yellow', shapes.daffodil_yellow, looks.flower, plan.colors.yellow)}
      {many('pale', shapes.daffodil_pale, looks.flower, plan.colors.pale)}
      {many('tufts', shapes.grass, looks.grass, TUFTS)}
      {many('pebbles', shapes.pebble, looks.stone, PEBBLES)}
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
