import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'

// M5 first scene: a few rounded basic shapes in the site's three colors (and lighter /
// darker variants), with one light setup and a fixed camera. The character comes later.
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

function Shapes({ still }) {
  return (
    <>
      {/* ground: a soft cream disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.9, 0]} receiveShadow>
        <circleGeometry args={[2.4, 64]} />
        <meshStandardMaterial color={COLORS.creamDark} roughness={1} />
      </mesh>

      <Floating position={[0, 0, 0]} still={still}>
        <mesh castShadow>
          <sphereGeometry args={[0.6, 48, 48]} />
          <meshStandardMaterial color={COLORS.pink} roughness={0.5} />
        </mesh>
      </Floating>

      <Floating position={[-1.5, -0.25, -0.4]} speed={0.8} offset={1.5} still={still}>
        <mesh castShadow>
          <boxGeometry args={[0.7, 0.7, 0.7]} />
          <meshStandardMaterial color={COLORS.inkLight} roughness={0.6} />
        </mesh>
      </Floating>

      <Floating position={[1.5, -0.2, -0.3]} speed={1.2} offset={3} still={still}>
        <mesh castShadow rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[0.38, 0.16, 24, 48]} />
          <meshStandardMaterial color={COLORS.pinkLight} roughness={0.5} />
        </mesh>
      </Floating>

      <Floating position={[0.8, -0.45, 1]} speed={0.9} offset={4.5} still={still}>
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
      shadows
      dpr={[1, 2]}
      frameloop={still ? 'demand' : 'always'}
      camera={{ position: [0, 1.8, 6.2], fov: 40 }}
      onCreated={({ camera }) => camera.lookAt(0, -0.35, 0)}
    >
      <color attach="background" args={[COLORS.cream]} />
      <hemisphereLight args={[COLORS.cream, COLORS.pinkLight, 1.6]} />
      <directionalLight
        position={[3, 5, 4]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <Shapes still={still} />
    </Canvas>
  )
}
