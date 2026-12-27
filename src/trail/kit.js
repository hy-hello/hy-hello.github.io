import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, TextureLoader } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import KIT_URL from '../../assets/trail/road-kit.glb?url'
import MEADOW_URL from '../../assets/trail/meadow.webp'

// The pieces along her path (assets/trail; how they are made: sources/trail): their shapes by name, and the
// pictures they come with. Loaded once, on narrow screens only.
export function useKit() {
  const kit = useLoader(GLTFLoader, KIT_URL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder))
  const sheet = useLoader(TextureLoader, MEADOW_URL)
  return useMemo(() => {
    const shapes = {}
    // the plants of the meadow. The picture holds the finished colors of the screen, so it is
    // not marked as sRGB: no light and no color change is added to it (Meadow.jsx)
    const maps = { meadow: Object.assign(sheet.clone(), { flipY: false, premultiplyAlpha: true, anisotropy: 2, needsUpdate: true }) }
    kit.scene.traverse((o) => {
      if (!o.isMesh) return
      shapes[o.name] = o.geometry
      if (o.name === 'birchA_bark') maps.bark = o.material.map
      if (o.name === 'birchA_leaf') maps.leaf = o.material.map
      if (o.name === 'tower') maps.tower = o.material.map
    })
    return { shapes, maps }
  }, [kit, sheet])
}

// a soft patch of shade, darkest where the thing touches the ground
export function shadeTexture() {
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

export const clamp = (x) => Math.min(1, Math.max(0, x))
// grows a little past full size, then settles
export const spring = (f) => 1 + 2.2 * (f - 1) ** 3 + 1.2 * (f - 1) ** 2
// the same "random" numbers on every visit
export function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
