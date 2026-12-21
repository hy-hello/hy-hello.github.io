import { Component, Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { EffectComposer, DepthOfField } from '@react-three/postprocessing'
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { scroll } from './scroll.js'
import { Backdrop, backdropChoice, withGradient } from './Backdrops.jsx'

// v2 scene: the full-body character (draft 3) stands behind the page. Scrolling moves the
// camera around her like a film camera: front on the first screen, then through the
// experience section it circles slowly while sliding from the face down to the feet, then
// pulls back for the works cards. The model keeps its own colors and texture.
// Phones and tablets get a lighter scene, because Safari on iPhone closes a page that uses
// too much memory ("a problem repeatedly occurred"). They load a copy of the model with
// smaller textures (2048 color, 1024 normal and metal-roughness: about 34 MB of video memory
// instead of about 270 MB for the three 4096 textures), draw at most 1.5 pixels per CSS
// pixel, and skip the depth-of-field pass and its extra full-screen buffers
const LIGHT =
  window.matchMedia('(pointer: coarse)').matches || Math.min(window.screen.width, window.screen.height) < 768
const MODEL_URL = `${import.meta.env.BASE_URL}models/${LIGHT ? 'character-mobile.glb' : 'character.glb'}`
const FOV = 30
// light yellow gradient behind her, top to bottom (the page uses the same colors in index.css)
const BG_STOPS = ['#fffdf3', '#fff6d6', '#ffefbf']
const DEG = Math.PI / 180

// Camera keys, placed along the page by `t` (see scroll.js). The model is about 1.17 tall
// with its feet at y = 0 and faces +z.
//   y     height on the body the camera aims at (1.0 face, 0.8 chest, 0.55 waist, 0.3 knees, 0.06 feet)
//   az    angle around her, in degrees (0 = in front, negative = her right side)
//   d     distance from that point
//   lift  how much higher the camera is than the point (looks down when positive)
//   x     where she stands on screen, from -1 (left edge) to 1 (right edge). -0.5 is the
//         middle of the left half; -0.65 the middle of the left 35% pane next to the cards
//   blur  depth-of-field strength (0 = everything sharp)
//   ease  soften the start and end of the move into this key
const KEYS = [
  { t: 0, y: 0.8, az: 0, d: 2.3, lift: 0.04, x: 0, blur: 0 }, // first screen
  { t: 1, y: 1.0, az: -60, d: 0.62, lift: 0.03, x: -0.5, blur: 4, ease: true }, // face
  { t: 1.25, y: 0.8, az: -30, d: 0.86, lift: 0.06, x: -0.5, blur: 4 }, // shoulders and chest
  { t: 1.5, y: 0.56, az: 5, d: 0.92, lift: 0.08, x: -0.5, blur: 4 }, // waist and hands
  { t: 1.75, y: 0.3, az: 40, d: 0.9, lift: 0.14, x: -0.5, blur: 4 }, // knees
  { t: 2, y: 0.08, az: 70, d: 0.82, lift: 0.24, x: -0.5, blur: 4 }, // feet
  { t: 3, y: 0.6, az: 14, d: 2.9, lift: 0.12, x: -0.647, blur: 0, ease: true }, // works: whole figure
  { t: 4, y: 0.6, az: 26, d: 2.9, lift: 0.12, x: -0.647, blur: 0 }, // end of works
]
const FIELDS = ['y', 'az', 'd', 'lift', 'x', 'blur']

function keyAt(t, out) {
  let i = 0
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++
  const a = KEYS[i]
  const b = KEYS[i + 1]
  let f = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)))
  if (b.ease) f = f * f * (3 - 2 * f)
  for (const k of FIELDS) out[k] = a[k] + (b[k] - a[k]) * f
  return out
}

const UP = new Vector3(0, 1, 0)
const tmpDir = new Vector3()
const tmpRight = new Vector3()

