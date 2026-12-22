/**
 * Three.js integration. Place this file beside Cream-Idle-Walk.glb.
 *
 * import * as THREE from 'three';
 * import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
 * import { attachScrollWalk } from './Cream-Idle-Walk.mjs';
 * const gltf = await new GLTFLoader().loadAsync(new URL('./Cream-Idle-Walk.glb', import.meta.url).href);
 * scene.add(gltf.scene);
 * const avatar = attachScrollWalk(THREE, gltf);
 * // In the existing animation loop, before rendering, call avatar.update(deltaSeconds).
 * // On teardown call avatar.dispose().
 *
 * Defaults to in-place walking on downward scroll. For a side view with forward
 * travel, rotate gltf.scene around Y and set travel to a distance in scene units.
 */
export function attachScrollWalk(THREE, gltf, { scroller = window, travel = 0 } = {}) {
  const model = gltf.scene;
  const mixer = new THREE.AnimationMixer(model);
  function action(name) {
    const clip = gltf.animations.find(c => c.name === name);
    if (!clip) throw new Error('Missing animation: ' + name);
    return mixer.clipAction(clip);
  }
  const idle = action('Idle'), walk = action('Walk');
  const origin = model.position.clone();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const element = scroller === window ? document.scrollingElement : scroller;
  const top = () => Math.max(0, element.scrollTop);
  let y = top(), remaining = 0, blend = 0;
  function place() {
    if (!travel) return;
    const progress = Math.min(1, y / Math.max(1, element.scrollHeight - element.clientHeight));
    model.position.copy(origin);
    model.translateZ(travel * progress);
  }
  function onScroll() {
    const next = top();
    if (next > y) remaining = 0.14;
    if (next < y) remaining = 0;
    y = next;
    place();
  }
  idle.play();
  walk.setEffectiveWeight(0).play();
  walk.paused = true;
  mixer.update(0);
  place();
  scroller.addEventListener('scroll', onScroll, { passive: true });
  return {
    update(deltaSeconds) {
      const dt = Math.max(0, Math.min(0.08, deltaSeconds));
      const moving = !motion.matches && remaining > 0;
      if (moving && blend === 0) walk.time = 0;
      blend = moving ? Math.min(1, blend + dt / 0.21) : Math.max(0, blend - dt / 0.32);
      remaining = Math.max(0, remaining - dt);
      const weight = blend * blend * (3 - 2 * blend);
      walk.paused = blend === 0;
      walk.setEffectiveWeight(weight);
      idle.setEffectiveWeight((1 - weight));
      mixer.update(motion.matches ? 0 : dt);
    },
    dispose() {
      scroller.removeEventListener('scroll', onScroll);
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    }
  };
}
