import { Component, Suspense, useLayoutEffect, useRef } from 'react'
import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

// Intro scene: the chosen character (draft 3) stands on a cream island, with a few basic
// shapes in the site's three colors around it. The character keeps its own colors and
// texture; it has no skeleton yet, so it only turns gently until it is rigged.
const CHARACTER_URL = `${import.meta.env.BASE_URL}models/character.glb`
// the model is about 1.17 units tall with its feet at y = 0
const COLORS = {
  pink: '#f4a6c0',
  pinkLight: '#f9cddb',
  ink: '#3e3a52',
  inkLight: '#7d7896',
  cream: '#fff6ee',
  creamDark: '#f6e2d0',
}

function Floating({ children, speed = 1, offset = 0, still, ...props }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (still || !ref.current) return
    const t = clock.elapsedTime * speed + offset
    ref.current.position.y = props.position[1] + Math.sin(t) * 0.12
    ref.current.rotation.y = t * 0.4
  })
  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  )
}

function Character({ still }) {
  // the file is meshopt-compressed, so the loader needs the decoder
  const gltf = useLoader(GLTFLoader, CHARACTER_URL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder))
  const ref = useRef()
  useLayoutEffect(() => {
    gltf.scene.traverse((o) => {
      if (o.isMesh) o.castShadow = true
    })
  }, [gltf])
  useFrame(({ clock }) => {
    if (still || !ref.current) return
    ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.5) * 0.35
  })
  return (
    <group ref={ref} position={[0, -0.9, 0.2]} scale={1.9}>
      <primitive object={gltf.scene} />
    </group>
  )
}

// if the model fails to load, keep the rest of the scene
class Optional extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Shapes({ still }) {
  return (
    <>
      {/* ground: a soft cream disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.9, 0]} receiveShadow>
        <circleGeometry args={[2.4, 64]} />
        <meshStandardMaterial color={COLORS.creamDark} roughness={1} />
      </mesh>

      <Floating position={[-1.1, 0.7, -1]} still={still}>
        <mesh castShadow>
          <sphereGeometry args={[0.4, 48, 48]} />
          <meshStandardMaterial color={COLORS.pink} roughness={0.5} />
        </mesh>
      </Floating>

      <Floating position={[-1.6, -0.4, 0.2]} speed={0.8} offset={1.5} still={still}>
        <mesh castShadow>
          <boxGeometry args={[0.5, 0.5, 0.5]} />
          <meshStandardMaterial color={COLORS.inkLight} roughness={0.6} />
        </mesh>
      </Floating>

      <Floating position={[1.3, 0.6, -0.8]} speed={1.2} offset={3} still={still}>
        <mesh castShadow rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[0.38, 0.16, 24, 48]} />
          <meshStandardMaterial color={COLORS.pinkLight} roughness={0.5} />
        </mesh>
      </Floating>

      <Floating position={[1.4, -0.55, 0.7]} speed={0.9} offset={4.5} still={still}>
        <mesh castShadow>
          <coneGeometry args={[0.3, 0.6, 32]} />
          <meshStandardMaterial color={COLORS.ink} roughness={0.7} />
        </mesh>
      </Floating>
    </>
  )
}

export default function Scene3D() {
  // "reduce motion" in the OS settings: draw one still frame, no looping animation
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      frameloop={still ? 'demand' : 'always'}
      camera={{ position: [0, 1.3, 5.4], fov: 40 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.1, 0)}
    >
      <color attach="background" args={[COLORS.cream]} />
      <hemisphereLight args={[COLORS.cream, COLORS.pinkLight, 1.6]} />
      <directionalLight
        position={[2, 5, 5]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <Shapes still={still} />
      <Optional>
        <Suspense fallback={null}>
          <Character still={still} />
        </Suspense>
      </Optional>
    </Canvas>
  )
}