// turn a key into a camera position, a point to look at and a point to keep in focus
function place(key, aspect, shot) {
  const az = key.az * DEG
  shot.focus.set(0, key.y, 0)
  shot.pos.set(Math.sin(az) * key.d, key.y + key.lift, Math.cos(az) * key.d)
  tmpDir.copy(shot.focus).sub(shot.pos).normalize()
  tmpRight.crossVectors(tmpDir, UP).normalize()
  // aiming to the right of her moves her to the left of the screen; this offset puts her
  // center at screen position x for the current window shape. Tall (phone) screens keep
  // her near the middle, since the text there sits on cards of its own.
  const x = aspect < 1 ? key.x * 0.15 : key.x
  const side = -x * Math.tan((FOV / 2) * DEG) * aspect
  shot.look.copy(shot.focus).addScaledVector(tmpRight, side * key.d)
  // keep the side of her that faces the camera sharp, not the middle of her body
  shot.focus.addScaledVector(tmpDir, -0.1)
  shot.blur = key.blur
  return shot
}

function Character({ still }) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder))
  const ref = useRef()
  useLayoutEffect(() => {
    gltf.scene.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false
    })
  }, [gltf])
  useFrame(({ clock }) => {
    if (still || !ref.current) return
    // a slow breath so the figure never looks frozen
    const s = clock.elapsedTime
    ref.current.rotation.y = Math.sin(s * 0.35) * 0.04
  })
  return (
    <group ref={ref}>
      <primitive object={gltf.scene} />
    </group>
  )
}

// the yellow gradient, drawn as the scene background
function Background() {
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 512
    const g = c.getContext('2d')
    const grad = g.createLinearGradient(0, 0, 0, 512)
    grad.addColorStop(0, BG_STOPS[0])
    grad.addColorStop(0.55, BG_STOPS[1])
    grad.addColorStop(1, BG_STOPS[2])
    g.fillStyle = grad
    g.fillRect(0, 0, 4, 512)
    const tex = new CanvasTexture(c)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [])
  return <primitive attach="background" object={texture} />
}

// a soft round shadow under her feet
function FloorShadow() {
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(62, 58, 82, 0.28)')
    grad.addColorStop(1, 'rgba(62, 58, 82, 0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    return new CanvasTexture(c)
  }, [])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
      <planeGeometry args={[0.5, 0.5]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  )
}

// working values for the camera, kept between frames (there is one scene per page)
const rig = {
  key: {},
  goal: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), blur: 0 },
  cur: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), blur: 0 },
  first: true,
}

function CameraRig({ still, dofRef }) {
  const { camera, size } = useThree()
  useFrame((_, dt) => {
    const { key, goal, cur } = rig
    keyAt(scroll.t, key)
    place(key, size.width / size.height, goal)
    if (rig.first || still) {
      cur.pos.copy(goal.pos)
      cur.look.copy(goal.look)
      cur.focus.copy(goal.focus)
      cur.blur = goal.blur
      rig.first = false
    } else {
      // follow the scroll with a little lag so every move glides
      const k = 1 - Math.exp(-dt * 3)
      cur.pos.lerp(goal.pos, k)
      cur.look.lerp(goal.look, k)
      cur.focus.lerp(goal.focus, k)
      cur.blur += (goal.blur - cur.blur) * k
    }
    camera.position.copy(cur.pos)
    camera.lookAt(cur.look)
    const dof = dofRef.current
    if (dof) {
      dof.bokehScale = cur.blur
      dof.target = cur.focus
    }
  })
  return null
}

class Optional extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function Scene3D() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const dofRef = useRef(null)
  const bg = backdropChoice()
  // the comparison page (bg-drafts.html) shows four small copies at once; draw those at 1x
  const embed = new URLSearchParams(window.location.search).has('embed')
  return (
    <Canvas dpr={embed ? 1 : [1, LIGHT ? 1.5 : 2]} camera={{ position: [0, 0.84, 2.3], fov: FOV, near: 0.01, far: 30 }}>
      {withGradient(bg) && <Background />}
      <Backdrop choice={bg} still={still} />
      <hemisphereLight args={['#ffffff', '#f6e2d0', 1.4]} />
      <directionalLight position={[1.2, 2.2, 2]} intensity={2.2} />
      <directionalLight position={[-1.5, 1.2, -1]} intensity={0.8} color="#f9cddb" />
      <FloorShadow />
      <Optional>
        <Suspense fallback={null}>
          <Character still={still} />
        </Suspense>
      </Optional>
      <CameraRig still={still} dofRef={dofRef} />
      {!LIGHT && (
        <EffectComposer multisampling={0}>
          <DepthOfField ref={dofRef} worldFocusRange={0.35} bokehScale={0} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
