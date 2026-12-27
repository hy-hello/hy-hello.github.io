import { Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { EffectComposer, DepthOfField } from '@react-three/postprocessing'
import { AnimationMixer, CanvasTexture, SRGBColorSpace, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { scroll } from '../scroll.js'
import { Floaters } from './Floaters.jsx'
import { Road, RoadFog } from '../trail/Road.jsx'
import { Optional } from '../Optional.jsx'
import { AZ, reading } from '../trail/trail.js'
import { IntroClock, Petals, Picture } from '../intro/Intro.jsx'
import { intro, throughPicture } from '../intro/introState.js'
import CREAM_URL from '../../assets/character/cream.glb?url'
import CREAM_MOBILE_URL from '../../assets/character/cream-mobile.glb?url'

// v5 scene: the full-body character "Cream" (no bag, the C1 model: assets/character/cream.glb) stands behind the page. Scrolling moves
// the camera around her like a film camera: front on the first screen, then through the
// experience section it circles slowly while sliding from the face down to the feet, then
// pulls back for the works cards, where she starts walking in place. The model keeps its own
// colors and texture.
// Phones and tablets get a lighter scene, because Safari on iPhone closes a page that uses
// too much memory ("a problem repeatedly occurred"). They load a copy of the model with
// smaller textures (2048 color, 1024 normal and metal-roughness: about 34 MB of video memory
// instead of about 134 MB), draw at most 1.5 pixels per CSS pixel, and skip the
// depth-of-field pass and its extra full-screen buffers
const LIGHT =
  window.matchMedia('(pointer: coarse)').matches || Math.min(window.screen.width, window.screen.height) < 768
const MODEL_URL = LIGHT ? CREAM_MOBILE_URL : CREAM_URL
const FOV = 30
// Cream is 1.65 tall; the camera keys below were set for a 1.17-tall figure, so she is drawn
// at that height
const MODEL_SCALE = 1.17 / 1.65
// wide screens: she walks from the moment the works cards start sliding in (scroll t 2 → 3,
// see scroll.js). Once the page is scrolled to the very end she keeps walking for STOP_AFTER seconds, then
// stops and stands still; scrolling back up sets her walking again
const WALK_FROM = 2.15
const WALK_FULL = 2.6
const END_T = 3.99
const STOP_AFTER = 10
// narrow screens: past the first screen she never stands still. Her feet keep the speed of the
// path under them, so they do not slide; scrolling back up plays her walk backwards, like a
// film rewound. When the page rests, or moves very slowly, she walks on the spot, and on a
// fast swipe the path outruns her (CADENCE). STEP_SPEED is a property of the model, not a
// setting: how far one second of the Walk clip pushes the ground back, at MODEL_SCALE
const STEP_SPEED = 0.63
const CADENCE = [0.85, 2.6] // slowest (on the spot) and fastest playback of the clip
// the moment of the walk (seconds) she holds while jumping out of the picture: a long stride
const STRIDE = 0.25
// over the works section she turns to face the camera
const FACE_FROM = 2.5
const FACE_FULL = 3.0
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
//   split narrow screens only: 1 = the card pane covers the bottom of the screen, so she is
//         pulled back and shown whole in the middle of the part above it
//   ease  soften the start and end of the move into this key
const KEYS_WIDE = [
  { t: 0, y: 0.8, az: 0, d: 2.3, lift: 0.04, x: 0, blur: 0, split: 0, close: 0 }, // first screen
  { t: 1, y: 1.0, az: -60, d: 0.62, lift: 0.03, x: -0.5, blur: 4, split: 0, close: 1, ease: true }, // face
  { t: 1.25, y: 0.8, az: -30, d: 0.86, lift: 0.06, x: -0.5, blur: 4, split: 0, close: 1 }, // shoulders and chest
  { t: 1.5, y: 0.56, az: 5, d: 0.92, lift: 0.08, x: -0.5, blur: 4, split: 0, close: 1 }, // waist and hands
  { t: 1.75, y: 0.3, az: 40, d: 0.9, lift: 0.14, x: -0.5, blur: 4, split: 0, close: 1 }, // knees
  { t: 2, y: 0.08, az: 70, d: 0.82, lift: 0.24, x: -0.5, blur: 4, split: 0, close: 1 }, // feet
  { t: 3, y: 0.6, az: 14, d: 2.9, lift: 0.12, x: -0.647, blur: 0, split: 1, close: 0, ease: true }, // works: whole figure
  { t: 4, y: 0.6, az: 26, d: 2.9, lift: 0.12, x: -0.647, blur: 0, split: 1, close: 0 }, // end of works
]
// Narrow screens show every section in the card pane, so the camera does no close-ups there:
// it films her walk along the road (Road.jsx, Grove.jsx), one shot per part of the page. She
// holds her place in the picture and the world moves around her; the camera stays on her
// right all the way, so she always walks the same way across the screen.
//   0 → 0.75  swings round behind her: the whole road ahead, with its signposts
//   → 1.35    comes down beside her: a low tracking shot, flowers sliding past in front
//   → 2       rises ahead of her as the first signpost arrives
//   experience  walks along with her, drifting from ahead of her to beside her
//   work        a little behind her, looking where she is going
//   interests   from higher up, the bends of the path around her
//   contact     comes round to meet her face to face, closer than any shot before
// Two more values here:
//   off   where she stands across the screen, -1 to 1 (room is left on the side she walks to)
//   fill  how tall she is in the strip above the pane, as a share of its height
// Along the jobs it moves at the pace of the reading, one key per job, so that every
// signpost (trail.js) is seen from the side it faces.
function narrowKeys({ jobs, parts: [a, b, c] }) {
  const strip = { x: 0, blur: 0, split: 1, close: 0, ease: true }
  const open = { x: 0, blur: 0, split: 0, close: 0, fill: 0.8, ease: true }
  const last = Math.max(1, jobs.length - 1)
  return [
    { ...KEYS_WIDE[0], off: 0, fill: 0.8 },
    { ...open, t: 0.75, y: 0.72, az: -157, d: 4.6, lift: 1.35, off: -0.08 },
    { ...open, t: 1.35, y: 0.56, az: -92, d: 3.7, lift: 0.05, off: -0.18 },
    { ...open, t: 2, y: 0.55, az: AZ.experience, d: 5, lift: 1.1, off: -0.42 },
    // (in the strip the camera stands about 10 away, so these lifts are larger)
    // (the first of these also brings her up into the strip, so it is there even without jobs)
    ...(jobs.length ? jobs : [0]).map((w, i) => ({ ...strip, t: 3 + w, y: 0.6, az: AZ.job(i), d: 2.9, lift: 1.1 - 0.4 * (i / last), off: -0.05, fill: 0.82, ease: i === 0 })),
    { ...strip, t: 3 + a, y: 0.62, az: AZ.work, d: 2.9, lift: 1.5, off: -0.08, fill: 0.8 },
    { ...strip, t: 3 + b, y: 0.62, az: AZ.interests, d: 2.9, lift: 3.2, off: -0.08, fill: 0.74 },
    { ...strip, t: 3 + c, y: 0.62, az: AZ.contact, d: 2.9, lift: 0.4, off: -0.2, fill: 0.85 },
  ]
}
let narrow = { read: null, keys: null }
function keysNow() {
  if (!NARROW.matches) return KEYS_WIDE
  const read = reading(scroll.marks, scroll.jobs) // the same object until they change
  if (read !== narrow.read) narrow = { read, keys: narrowKeys(read) }
  return narrow.keys
}
const FIELDS = ['y', 'az', 'd', 'lift', 'x', 'blur', 'split', 'close', 'off', 'fill']
const REST = { off: 0, fill: 0.8 } // values the wide-screen keys leave out
// close: 1 for the experience close-ups. On a tall screen the picture is narrow, so those
// shots would fill it with one part of her; there the camera backs off in proportion to
// the screen shape (about 2x on a phone, never more than PORTRAIT_FAR) to sweep over her
// from further away. Wide screens are unchanged.
const PORTRAIT_FAR = 2.2
// Narrow screens stack the works section: the card pane covers the bottom of the screen
// and she stands in the middle of the strip above it, drawn about 80% as tall as that strip
// (its height in pixels comes from App.jsx through scroll.top; 30% until it is measured)
const NARROW = window.matchMedia('(max-width: 899px)')
// narrow screens: from here on she is small enough in the picture for the lighter shape (on
// wide ones the camera comes close to her)
const SMALL_FROM = 0.5
const TAN = Math.tan((FOV / 2) * DEG)

function keyAt(t, out) {
  const KEYS = keysNow()
  let i = 0
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++
  const a = KEYS[i]
  const b = KEYS[i + 1]
  let f = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)))
  if (b.ease) f = f * f * (3 - 2 * f)
  for (const k of FIELDS) {
    const from = a[k] ?? REST[k]
    out[k] = from + ((b[k] ?? REST[k]) - from) * f
  }
  return out
}

