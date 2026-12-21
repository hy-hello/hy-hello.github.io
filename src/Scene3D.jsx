import { Component, Suspense, useLayoutEffect, useRef } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { EffectComposer, DepthOfField } from '@react-three/postprocessing'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { scroll } from './scroll.js'

// v2 scene: the bust (draft 1) fills the screen behind the page. Scrolling moves the camera
// between a few fixed shots, like a film camera on a track. The model keeps its own colors.
const MODEL_URL = `${import.meta.env.BASE_URL}models/bust.glb`
const BG = '#fff6ee'

// Camera shots, in model units (the bust is about 0.87 tall, bottom of the bust at y = 0).
// pos = camera position, look = point the camera looks at, focus = point kept sharp,
// blur = depth-of-field strength (0 = everything sharp).
const SHOTS = [
  // 0 first screen: front, head and shoulders
  { pos: [0, 0.5, 1.85], look: [0, 0.45, 0], focus: [0, 0.6, 0.2], blur: 0 },
  // 1 experience: close from the side, face on the left half, the rest out of focus
  { pos: [-0.5, 0.68, 0.62], look: [0.22, 0.6, 0.05], focus: [-0.08, 0.62, 0.16], blur: 6 },
  // 2 end of experience: drift down toward the chin
  { pos: [-0.44, 0.6, 0.62], look: [0.24, 0.54, 0.05], focus: [-0.06, 0.55, 0.16], blur: 6 },
  // 3 works: character on the left third
  { pos: [0.5, 0.58, 1.6], look: [0.36, 0.52, 0], focus: [0, 0.6, 0.2], blur: 0 },
  // 4 end of works
  { pos: [0.58, 0.58, 1.7], look: [0.42, 0.52, 0], focus: [0, 0.6, 0.2], blur: 0 },
]

const tmpA = new Vector3()
const tmpB = new Vector3()

function lerpShot(t, out) {
  const i = Math.min(SHOTS.length - 2, Math.max(0, Math.floor(t)))
  const f = Math.min(1, Math.max(0, t - i))
  // ease in and out so each move starts and stops softly
  const e = f * f * (3 - 2 * f)
  const a = SHOTS[i]
  const b = SHOTS[i + 1]
  out.pos.set(...a.pos).lerp(tmpA.set(...b.pos), e)
  out.look.set(...a.look).lerp(tmpB.set(...b.look), e)
  out.focus.set(...a.focus).lerp(tmpB.set(...b.focus), e)
  out.blur = a.blur + (b.blur - a.blur) * e
  return out
}

function Bust({ still }) {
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
    ref.current.position.y = Math.sin(s * 0.9) * 0.003
  })
  return (
    <group ref={ref}>
      <primitive object={gltf.scene} />
    </group>
  )
}

// working values for the camera, kept between frames (there is one scene per page)
const rig = {
  cur: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), blur: 0 },
  goal: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), blur: 0 },
  first: true,
}

function CameraRig({ still, dofRef }) {
  const { camera, size } = useThree()
  useFrame((_, dt) => {
    const { cur, goal } = rig
    lerpShot(scroll.t, goal)
    // tall (phone) screens see more top to bottom: come slightly closer and aim a little
    // higher so the cut-off base of the bust stays below the screen, and keep the face centered
    const aspect = size.width / size.height
    if (aspect < 1) {
      goal.pos.sub(goal.look).multiplyScalar(0.92).add(goal.look)
      goal.look.x *= 0.3
      goal.pos.x *= 0.6
      goal.look.y += 0.05
      goal.pos.y += 0.05
    }
    if (rig.first || still) {
      cur.pos.copy(goal.pos)
      cur.look.copy(goal.look)
      cur.focus.copy(goal.focus)
      cur.blur = goal.blur
      rig.first = false
    } else {
      const k = 1 - Math.exp(-dt * 4)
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
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0.5, 1.85], fov: 30, near: 0.01, far: 20 }}>
      <color attach="background" args={[BG]} />
      <hemisphereLight args={['#ffffff', '#f6e2d0', 1.4]} />
      <directionalLight position={[1.2, 1.8, 2]} intensity={2.2} />
      <directionalLight position={[-1.5, 1, -1]} intensity={0.8} color="#f9cddb" />
      <Optional>
        <Suspense fallback={null}>
          <Bust still={still} />
        </Suspense>
      </Optional>
      <CameraRig still={still} dofRef={dofRef} />
      <EffectComposer multisampling={0}>
        <DepthOfField ref={dofRef} focusRange={0.05} bokehScale={0} />
      </EffectComposer>
    </Canvas>
  )
}
