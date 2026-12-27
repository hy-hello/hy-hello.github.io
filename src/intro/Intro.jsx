import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Object3D,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  SrcAlphaFactor,
  TextureLoader,
} from 'three'
import { AIM_Y, DRAWN, FRONT, JUMP, LIFT, MORPH, PIC_ASPECT, gate, intro, part, smooth, tick } from './introState.js'
import morph from '../../assets/intro/morph.json'
import PHOTO_URL from '../../assets/intro/photo.webp'
import TOON_URL from '../../assets/intro/toon.webp'
import BACK_URL from '../../assets/intro/toon-back.webp'
import MASK_URL from '../../assets/intro/toon-mask.webp'

// The parts of the opening that are drawn: the print, the petals, and the clock that moves
// them. What happens when is worked out in introState.js.

// ---------- the print ----------

// Drawn with the solid objects (transparent: false) but blended, and without depth: it goes
// over the shapes behind it and under the character, wherever she is.
const layer = {
  transparent: false,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: SrcAlphaFactor,
  blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneMinusSrcAlphaFactor,
}
const PAPER = 1.3 // the paper's mesh is this much larger than the picture, for its shadow

function paperMaterial() {
  return new ShaderMaterial({
    ...layer,
    uniforms: { uFade: { value: 1 }, uDepth: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vQ;
      void main() { vQ = position.xy * vec2(${PIC_ASPECT}, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ;
      uniform float uFade, uDepth;
      float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
      void main() {
        vec2 b = vec2(${PIC_ASPECT / 2}, 0.5) + 0.028;
        float d = box(vQ, b, 0.008);
        float w = fwidth(d);
        float paper = 1.0 - smoothstep(-w, w, d);
        float shade = 1.0 - smoothstep(-0.06, 0.085 + 0.02 * uDepth, box(vQ + vec2(0.0, 0.022 + 0.012 * uDepth), b, 0.03));
        float a = mix(shade * shade * 0.3, 1.0, paper);
        gl_FragColor = vec4(mix(vec3(0.05, 0.043, 0.085), vec3(1.0, 0.985, 0.95), paper), a * uFade);
        #include <colorspace_fragment>
      }`,
  })
}

// a grid with, at each point, how far the photo moves there to meet the drawing
function pictureGeometry() {
  const { nx, ny, d } = morph
  const g = new PlaneGeometry(1, 1, nx, ny)
  const shift = new Float32Array((nx + 1) * (ny + 1) * 2)
  // PlaneGeometry runs in rows from the top left, like the stored grid
  for (let i = 0; i < shift.length; i += 2) {
    shift[i] = d[i] / 1e4
    shift[i + 1] = -d[i + 1] / 1e4
  }
  g.setAttribute('shift', new BufferAttribute(shift, 2))
  return g
}

function pictureMaterial([photo, toon, back, mask]) {
  return new ShaderMaterial({
    ...layer,
    uniforms: {
      tPhoto: { value: photo },
      tToon: { value: toon },
      tBack: { value: back },
      tMask: { value: mask },
      uMorph: { value: 0 },
      uFront: { value: 0 },
      uLift: { value: 0 },
      uAppear: { value: 0 },
      uFade: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 shift;
      uniform float uMorph;
      varying vec2 vPhoto, vToon, vQ;
      void main() {
        vPhoto = uv;
        vToon = uv + shift;
        vQ = uv + shift * uMorph;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vQ - 0.5, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vPhoto, vToon, vQ;
      uniform sampler2D tPhoto, tToon, tBack, tMask;
      uniform float uFront, uLift, uAppear, uFade;
      ${FRONT}
      void main() {
        vec3 photo = texture2D(tPhoto, vPhoto).rgb;
        // the drawing in two layers: she comes forward a little while the wood behind her
        // goes out of focus and fills with light
        vec2 c = vec2(${DRAWN.x}, 0.3);
        vec2 q = (vToon - c) / (1.0 + 0.035 * uLift) + c;
        float gone = inFront(vQ, uAppear, 0.03);
        float her = texture2D(tMask, q).r * (1.0 - gone);
        vec3 wood = texture2D(tBack, vToon).rgb;
        float glow = exp(-dot((vQ - vec2(0.45, 0.35)) * vec2(1.6, 1.3), (vQ - vec2(0.45, 0.35)) * vec2(1.6, 1.3)) * 3.0);
        wood = mix(wood, vec3(1.0, 0.92, 0.66), glow * 0.55 * uLift);
        vec3 drawn = mix(texture2D(tToon, vToon).rgb, mix(wood, texture2D(tToon, q).rgb, her), smoothstep(0.0, 0.35, uLift));
        float e = inEdge(vQ, uFront);
        vec3 color = mix(photo, drawn, smoothstep(0.0, 0.22, e));
        // a thin line of sunlight rides on the front
        float on = smoothstep(0.0, 0.06, uFront) * (1.0 - smoothstep(0.85, 1.0, uFront));
        float k = (e - 0.08) / 0.04; // squared by hand: pow() of a negative number is undefined
        color += vec3(1.0, 0.72, 0.28) * 0.2 * on * exp(-k * k);
        float on2 = smoothstep(0.15, 0.4, uAppear) * (1.0 - smoothstep(0.8, 1.0, uAppear));
        float k2 = inEdge(vQ, uAppear) / 0.05;
        color += vec3(1.0, 0.8, 0.4) * 0.35 * on2 * exp(-k2 * k2);
        // soft edge, so the tilted picture has no steps along its sides
        vec2 side = min(vQ, 1.0 - vQ) / fwidth(vQ);
        gl_FragColor = vec4(min(color, vec3(1.0)), uFade * clamp(min(side.x, side.y), 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  })
}

// the print with its picture. onReady is called once it is on screen.
export function Picture({ onReady }) {
  const maps = useLoader(TextureLoader, [PHOTO_URL, TOON_URL, BACK_URL, MASK_URL])
  const { gl } = useThree()
  const group = useRef(null)
  const border = useRef(null)
  const sheet = useRef(null)
  const shown = useRef(0)
  const geometry = useMemo(() => pictureGeometry(), [])
  const paper = useMemo(() => paperMaterial(), [])
  const picture = useMemo(() => {
    maps.forEach((m, i) => {
      if (i < 3) m.colorSpace = SRGBColorSpace
      m.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
      m.needsUpdate = true
    })
    return pictureMaterial(maps)
  }, [maps, gl])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => paper.dispose(), [paper])
  useEffect(() => () => picture.dispose(), [picture])

  useFrame(() => {
    const g = group.current
    if (!g) return
    const { p, card } = intro
    g.visible = card.fade > 0 && !intro.done
    if (shown.current < 3 && ++shown.current === 3) onReady?.()
    if (!g.visible) return
    g.scale.set(card.w, card.h, 1)
    const u = sheet.current.material.uniforms
    u.uMorph.value = smooth(part([MORPH[0], MORPH[1] - 0.04], p))
    u.uFront.value = part(MORPH, p)
    u.uLift.value = smooth(part(LIFT, p))
    u.uAppear.value = gate.uAppear.value
    u.uFade.value = card.fade
    const w = border.current.material.uniforms
    w.uFade.value = card.fade
    w.uDepth.value = part([0.5, 0.7], p)
  }, -1)

  return (
    <CardPose>
      <group ref={group}>
        <mesh ref={border} material={paper} renderOrder={-6} frustumCulled={false}>
          <planeGeometry args={[PAPER, PAPER]} />
        </mesh>
        <mesh ref={sheet} geometry={geometry} material={picture} renderOrder={-5} frustumCulled={false} />
      </group>
    </CardPose>
  )
}

function CardPose({ children }) {
  const ref = useRef(null)
  useFrame(() => {
    if (!ref.current) return
    ref.current.position.copy(intro.card.pos)
    ref.current.rotation.set(...intro.card.rot)
  }, -1)
  return <group ref={ref}>{children}</group>
}

// ---------- petals ----------

// daffodil petals from the picture, thrown out with her
function petalGeometry() {
  const pts = [[0, -1, 0], [0.42, -0.2, 0.12], [0.36, 0.45, 0.1], [0, 1, 0.2], [-0.36, 0.45, 0.1], [-0.42, -0.2, 0.12], [0, 0, -0.06]]
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pts.flat()), 3))
  g.setIndex([6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0])
  g.computeVertexNormals()
  return g
}

const PETALS = 34
const dummy = new Object3D()

export function Petals() {
  const ref = useRef(null)
  const geometry = useMemo(() => petalGeometry(), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  const items = useMemo(() => {
    let seed = 29
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    return Array.from({ length: PETALS }, (_, i) => {
      const a = i * 2.39996
      return {
        dir: [Math.cos(a) * (0.35 + rnd() * 0.5), Math.sin(a) * (0.3 + rnd() * 0.35) + 0.12, 0.15 + rnd() * 0.85],
        spin: [rnd() * 9 - 4.5, rnd() * 9 - 4.5, rnd() * 6 - 3],
        size: 0.012 + rnd() * 0.014,
        late: rnd() * 0.16,
      }
    })
  }, [])
  useFrame(() => {
    const m = ref.current
    if (!m) return
    const j = part(JUMP, intro.p)
    m.visible = intro.hasAvatar && j < 1
    if (!m.visible) return
    const { card } = intro
    items.forEach((it, i) => {
      const f = part([0.1 + it.late, 0.86 + it.late * 0.8], j)
      const out = 1 - (1 - f) ** 2.4
      dummy.position.set(
        it.dir[0] * (0.25 + out) * card.w * 1.5,
        AIM_Y + it.dir[1] * (0.2 + out) * card.h * 1.2 - 0.5 * f * f,
        0.02 + it.dir[2] * out,
      )
      dummy.rotation.set(it.spin[0] * f, it.spin[1] * f, it.spin[2] * f + i)
      dummy.scale.setScalar(it.size * Math.min(1, f * 8) * (1 - smooth(part([0.7, 1], f))) + 1e-5)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }, -1)
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, PETALS]} frustumCulled={false} visible={false}>
      <meshStandardMaterial color="#ffc93c" emissive="#ffb000" emissiveIntensity={0.25} roughness={0.6} side={DoubleSide} />
    </instancedMesh>
  )
}

// ---------- the clock ----------

// mount it first: it runs before every part that reads the opening's state
export function IntroClock({ still }) {
  useFrame(({ size, camera }, dt) => tick(size.width / size.height, camera.position, dt, still), -2)
  return null
}