const UP = new Vector3(0, 1, 0)
const tmpDir = new Vector3()
const tmpRight = new Vector3()
const tmpUp = new Vector3()
const tmpDelta = new Vector3()

// turn a key into a camera position, a point to look at and a point to keep in focus
// top: the share of the screen height above the card pane (narrow screens)
function place(key, aspect, top, shot) {
  const az = key.az * DEG
  const split = top < 1 ? key.split : 0
  const far = aspect < 1 ? 1 + (Math.min(PORTRAIT_FAR, 1 / aspect) - 1) * key.close : 1
  const d = key.d * far + (1.17 / (key.fill * top * 2 * TAN) - key.d * far) * split
  shot.focus.set(0, key.y, 0)
  shot.pos.set(Math.sin(az) * d, key.y + key.lift * far, Math.cos(az) * d)
  tmpDir.copy(shot.focus).sub(shot.pos).normalize()
  tmpRight.crossVectors(tmpDir, UP).normalize()
  // aiming to the right of her moves her to the left of the screen; this offset puts her
  // center at screen position x for the current window shape. Tall (phone) screens keep
  // her near the middle, since the text there sits on cards of its own; in the stacked
  // works section she is exactly in the middle.
  const x = (aspect < 1 ? key.x * 0.15 : key.x) * (1 - split) + key.off
  const side = -x * TAN * aspect
  shot.look.copy(shot.focus).addScaledVector(tmpRight, side * d)
  // aiming below her moves her up the screen: to the middle of the top part when stacked
  tmpUp.crossVectors(tmpRight, tmpDir)
  shot.look.addScaledVector(tmpUp, -(1 - top) * TAN * d * split)
  // keep the side of her that faces the camera sharp, not the middle of her body
  shot.focus.addScaledVector(tmpDir, -0.1)
  shot.blur = key.blur
  return shot
}

