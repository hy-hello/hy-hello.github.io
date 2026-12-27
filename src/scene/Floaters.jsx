import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CapsuleGeometry, MeshPhysicalMaterial, PMREMGenerator, SphereGeometry, TorusGeometry } from 'three'
import { scroll } from '../scroll.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

// Background: glossy pastel spheres, rings and pills float around her at different depths,
// over the light yellow gradient. This is draft 3 of the v3 background drafts, chosen on
// 2026-12-22 (all four drafts are kept under the tag v3-bg-drafts). On large screens, shapes
// close to the camera melt into soft bokeh while the experience section is blurred.
// They keep floating with "reduce motion" on, like everything else on the page.
const NARROW = window.matchMedia('(max-width: 899px)')
const SHAPE_COLORS = ['#f7a8c4', '#ffd45e', '#a9e3c9', '#c4b5f5', '#ffb994', '#ffffff']

export function Floaters() {
  const group = useRef()
  const { gl } = useThree()
  // a soft studio reflection for the shapes only (the character keeps her own lighting)
  const env = useMemo(() => {
    const pm = new PMREMGenerator(gl)
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()
    return tex
  }, [gl])
  // three shapes and six colors, shared by all 30 pieces to keep phones light
  const shapes = useMemo(
    () => [new SphereGeometry(0.1, 32, 16), new TorusGeometry(0.09, 0.034, 20, 48), new CapsuleGeometry(0.045, 0.1, 8, 20)],
    [],
  )
  const looks = useMemo(
    () =>
      SHAPE_COLORS.map(
        (color) =>
          new MeshPhysicalMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.1,
            roughness: 0.22,
            clearcoat: 1,
            clearcoatRoughness: 0.12,
            envMap: env,
            envMapIntensity: 0.75,
          }),
      ),
    [env],
  )
  useEffect(() => () => env.dispose(), [env])
  useEffect(() => () => shapes.forEach((g) => g.dispose()), [shapes])
  useEffect(() => () => looks.forEach((m) => m.dispose()), [looks])
  const items = useMemo(() => {
    let seed = 11
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const out = []
    for (let i = 0; i < 30; i++) {
      // spread evenly around her (golden angle), each at its own height
      const az = i * 2.39996 + 0.4
      // the camera works in front of her (from -60 to 70 degrees), so shapes there stay far
      const front = Math.cos(az) > 0.25
      const r = front ? 3.6 + rnd() * 1.2 : 1.5 + rnd() * 2.6
      out.push({
        pos: [Math.sin(az) * r, -0.15 + ((i * 0.618) % 1) * 2.1, Math.cos(az) * r],
        kind: i % 3,
        scale: 0.55 + rnd() * 0.6,
        look: i % SHAPE_COLORS.length,
        rot: [rnd() * 6, rnd() * 6, rnd() * 6],
        speed: 0.4 + rnd() * 0.5,
        phase: rnd() * 6.28,
      })
    }
    return out
  }, [])
  useFrame(({ clock, camera }, dt) => {
    if (!group.current) return
    const s = clock.elapsedTime
    // narrow screens: the camera films her from all sides along the road, so shapes between
    // it and her draw back (after the first screen, whose framing they were placed for)
    const far = Math.hypot(camera.position.x, camera.position.z) || 1
    const road = NARROW.matches ? Math.min(1, Math.max(0, (scroll.t - 0.1) / 0.4)) : 0
    group.current.children.forEach((m, i) => {
      const it = items[i]
      m.position.y = it.pos[1] + Math.sin(s * it.speed + it.phase) * 0.06
      const front = (it.pos[0] * camera.position.x + it.pos[2] * camera.position.z) / (far * Math.hypot(it.pos[0], it.pos[2]))
      const size = 1 - road * Math.min(1, Math.max(0, (front - 0.2) / 0.4))
      m.visible = size > 0
      m.scale.setScalar(it.scale * size + 1e-4)
      m.rotation.x += dt * 0.15 * it.speed
      m.rotation.y += dt * 0.2 * it.speed
    })
  })
  // renderOrder: before the opening's print, which is drawn without depth (Intro.jsx)
  return (
    <group ref={group}>
      {items.map((it, i) => (
        <mesh key={i} renderOrder={-10} position={it.pos} rotation={it.rot} scale={it.scale} geometry={shapes[it.kind]} material={looks[it.look]} />
      ))}
    </group>
  )
}
