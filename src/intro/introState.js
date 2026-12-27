import { Matrix4, Object3D, Vector2, Vector3 } from 'three'
import { scroll } from '../scroll.js'

// The opening, before the first screen: a printed photo of Hyeyeon turns into the drawn
// character, then the 3D character takes the drawing's place and jumps out of the print.
// It ends exactly on the first screen, so everything after it is unchanged.
//
// scroll.p runs 0 → 1 through it (see scroll.js). The camera does not move.
//   photo → drawing  the two pictures are matched feature by feature (morph.json holds how
//                    far each point of the photo moves to reach the same point of the
//                    drawing), so eyes stay on eyes while the change spreads from her face
//   drawing → 3D     the 3D character waits behind the print, her eyes on the drawing's eyes,
//                    and is uncovered by a front spreading from the face
//   out of the print the print is a window: parts of her behind it show only inside the
//                    picture, parts in front of it show everywhere
// Every value is worked out from the scroll alone, so scrolling back plays it in reverse.
export const MORPH = [0.08, 0.46]
export const LIFT = [0.44, 0.58]
export const APPEAR = [0.52, 0.64]
export const JUMP = [0.6, 0.94]
// the picture's height as a share of the window, and its most as a share of the width
const PIC_H = 0.7
const PIC_W = 0.8
export const PIC_ASPECT = 0.75
// the first screen's camera (KEYS_WIDE[0] in Scene3D.jsx)
const EYE = new Vector3(0, 0.84, 2.3)
export const AIM_Y = 0.8
const VIEW_H = 2 * 2.3 * Math.tan((15 * Math.PI) / 180)
// the drawing's eyes: the middle between them (from the top left), the distance between them
// as a share of the picture height, and the tilt of the line through them
export const DRAWN = { x: 0.5516, y: 0.4192, gap: 0.1064, tilt: 0.013 }
// the same for the 3D model standing in Idle, in scene units (already scaled to 1.17 tall)
const MODEL = { x: 0.006, y: 1.029, z: 0.09, gap: 0.0698, tilt: 0.022 }
const BEHIND = 0.24 // how far behind the print she waits: deeper than her body

const clamp = (x) => Math.min(1, Math.max(0, x))
export const part = ([a, b], x) => clamp((x - a) / (b - a))
export const smooth = (f) => f * f * (3 - 2 * f)
const mix = (a, b, f) => a + (b - a) * f

// the opening's state this frame, shared with the character
export const intro = {
  p: 0, // follows scroll.p with a little lag
  first: true,
  done: false, // true once she stands on the first screen
  stride: 0, // how much of the mid-air walking pose she shows
  land: 1, // 0 in the air, 1 on the floor (her shadow)
  hasAvatar: false,
  pos: new Vector3(),
  rot: [0, 0, 0],
  scale: 1,
  // the print
  card: { pos: new Vector3(), rot: [0, 0, 0], w: 1, h: 1, fade: 1 },
}
// values the character's material reads (see throughPicture)
export const gate = {
  uGate: { value: 0 },
  uCard: { value: new Matrix4() },
  uCardEye: { value: new Vector3() },
  uHalf: { value: new Vector2() },
  uAppear: { value: 0 },
  uSill: { value: 0 },
}

const target = new Vector3()

function step(p, aspect) {
  const s = intro
  const h = Math.min(PIC_H * VIEW_H, (PIC_W * VIEW_H * aspect) / PIC_ASPECT)
  const w = h * PIC_ASPECT
  const j = part(JUMP, p)
  s.done = p >= 0.999

  // the print: still at first, dips toward the viewer as she gathers herself, is knocked back
  // when she leaves it, then falls away behind her
  const ready = smooth(part([0.52, 0.62], p))
  const kick = smooth(part([0.04, 0.4], j))
  const away = part([0.2, 0.95], j)
  const c = s.card
  c.w = w
  c.h = h
  c.pos.set(0, AIM_Y + 0.02 * h * ready - 0.1 * away * away, 0.05 * ready * (1 - kick) - 0.12 * kick - 1.5 * away * away)
  c.rot = [-0.12 * kick - 0.25 * away * away, 0.04 * ready + 0.2 * away, 0.015 * ready - 0.09 * away]
  c.fade = 1 - smooth(part([0.55, 0.92], j))

  // where she waits: on the line from the camera through the drawing's eyes, so she covers
  // the drawing exactly, at the size that gives the same distance between the eyes
  const far = (EYE.z + BEHIND) / EYE.z
  const size0 = ((DRAWN.gap * h) / MODEL.gap) * far
  target.set((DRAWN.x - 0.5) * w, AIM_Y + (0.5 - DRAWN.y) * h, 0).sub(EYE).multiplyScalar(far).add(EYE)
  const tilt = DRAWN.tilt - MODEL.tilt
  const x0 = target.x - (Math.cos(tilt) * MODEL.x - Math.sin(tilt) * MODEL.y) * size0
  const y0 = target.y - (Math.sin(tilt) * MODEL.x + Math.cos(tilt) * MODEL.y) * size0
  const z0 = target.z - MODEL.z * size0

  // the jump: a small crouch, out and up toward the viewer, then down onto the floor
  const crouch = Math.sin(Math.PI * part([0, 0.16], j))
  const go = smooth(part([0.08, 0.72], j))
  const air = Math.sin(Math.PI * part([0.1, 0.84], j))
  const settle = Math.sin(Math.PI * part([0.8, 1], j))
  s.pos.set(mix(x0, 0, go), mix(y0, 0, go) + 0.03 * air - 0.02 * crouch - 0.012 * settle, mix(z0, 0, go) + 0.4 * air * air)
  s.rot = [0.1 * air, 0.32 * Math.sin(2 * Math.PI * part([0.08, 0.84], j)), mix(tilt, 0, smooth(part([0.05, 0.5], j)))]
  s.scale = mix(size0, 1, go)
  s.stride = smooth(part([0.12, 0.34], j)) * (1 - smooth(part([0.62, 0.88], j)))
  s.land = smooth(part([0.6, 0.9], j))
}