function Character({ still }) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder))
  // the two motions stored in the model: Idle (4 s, standing) and Walk (1 s, in place)
  const anim = useRef(null)
  const body = useRef(null)
  const stage = useRef(null)
  useLayoutEffect(() => {
    // the phone model has two lists of faces over the same points: all of them, and a lighter
    // one for when she is small on the screen (CreamFar: fewer on her clothes and hair, the
    // same on her face)
    const far = gltf.scene.getObjectByName('CreamFar')
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return
      o.frustumCulled = false
      if (o !== far) throughPicture(o.material) // (the lighter one has the same material)
    })
    const show = (small) =>
      gltf.scene.traverse((o) => {
        if (far && o.isMesh) o.visible = (o === far) === small
      })
    const mixer = new AnimationMixer(gltf.scene)
    const clip = (name) => gltf.animations.find((c) => c.name === name)
    const idle = clip('Idle') && mixer.clipAction(clip('Idle'))
    const walk = clip('Walk') && mixer.clipAction(clip('Walk'))
    idle?.play()
    if (walk) {
      walk.setEffectiveWeight(0)
      walk.play()
    }
    mixer.update(0)
    anim.current = { mixer, idle, walk, show, small: null, frames: 0, blend: 0, atEnd: 0 }
    intro.hasAvatar = true
    return () => {
      intro.hasAvatar = false
      mixer.stopAllAction()
      mixer.uncacheRoot(gltf.scene)
      anim.current = null
    }
  }, [gltf])
  useFrame(({ camera }, delta) => {
    const a = anim.current
    if (!a) return
    const dt = Math.min(delta, 0.08)
    // (both are drawn in the first frames, so that neither has to be sent to the graphics card
    // in the middle of a scroll)
    const small = NARROW.matches && scroll.t > SMALL_FROM
    if (a.frames < 3) a.frames++
    else if (a.small !== small) a.show((a.small = small))
    // the opening places her (introState.js); after it she stands at the middle of the scene
    if (stage.current) {
      const g = stage.current
      // drawn from the start (her material hides her behind the print), so the graphics card
      // has her textures long before she jumps out
      g.visible = true
      if (intro.done) {
        g.position.set(0, 0, 0)
        g.rotation.set(0, 0, 0)
        g.scale.setScalar(1)
      } else {
        g.position.copy(intro.pos)
        g.rotation.set(...intro.rot)
        g.scale.setScalar(intro.scale)
      }
    }
    if (a.walk && !intro.done) {
      // in the air she holds one stride of the walk, as far as the scroll says
      // (a step still under way from further down the page fades out first)
      const left = a.blend * Math.exp(-dt * 8)
      if (left > intro.stride + 0.02) a.blend = left
      else {
        a.walk.timeScale = 0
        a.walk.time = STRIDE
        a.blend = intro.stride
      }
      a.atEnd = 0
      a.walk.setEffectiveWeight(a.blend)
      a.idle?.setEffectiveWeight(1 - a.blend)
      a.mixer.update(dt)
      // back from the works section in one leap: undo her turn toward the camera
      if (body.current) body.current.rotation.y *= Math.exp(-dt * 8)
      return
    }
    // turn toward the camera through the works section (she faces +z when not turned)
    if (body.current) {
      // narrow screens: she keeps facing along her road; the camera comes round to her front
      const face = NARROW.matches ? 0 : smooth(FACE_FROM, FACE_FULL, scroll.t) * Math.atan2(camera.position.x, camera.position.z)
      const r = body.current.rotation
      r.y = still ? face : r.y + (face - r.y) * (1 - Math.exp(-dt * 5))
    }
    let goal = 0 // how much of the walk she should show: 0 standing, 1 walking
    let quick = 4 // how fast she changes over to it
    if (a.walk && NARROW.matches) {
      const pace = scroll.pace / STEP_SPEED
      const cadence = Math.min(CADENCE[1], Math.max(CADENCE[0], Math.abs(pace))) * (pace < -0.08 ? -1 : 1)
      // from forward to backward in a moment, without a jump
      a.walk.timeScale += (cadence - a.walk.timeScale) * (1 - Math.exp(-dt * 14))
      // on the first screen she stands; she sets off as the path comes up around her
      goal = smooth(0.05, 0.25, scroll.t)
      quick = 12
    } else if (a.walk) {
      // she walks while the works cards slide past and for a while at the end of the page
      // (atEnd counts the seconds spent there)
      a.walk.timeScale = 1
      a.atEnd = scroll.t >= END_T ? a.atEnd + dt : 0
      if (a.atEnd < STOP_AFTER) goal = smooth(WALK_FROM, WALK_FULL, scroll.t)
    }
    // ease toward it so the step starts and stops softly even on a fast scroll
    const before = a.blend
    a.blend += (goal - a.blend) * (1 - Math.exp(-dt * quick))
    if (a.blend < 0.001) a.blend = 0
    if (before === 0 && a.blend > 0) a.walk.time = 0 // start from the first step
    a.walk?.setEffectiveWeight(a.blend)
    a.idle?.setEffectiveWeight(1 - a.blend)
    a.mixer.update(dt)
  })
  return (
    <group ref={stage} visible={false}>
      <group ref={body} scale={MODEL_SCALE}>
        <primitive object={gltf.scene} />
      </group>
    </group>
  )
}

