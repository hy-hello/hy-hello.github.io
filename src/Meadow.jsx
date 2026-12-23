import { useEffect, useMemo } from 'react'
import {
  Color, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, OneFactor, PlaneGeometry, ShaderMaterial, Sphere, Vector3, ZeroFactor,
} from 'three'
import { SHEET } from './flowerbeds.js'
import { GROW, alive } from './planted.js'

// The meadow along her path (narrow screens): thousands of daffodils, small wild flowers and
// tufts of grass. Nobody can touch them, so they are not shapes but pictures of the shapes,
// all on one sheet (assets/models/road-kit/bake-meadow.html), each on a card that turns to the
// camera. That is several times lighter on phones. (Trees are the other way round: a card as
// large as a tree costs more than its shape, so Grove.jsx keeps those.) What grows where is
// worked out in flowerbeds.js.

const SPAN = 1.2 // how much of a plant 1 tall a picture shows

// one card for each plant of a bay, all in one draw
function bayGeometry(card, plants) {
  const g = new InstancedBufferGeometry()
  g.index = card.index
  g.setAttribute('position', card.attributes.position)
  g.setAttribute('uv', card.attributes.uv)
  g.setAttribute('plant', new InstancedBufferAttribute(new Float32Array(plants.flatMap((q) => [q.x, q.z, q.tall, q.lean])), 4))
  // every other one is mirrored
  g.setAttribute('picture', new InstancedBufferAttribute(new Float32Array(plants.flatMap((q, i) => [q.picture, i % 2])), 2))
  g.instanceCount = plants.length
  g.boundingSphere = new Sphere().setFromPoints(plants.map((q) => new Vector3(q.x, 0.1, q.z)))
  g.boundingSphere.radius += 0.3
  return g
}

function cardMaterial(sheet) {
  return new ShaderMaterial({
    uniforms: { uSheet: { value: sheet }, ...alive, fogColor: { value: new Color() }, fogNear: { value: 1 }, fogFar: { value: 20 } },
    fog: true,
    // the edges are smoothed by the canvas's own antialiasing. What is behind a card never
    // shows through the canvas itself, so its alpha is left alone
    alphaToCoverage: true,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: ZeroFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    vertexShader: /* glsl */ `
      attribute vec4 plant; // x, z, height, lean
      attribute vec2 picture; // its place on the sheet, and whether it is mirrored
      varying vec2 vUv;
      #include <fog_pars_vertex>
      ${GROW}
      void main() {
        vec3 foot = vec3(plant.x, 0.0, plant.y);
        vec2 q = position.xy;
        float bend = picture.x < ${SHEET.grass}.0 ? 0.045 : 0.09;
        q.x += q.y * plant.w + gust(foot) * bend * q.y * q.y;
        q *= plant.z * grown(foot) * nearAndFar(foot);
        // it stands upright and faces the camera
        vec4 mvPosition = modelViewMatrix * vec4(foot, 1.0);
        mvPosition.xyz += vec3(q.x, 0.0, 0.0) + viewMatrix[1].xyz * q.y;
        gl_Position = projectionMatrix * mvPosition;
        vec2 at = vec2(mix(uv.x, 1.0 - uv.x, picture.y), 1.0 - uv.y);
        vUv = (vec2(mod(picture.x, 4.0), floor(picture.x / 4.0)) + at) / 4.0;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSheet;
      varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        vec4 c = texture2D(uSheet, vUv);
        // (the thin leaves are faint in the small copies of the picture, so they are made stronger)
        if (c.a < 0.1) discard;
        gl_FragColor = vec4(c.rgb / c.a, min(1.0, c.a * 1.9)); // (its colors are stored times alpha)
        #include <fog_fragment>
      }`,
  })
}

export function Meadow({ bays, sheet }) {
  const look = useMemo(() => cardMaterial(sheet), [sheet])
  const shapes = useMemo(() => {
    const card = new PlaneGeometry(SPAN, SPAN).translate(0, SPAN / 2, 0)
    return bays.map((plants) => bayGeometry(card, plants))
  }, [bays])
  useEffect(() => () => look.dispose(), [look])
  useEffect(() => () => shapes.forEach((g) => g.dispose()), [shapes])
  return shapes.map((g, i) => <mesh key={i} geometry={g} material={look} />)
}
