import { clamp, random } from './kit.js'

// Where the flowers and the grass along her path grow (narrow screens); Meadow.jsx draws them.

const FLOWERS = 4200
const BEDS = 230
const TUFTS = 2500
// the meadow is planted in stretches of about this length, and only those in the picture are
// drawn
const BAY = 5.2
// until here along the path the camera is close by
const CLOSE_UP = 6.5
// where each kind begins on the sheet of pictures, which has 4 of each
export const SHEET = { yellow: 0, pale: 4, wild: 8, grass: 12 }
const WILD = [0, 0, 1, 2, 3] // white ones are twice as common as each of the other colors

// How thick the flowers stand, 0 to 1, at distance s along the path and `side` to her left:
// thickest along the boardwalk, then in drifts with grass showing between them. On her right,
// where the camera is, they keep to the edge.
function thick(s, side) {
  const away = Math.abs(side) - 0.56
  const drift = 0.5 + 0.5 * Math.sin(s * 1.15 + side * 1.9) * Math.sin(s * 0.62 - side * 1.3 + 2)
  const edge = Math.exp(-((away / 0.42) ** 2))
  const field = (0.16 + 0.84 * clamp(drift * 2.1 - 0.5)) * (1 - clamp((away - (side > 0 ? 2.6 : 1.5)) / 1.4))
  return Math.max(edge * (0.45 + 0.55 * drift), field)
}

// Everything that grows in the meadow: a list of plants for each bay (see BAY), and the shade
// under the thickest of them. free(x, z, room): whether nothing else stands there.
export function plantMeadow(place, from, to, free) {
  const rnd = random(17)
  const p = { x: 0, z: 0, h: 0 }
  const count = Math.ceil((to - from) / BAY)
  const bays = Array.from({ length: count }, () => [])
  const beds = []
  const add = (s, side, plant) => {
    place(s, side, p)
    bays[Math.min(count - 1, Math.floor(((s - from) / (to - from)) * count))].push({ x: p.x, z: p.z, lean: 0, ...plant })
  }
  // tries spots until enough of them fall where flowers grow
  const sow = (many, reach, room, each) => {
    for (let left = many, k = 0; left > 0 && k < many * 40; k++) {
      const s = from + rnd() * (to - from)
      const side = (k % 5 < 3 ? 1 : -1) * (0.56 + rnd() ** 1.5 * reach)
      if (rnd() > thick(s, side)) continue
      place(s, side, p)
      if (!free(p.x, p.z, room)) continue
      each(s, side)
      left--
    }
  }
  const any = () => Math.floor(rnd() * 4)
  sow(FLOWERS, 4, 0.16, (s, side) => {
    // each drift has its own kind, with a few strays in it
    const hue = Math.sin(s * 0.83 + side * 1.4 + 1) + Math.sin(s * 0.37 - side * 0.9) + (rnd() - 0.5) * 1.1
    // where the camera is far away and the picture is cut off below her feet, those in front
    // of her stay low
    const low = side > 0 ? 1 : s < CLOSE_UP ? 0.85 : 0.62
    if (rnd() < 0.3) add(s, side, { tall: (0.07 + rnd() * 0.05) * (0.5 + low / 2), picture: SHEET.wild + WILD[Math.floor(rnd() * WILD.length)] })
    else add(s, side, { tall: (0.165 + rnd() * 0.095) * low, lean: (rnd() - 0.5) * 0.25, picture: (hue > -0.25 ? SHEET.yellow : SHEET.pale) + any() })
  })
  sow(BEDS, 3.2, 0, (s, side) => {
    if (thick(s, side) > 0.5) beds.push({ x: p.x, z: p.z, size: 0.22 + rnd() * 0.2 })
  })
  // grass: thick along the path, thinner away from it
  for (let i = 0; i < TUFTS; i++) {
    const side = (i % 2 ? 1 : -1) * (0.5 + rnd() ** 2.2 * 3.4)
    add(from + rnd() * (to - from), side, { tall: 0.07 + rnd() * 0.08, picture: SHEET.grass + any() })
  }
  return { bays, beds }
}