// 0 below a, 1 above b, eased in between
function smooth(a, b, x) {
  const f = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return f * f * (3 - 2 * f)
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

// a soft round shadow under her feet; it grows as she lands from the opening
function FloorShadow() {
  const material = useRef(null)
  useFrame(() => {
    if (material.current) material.current.opacity = intro.done ? 1 : intro.land
  })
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
      <meshBasicMaterial ref={material} map={texture} transparent depthWrite={false} opacity={0} />
    </mesh>
  )
}

// working values for the camera, kept between frames (there is one scene per page)
const rig = {
  key: {},
  goal: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), blur: 0 },
  cur: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), blur: 0 },
  first: true,
  // the canvas size and strip last frame, and the shot they gave (narrow screens)
  size: { w: 0, h: 0, top: 1 },
  was: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), blur: 0 },
}

function CameraRig({ still, dofRef }) {
  const { camera, size } = useThree()
  useFrame((_, dt) => {
    const { key, goal, cur } = rig
    keyAt(scroll.t, key)
    const top = NARROW.matches ? Math.min(1, (scroll.top || size.height * 0.3) / size.height) : 1
    place(key, size.width / size.height, top, goal)
    // When the phone's address bar folds or unfolds the canvas changes height. The strip
    // above the card pane keeps its pixel height, so her place on screen should not move:
    // shift the gliding camera by exactly what the new size changed, instead of letting it
    // glide there and back.
    const was = rig.size
    if (!rig.first && was.h && (was.w !== size.width || was.h !== size.height || was.top !== top)) {
      place(key, was.w / was.h, was.top, rig.was)
      cur.pos.add(tmpDelta.subVectors(goal.pos, rig.was.pos))
      cur.look.add(tmpDelta.subVectors(goal.look, rig.was.look))
      cur.focus.add(tmpDelta.subVectors(goal.focus, rig.was.focus))
    }
    was.w = size.width
    was.h = size.height
    was.top = top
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

// While the cards cover the rest of the window (scroll.over), phones draw only the strip that
// shows: the same picture, cut off below it. That is less than a third of the pixels.
function StripOnly() {
  const drawn = useRef('')
  useFrame(({ gl, camera, scene, size }) => {
    const { width, height } = size
    const show = scroll.over ? Math.min(height, scroll.top) : height
    const now = `${width} ${height} ${show}`
    if (now === drawn.current) return
    drawn.current = now
    gl.setViewport(0, height - show, width, show)
    camera.setViewOffset(width, height, 0, 0, width, show)
    // the gradient behind everything is stretched over what is drawn, so it is cut as well
    const sky = scene.background
    sky.repeat.y = show / height
    sky.offset.y = 1 - show / height
  })
  return null
}

// still: no opening (only when there is no WebGL, see App.jsx); the camera then jumps to its place
export default function Scene3D({ still, onPicture }) {
  const dofRef = useRef(null)
  return (
    <Canvas dpr={[1, LIGHT ? 1.5 : 2]} resize={{ scroll: false }} camera={{ position: [0, 0.84, 2.3], fov: FOV, near: 0.01, far: 30 }}>
      <IntroClock still={still} />
      <Background />
      <RoadFog />
      <Floaters />
      <hemisphereLight args={['#ffffff', '#f6e2d0', 1.4]} />
      <directionalLight position={[1.2, 2.2, 2]} intensity={2.2} />
      <directionalLight position={[-1.5, 1.2, -1]} intensity={0.8} color="#f9cddb" />
      <Road />
      <FloorShadow />
      <Optional>
        <Suspense fallback={null}>
          <Character still={still} />
        </Suspense>
      </Optional>
      {!still && (
        <Optional>
          <Suspense fallback={null}>
            <Picture onReady={onPicture} />
          </Suspense>
          <Petals />
        </Optional>
      )}
      <CameraRig still={still} dofRef={dofRef} />
      {LIGHT && <StripOnly />}
      {!LIGHT && (
        <EffectComposer multisampling={0}>
          <DepthOfField ref={dofRef} worldFocusRange={0.35} bokehScale={0} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
