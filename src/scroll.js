// Shared scroll position for the 3D scene. The page writes `t`; the scene reads it every
// frame. t runs through the page in steps:
//   0      the opening: the first screen is held while `p` runs 0 → 1 (see Intro.jsx)
//   0 → 1  first screen → start of the experience section
//   1 → 2  through the experience section
//   2 → 3  end of experience → start of the works section
//   3 → 4  through the works section (cards slide sideways on wide screens)
// `top` is the height (CSS pixels) of the strip above the card pane on narrow screens, so
// the scene can put her in the middle of it; 0 on wide screens. `over` is true while the
// scene stands in front of the cards and only that strip of it shows.
//
// For her walk on narrow screens:
//   signs        the words on the signposts, in the order she passes them
//   jobs, marks  the shares of the scroll through the pane (0-1) at which each job, and the
//                work, interests and contact cards, are being read (null: not measured yet)
//   pace         how fast the path moves under her, in scene units a second (Road.jsx)
export const scroll = { t: 0, p: 0, top: 0, over: false, signs: null, jobs: null, marks: null, pace: 0 }

function clamp01(x) {
  return Math.min(1, Math.max(0, x))
}

// top of an element measured from the top of the page
function top(el) {
  return el.getBoundingClientRect().top + window.scrollY
}

// The scroll positions, in pixels, at which the parts of the page begin. introEl is the tall
// block that holds the first screen (heroEl) in place during the opening. strip and rise (narrow
// screens): the height left for her above the card pane, and how far the cards scroll in it.
export function measure(introEl, heroEl, resumeEl, worksEl, strip, rise) {
  const vh = window.innerHeight
  const resume = top(resumeEl)
  const works = top(worksEl)
  const pane = works - strip
  return {
    hero: top(introEl) + introEl.offsetHeight - heroEl.offsetHeight,
    resume,
    resumeEnd: resume + resumeEl.offsetHeight - vh,
    pane,
    end: strip ? pane + rise : works + worksEl.offsetHeight - vh,
  }
}

// progress through the opening; 1 when there is none (no WebGL)
export function introAt({ hero }, y) {
  return hero < 1 ? 1 : clamp01(y / hero)
}

// t at scroll position y
export function pageAt({ hero, resume, resumeEnd, pane, end }, y) {
  const share = (from, to) => clamp01((y - from) / Math.max(1, to - from))
  if (y < resume) return share(hero, resume)
  if (y < resumeEnd) return 1 + share(resume, resumeEnd)
  if (y < pane) return 2 + share(resumeEnd, pane)
  return 3 + share(pane, end)
}
