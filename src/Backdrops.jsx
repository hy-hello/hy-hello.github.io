import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, CanvasTexture, Color, PMREMGenerator, RepeatWrapping, SRGBColorSpace } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { scroll } from './scroll.js'

// v3 background drafts. Pick one with ?bg=1 … ?bg=4 in the address; without it the page keeps
// the v2 yellow gradient. Colors are passed to the shaders as linear values (Color converts
// the hex codes), so they match the rest of the scene after the final sRGB step.
const lin = (hex) => new Color(hex)

export function backdropChoice() {
  const v = new URLSearchParams(window.location.search).get('bg')
  return ['1', '2', '3', '4'].includes(v) ? Number(v) : 0
}

// ---------------------------------------------------------------- 1. aurora + grain
// Soft pastel color clouds drift slowly over the cream gradient; scrolling moves them too.
// A fine still grain on top keeps it from looking like flat plastic.
const AURORA_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`
const AURORA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uAspect;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform vec3 uC[4];
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
  float t = uTime * 0.06 + uScroll * 0.45;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 c = vec2(0.5 + 0.45 * sin(t * (0.7 + 0.13 * fi) + fi * 1.7),
                  0.5 + 0.40 * cos(t * (0.6 + 0.11 * fi) + fi * 2.3));
    c.x *= uAspect;
    float r = 0.38 + 0.08 * sin(t * 1.3 + fi);
    vec2 d = p - c;
    float w = exp(-dot(d, d) / (r * r));
    col = mix(col, uC[i], w * 0.8);
  }
  col += (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.03;
  gl_FragColor = vec4(col, 1.0);
}`

function Aurora({ still }) {
  const { size } = useThree()
  const mat = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uAspect: { value: 1 },
      uTop: { value: lin('#fffdf3') },
      uBottom: { value: lin('#fff3d0') },
      // butter, blush pink, mint, lilac
      uC: { value: [lin('#ffe48f'), lin('#fbc8d8'), lin('#c9eedc'), lin('#ddd5f7')] },
    }),
    [],
  )
  useFrame((_, dt) => {
    const u = mat.current.uniforms
    if (!still) u.uTime.value += dt
    u.uScroll.value = scroll.t
    u.uAspect.value = size.width / size.height
  })
  return (
    <mesh frustumCulled={false} renderOrder={-1000}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        vertexShader={AURORA_VERT}
        fragmentShader={AURORA_FRAG}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  )
}

// ---------------------------------------------------------------- 2. photo studio
// A seamless studio: a floor that fades into a curved wall, with a soft pink pool of light
// under her. The wall changes tint as the camera circles her (butter, peach, blush, mint).
const ROOM_VERT = /* glsl */ `
varying vec3 vPos;
void main() {
  vPos = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`
const WALL_FRAG = /* glsl */ `
uniform vec3 uHorizon;
uniform vec3 uSky;
uniform vec3 uGlow;
uniform float uGlowAngle;
uniform vec3 uTint[4];
uniform float uAngle[4];
varying vec3 vPos;
float around(float a, float b) { return abs(mod(a - b + 3.14159265, 6.2831853) - 3.14159265); }
void main() {
  vec3 d = normalize(vPos);
  float a = atan(d.x, d.z);
  vec3 tint = vec3(0.0);
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    float da = around(a, uAngle[i]);
    float w = exp(-da * da / 0.5);
    tint += uTint[i] * w;
    sum += w;
  }
  tint /= max(sum, 1e-4);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, tint, smoothstep(0.0, 0.3, h));
  col = mix(col, uSky, smoothstep(0.45, 1.0, h));
  // a soft spotlight on the wall right behind her, wherever the camera stands
  float ga = around(a, uGlowAngle);
  float glow = exp(-ga * ga / 0.07) * exp(-(h - 0.16) * (h - 0.16) / 0.04) * smoothstep(0.0, 0.14, h);
  col = mix(col, uGlow, glow * 0.85);
  gl_FragColor = vec4(col, 1.0);
}`
const FLOOR_FRAG = /* glsl */ `
uniform vec3 uPool;
uniform vec3 uFloor;
uniform vec3 uHorizon;
varying vec3 vPos;
void main() {
  float r = length(vPos.xz);
  vec3 col = mix(uPool, uFloor, smoothstep(0.15, 1.3, r));
  col = mix(col, uHorizon, smoothstep(1.8, 11.0, r));
  gl_FragColor = vec4(col, 1.0);
}`

