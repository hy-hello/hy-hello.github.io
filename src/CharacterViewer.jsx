import { useEffect, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, useGLTF } from '@react-three/drei'
import { Box3, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

function configure(loader) {
  loader.setMeshoptDecoder(MeshoptDecoder)
}

function Model({ url, onReady }) {
  const { scene } = useGLTF(url, false, false, configure)
  const { scale, position } = useMemo(() => {
    // Include the GLB's own axis correction and leave the cached scene intact.
    const bounds = new Box3().setFromObject(scene)
    const center = bounds.getCenter(new Vector3())
    const scale = 2 / (bounds.max.y - bounds.min.y)
    return {
      scale,
      position: [-center.x * scale, -bounds.min.y * scale, -center.z * scale],
    }
  }, [scene])

  useEffect(() => { onReady(true) }, [onReady])

  return (
    <group scale={scale} position={position} dispose={null}>
      <primitive object={scene} />
    </group>
  )
}

export default function CharacterViewer(props) {
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [0, 1, 5], fov: 27 }}>
      <hemisphereLight color="#FFF6EE" groundColor="#3E3A52" intensity={1.9} />
      <directionalLight color="#FFF6EE" position={[3, 5, 5]} intensity={1.6} />
      <directionalLight color="#FFF6EE" position={[-4, 2, 4]} intensity={0.8} />
      <Model {...props} />
      <OrbitControls target={[0, 1, 0]} enablePan={false} enableDamping={false}
        minDistance={4.8} maxDistance={6.5}
        minPolarAngle={Math.PI / 2} maxPolarAngle={Math.PI / 2}
        minAzimuthAngle={-Math.PI / 3} maxAzimuthAngle={Math.PI / 3} />
    </Canvas>
  )
}
