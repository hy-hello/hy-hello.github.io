// Shared scroll position for the 3D scene. The page writes `t`; the scene reads it every
// frame. t runs through the page in steps:
//   0      the opening: the first screen is held while `p` runs 0 → 1 (see Intro.jsx)
//   0 → 1  first screen → start of the experience section
//   1 → 2  through the experience section
//   2 → 3  end of experience → start of the works section
//   3 → 4  through the works section (cards slide sideways on wide screens)
// `top` is the height (CSS pixels) of the strip above the card pane on narrow screens, so
// the scene can put her in the middle of it; 0 on wide screens.
export const scroll = { t: 0, p: 0, top: 0 }

function clamp01(x) {
  return Math.min(1, Math.max(0, x))
}

// top of an element measured from the top of the page
function top(el) {
  return el.getBoundingClientRect().top + window.scrollY
}

// introEl is the tall block that holds the first screen (heroEl) in place during the opening
function introEnd(introEl, heroEl) {
  return top(introEl) + introEl.offsetHeight - heroEl.offsetHeight
}

// progress through the opening; 1 when there is none (reduced motion, no WebGL)
export function measureIntro(introEl, heroEl) {
  const end = introEnd(introEl, heroEl)
  return end < 1 ? 1 : clamp01(window.scrollY / end)
}

export function measure(introEl, heroEl, resumeEl, worksEl) {
  const y = window.scrollY
  const vh = window.innerHeight
  const rTop = top(resumeEl)
  const rEnd = rTop + resumeEl.offsetHeight - vh
  const wTop = top(worksEl)
  const wEnd = wTop + worksEl.offsetHeight - vh
  const start = introEnd(introEl, heroEl)
  if (y < rTop) return clamp01((y - start) / Math.max(1, rTop - start))
  if (y < rEnd) return 1 + clamp01((y - rTop) / Math.max(1, rEnd - rTop))
  if (y < wTop) return 2 + clamp01((y - rEnd) / Math.max(1, wTop - rEnd))
  return 3 + clamp01((y - wTop) / Math.max(1, wEnd - wTop))
}