// ---------- the front that spreads from her face ----------

// q: a point on the picture, 0-1 from the bottom left. Returns 0 ahead of the front, 1 behind.
export const FRONT = /* glsl */ `
  float inHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float inNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(inHash(i), inHash(i + vec2(1.0, 0.0)), f.x), mix(inHash(i + vec2(0.0, 1.0)), inHash(i + 1.0), f.x), f.y);
  }
  float inEdge(vec2 q, float amount) {
    vec2 d = (q - vec2(${DRAWN.x.toFixed(4)}, ${(1 - DRAWN.y).toFixed(4)})) * vec2(${PIC_ASPECT}, 1.0);
    float n = inNoise(q * vec2(4.5, 6.0)) * 0.65 + inNoise(q * vec2(13.0, 17.0)) * 0.35;
    return amount * 1.24 - length(d) - n * 0.22;
  }
  float inFront(vec2 q, float amount, float soft) { return smoothstep(0.0, soft, inEdge(q, amount)); }
`

// Lets the character be seen through the print: added to her own material, which otherwise
// stays as it is. Switched off (uGate 0) as soon as the opening is over.
export function throughPicture(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, gate)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vInWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvInWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vInWorld;
        uniform float uGate;
        uniform mat4 uCard;
        uniform vec3 uCardEye;
        uniform vec2 uHalf;
        uniform float uAppear;
        uniform float uSill;
        ${FRONT}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (uGate > 0.5) {
          vec3 a = (uCard * vec4(vInWorld, 1.0)).xyz;
          // where the line from the camera to this point crosses the print
          vec2 hit = uCardEye.xy + (a.xy - uCardEye.xy) * (uCardEye.z / max(1e-4, uCardEye.z - a.z));
          if (a.z < -uSill && (abs(hit.x) > uHalf.x || abs(hit.y) > uHalf.y)) discard;
          if (uAppear < 1.0 && inFront(hit / (2.0 * uHalf) + 0.5, uAppear, 0.03) <= inHash(gl_FragCoord.xy) * 0.98 + 0.01) discard;
        }`,
      )
  }
  material.customProgramCacheKey = () => 'through-picture'
  material.needsUpdate = true
}

// ---------- the clock ----------

const pose = new Object3D()

// eye: where the camera is (it can still be on its way back from further down the page).
// Works the opening out for this frame; called once, before anything that shows it.
export function tick(aspect, eye, dt, still) {
  const s = intro
  if (still || s.first) s.p = scroll.p
  // a leap back up from further down: she stays as she is until the camera is back in front
  else if (s.p === 1 && scroll.p < 1 && eye.distanceTo(EYE) > 0.12) s.p = 1
  // a leap down past the first screen hurries through the rest, before the camera is far off
  else s.p += (scroll.p - s.p) * (1 - Math.exp(-Math.min(dt, 0.1) * (scroll.t > 0.15 ? 25 : 7)))
  if (Math.abs(scroll.p - s.p) < 0.0005) s.p = scroll.p
  s.first = false
  step(s.p, aspect)
  pose.position.copy(s.card.pos)
  pose.rotation.set(...s.card.rot)
  pose.updateMatrix()
  gate.uCard.value.copy(pose.matrix).invert()
  gate.uCardEye.value.copy(eye).applyMatrix4(gate.uCard.value)
  gate.uHalf.value.set(s.card.w / 2, s.card.h / 2)
  // until the 3D model has loaded the drawing stays in the picture
  gate.uAppear.value = s.hasAvatar ? part(APPEAR, s.p) : 0
  // as she steps through, the rest of her follows at once: no leg is left cut by the frame
  gate.uSill.value = 0.9 * smooth(part([0.635, 0.655], s.p))
  // once the print has faded there is no window left to look through
  gate.uGate.value = s.done || s.card.fade <= 0 ? 0 : 1
}