function Studio() {
  const wall = useMemo(
    () => ({
      uHorizon: { value: lin('#fdeccb') },
      uSky: { value: lin('#fffbf2') },
      uGlow: { value: lin('#fffdf6') },
      uGlowAngle: { value: Math.PI },
      uTint: { value: [lin('#ffeab0'), lin('#ffdcc8'), lin('#fcd9e3'), lin('#d8efe4')] },
      // where each tint sits around her, in radians (the first screen looks toward pi)
      uAngle: { value: [Math.PI, 2.1, -2.0, 0.6] },
    }),
    [],
  )
  const floor = useMemo(
    () => ({
      uPool: { value: lin('#fbd3dd') },
      uFloor: { value: lin('#f8e4bf') },
      uHorizon: wall.uHorizon,
    }),
    [wall],
  )
  useFrame(({ camera }) => {
    // the wall straight behind her as seen from the camera
    wall.uGlowAngle.value = Math.atan2(-camera.position.x, -camera.position.z)
  })
  return (
    <group>
      <mesh renderOrder={-1000}>
        <sphereGeometry args={[14, 64, 32]} />
        <shaderMaterial uniforms={wall} vertexShader={ROOM_VERT} fragmentShader={WALL_FRAG} side={BackSide} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
        <circleGeometry args={[14, 96]} />
        <shaderMaterial uniforms={floor} vertexShader={ROOM_VERT} fragmentShader={FLOOR_FRAG} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------- 3. floating shapes
// Glossy pastel spheres, rings and pills float around her at different depths. Close to
// the camera they melt into soft bokeh while the experience section is blurred.
const SHAPE_COLORS = ['#f7a8c4', '#ffd45e', '#a9e3c9', '#c4b5f5', '#ffb994', '#ffffff']

function Floaters({ still }) {
  const group = useRef()
  const { gl } = useThree()
  // a soft studio reflection for the shapes only (the character keeps her own lighting)
  const env = useMemo(() => {
    const pm = new PMREMGenerator(gl)
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()
    return tex
  }, [gl])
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
        color: SHAPE_COLORS[i % SHAPE_COLORS.length],
        rot: [rnd() * 6, rnd() * 6, rnd() * 6],
        speed: 0.4 + rnd() * 0.5,
        phase: rnd() * 6.28,
      })
    }
    return out
  }, [])
  useFrame(({ clock }, dt) => {
    if (still || !group.current) return
    const s = clock.elapsedTime
    group.current.children.forEach((m, i) => {
      const it = items[i]
      m.position.y = it.pos[1] + Math.sin(s * it.speed + it.phase) * 0.06
      m.rotation.x += dt * 0.15 * it.speed
      m.rotation.y += dt * 0.2 * it.speed
    })
  })
  return (
    <group ref={group}>
      {items.map((it, i) => (
        <mesh key={i} position={it.pos} rotation={it.rot} scale={it.scale}>
          {it.kind === 0 && <sphereGeometry args={[0.1, 32, 16]} />}
          {it.kind === 1 && <torusGeometry args={[0.09, 0.034, 20, 48]} />}
          {it.kind === 2 && <capsuleGeometry args={[0.045, 0.1, 8, 20]} />}
          <meshPhysicalMaterial
            color={it.color}
            emissive={it.color}
            emissiveIntensity={0.1}
            roughness={0.22}
            clearcoat={1}
            clearcoatRoughness={0.12}
            envMap={env}
            envMapIntensity={0.75}
          />
        </mesh>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------- 4. giant name + grid
// A tall cylinder around her carries a faint line grid and her name in very large outlined
// letters, so the type sweeps past behind her as the camera circles.
const WALL_R = 4
const WALL_H = 10
const WALL_Y = -1 // center height; the wall spans y -6 … 4

function TypeWall() {
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 2048 // half of the way around (the texture repeats twice)
    c.height = Math.round(2048 * (WALL_H / (Math.PI * WALL_R)))
    const tex = new CanvasTexture(c)
    tex.colorSpace = SRGBColorSpace
    tex.wrapS = RepeatWrapping
    tex.repeat.set(-2, 1) // seen from inside, so mirror it back
    tex.anisotropy = 8
    return tex
  }, [])

  useEffect(() => {
    let alive = true
    const draw = () => {
      if (!alive) return
      const c = texture.image
      const g = c.getContext('2d')
      const W = c.width
      const H = c.height
      const unit = H / WALL_H // pixels per scene unit
      const yOf = (y) => (WALL_Y + WALL_H / 2 - y) * unit
      g.clearRect(0, 0, W, H)
      // grid: vertical lines all the way round, horizontal ones every half unit
      g.strokeStyle = 'rgba(62, 58, 82, 0.07)'
      g.lineWidth = 2
      for (let i = 0; i < 12; i++) {
        const x = (i + 0.5) * (W / 12)
        g.beginPath()
        g.moveTo(x, 0)
        g.lineTo(x, H)
        g.stroke()
      }
      for (let y = -6; y <= 4; y += 0.5) {
        g.beginPath()
        g.moveTo(0, yOf(y))
        g.lineTo(W, yOf(y))
        g.stroke()
      }
      // the name, outlined, about as wide as the screen behind her on the first view
      const text = 'HYEYEON KIM'
      g.font = '600 100px "Cormorant Upright", serif'
      const fit = (W * 0.36) / g.measureText(text).width
      g.font = `600 ${Math.round(100 * fit)}px "Cormorant Upright", serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.lineWidth = 2
      g.strokeStyle = 'rgba(62, 58, 82, 0.3)'
      g.fillStyle = 'rgba(255, 255, 255, 0.45)'
      g.fillText(text, W / 2, yOf(0.95))
      g.strokeText(text, W / 2, yOf(0.95))
      // fade the wall out toward the top and the bottom
      g.globalCompositeOperation = 'destination-in'
      const fade = g.createLinearGradient(0, 0, 0, H)
      fade.addColorStop(0, 'rgba(0,0,0,0)')
      fade.addColorStop(yOf(3.2) / H, 'rgba(0,0,0,1)')
      fade.addColorStop(yOf(-1.2) / H, 'rgba(0,0,0,1)')
      fade.addColorStop(yOf(-3) / H, 'rgba(0,0,0,0)')
      fade.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = fade
      g.fillRect(0, 0, W, H)
      g.globalCompositeOperation = 'source-over'
      texture.needsUpdate = true
    }
    draw()
    document.fonts.load('600 100px "Cormorant Upright"').then(draw, () => {})
    return () => {
      alive = false
    }
  }, [texture])

  return (
    <mesh position={[0, WALL_Y, 0]} rotation={[0, Math.PI / 2, 0]} renderOrder={-900}>
      <cylinderGeometry args={[WALL_R, WALL_R, WALL_H, 128, 1, true]} />
      <meshBasicMaterial map={texture} transparent side={BackSide} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

// What goes behind her for each choice. Returns null for the v2 look (the plain gradient,
// drawn by Scene3D). `withGradient` says whether the plain gradient should stay underneath.
export function Backdrop({ choice, still }) {
  if (choice === 1) return <Aurora still={still} />
  if (choice === 2) return <Studio />
  if (choice === 3) return <Floaters still={still} />
  if (choice === 4) return <TypeWall />
  return null
}

export const withGradient = (choice) => choice === 0 || choice === 3 || choice === 4
