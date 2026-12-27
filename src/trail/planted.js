import { ShaderChunk } from 'three'

// What the plants along her path have in common (narrow screens): they come up as she sets
// off, sway in the wind and make way for the camera. All of it is worked out on the graphics
// card, from where each one stands, so nothing has to be placed again while she walks.

// shared by every material here; Grove.jsx keeps them up to date
export const alive = { uWind: { value: 0 }, uShown: { value: 0 }, uFar: { value: 20 } }

// foot: where the plant stands, in the space of the group they are all in
export const GROW = /* glsl */ `
  uniform float uWind;
  uniform float uShown;
  uniform float uFar;
  float gust(vec3 foot) {
    return sin(uWind * 1.3 + foot.x * 1.1 + foot.z * 0.7) + 0.5 * sin(uWind * 2.9 + foot.x * 2.3);
  }
  // each comes up at its own moment (spring in kit.js)
  float grown(vec3 foot) {
    float late = fract(sin(dot(foot.xz, vec2(12.99, 78.23))) * 437.6);
    float up = clamp((uShown - 0.06 - late * 0.3) / 0.35, 0.0, 1.0) - 1.0;
    return max(0.0, 1.0 + 2.2 * up * up * up + 1.2 * up * up);
  }
  // small plants: gone right in front of the lens, and in the haze
  float nearAndFar(vec3 foot) {
    float off = distance((modelMatrix * vec4(foot, 1.0)).xz, cameraPosition.xz);
    return smoothstep(0.5, 1.3, off) * (1.0 - smoothstep(uFar * 0.55, uFar, off));
  }
  // a tree gets out of the way when it is about to brush the lens or would stand between the
  // camera and her (she is at the middle of the scene)
  float outOfTheWay(vec3 foot) {
    vec2 at = (modelMatrix * vec4(foot, 1.0)).xz;
    vec2 eye = cameraPosition.xz;
    float span = length(eye);
    float near = clamp((distance(at, eye) - 0.6) / 0.7, 0.0, 1.0);
    float ahead = dot(at, eye) / span;
    if (ahead < 0.3 || ahead > span) return near;
    float beside = abs(at.x * eye.y - at.y * eye.x) / span;
    return near * clamp((beside - 1.1) / 0.6, 0.0, 1.0);
  }`

// Makes one of three's materials do the same for instances. bend: how far the wind moves its
// tip; tree: whether it makes way like a tree or like a small plant. Leaves are lit by the
// direction set in the model whichever side shows, or the back of every other leaf would turn
// dark.
export function planted(material, bend, tree) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, alive, { uBend: { value: bend } })
    shader.vertexShader =
      `uniform float uBend;\n${GROW}\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 foot = instanceMatrix[3].xyz;
        transformed.x += gust(foot) * uBend * position.y * position.y;
        transformed *= grown(foot) * ${tree ? 'outOfTheWay' : 'nearAndFar'}(foot);`,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
    )
  }
  material.customProgramCacheKey = () => (tree ? 'planted-tree' : 'planted-small')
  return material
}
