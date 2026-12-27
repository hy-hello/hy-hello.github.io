import { timeline } from '../content.js'

// The plan of her walk on narrow screens: how far along the path she is at each point of the
// page, which signpost stands there, and from which side the camera sees it. A big signpost
// marks each part of the page (experience, work, interests, contact) and a small one each
// job, so the path has as many as content/experience has files. Distances are in scene units
// (she is 1.17 tall).
const JOB_GAP = 1.7 // from one job to the next: room for the longest board
const n = timeline.length
const experience = 5
const jobs = timeline.map((_, i) => experience + 2.8 + i * JOB_GAP)
const work = (jobs.at(-1) ?? experience) + 2.2
const interests = work + 2.8
const contact = interests + 3.8
// what she passes while the card pane scrolls, in order
const stops = [...jobs, work, interests, contact]
export const TRAIL_END = contact + 8.5
// The bends of the path are counted from its end, so that the last stops look the same however
// many jobs there are: from the front, at the last one, she hides the two signposts before it
export const BENDS_FROM = contact - 26.8
// the stone tower from her photo waits just before the last signpost
export const TOWER = { s: contact - 2.6, side: 1.75 }

// Camera angles around her at the stops, in degrees (see KEYS_WIDE in Scene3D.jsx). Along
// the jobs the camera drifts from ahead of her to beside her.
export const AZ = {
  experience: -42,
  job: (i) => -36 - 56 * (n > 1 ? i / (n - 1) : 0),
  work: -118,
  interests: -76,
  contact: 0,
}

// Where each signpost stands, seen from her at its stop: `side` to her left, and far enough
// ahead that its board shows beside her, `x` to the right of her on the screen, instead of
// behind her. It is turned to face the camera of that moment. (Seen from straight ahead, at
// the contact stop, only `side` counts.)
const SIDE = 0.7
function sign(big, stop, az, x, side = SIDE) {
  const a = (az * Math.PI) / 180
  const across = -Math.sin(a)
  const ahead = across > 0.3 ? (x - side * Math.cos(a)) / across : 0
  return { big, stop, side, ahead, face: a }
}
export const SIGNS = [
  sign(true, experience, AZ.experience, 0.48),
  ...jobs.map((s, i) => sign(false, s, AZ.job(i), 0.53)),
  sign(true, work, AZ.work, 0.56),
  sign(true, interests, AZ.interests, 0.56),
  sign(true, contact, AZ.contact, 0, 0.64),
]

// The shares of the scroll through the card pane (0-1) at which each job, then work,
// interests and contact are being read. App.jsx measures them; until then they are guesses.
const clean = (list) => {
  let last = -0.001
  return list.map((x) => (last = Math.max(last + 0.001, x)))
}
const guess = { jobs: jobs.map((_, i) => (0.62 * i) / n), parts: [0.7, 0.82, 1] }
// Some cards are much shorter than others. So that she does not have to run past those, their
// signposts are moved apart until about this share of the scroll lies between any two.
const ROOM = 0.075
function spread(list) {
  const xs = [...list]
  const end = xs.length - 1
  const room = Math.min(ROOM, 0.8 / end)
  for (let k = 0; k < 40; k++) {
    for (let i = 1; i <= end; i++) {
      const lack = room - (xs[i] - xs[i - 1])
      if (lack <= 0) continue
      // the first and the last stay at the two ends of the pane
      if (i > 1) xs[i - 1] -= i < end ? lack / 2 : lack
      if (i < end) xs[i] += i > 1 ? lack / 2 : lack
    }
  }
  return clean(xs)
}
let known = {}
export function reading(marks, jobMarks) {
  if (known.jobs && known.marks === marks && known.jobMarks === jobMarks) return known
  const at = jobMarks?.length === n ? jobMarks : guess.jobs
  const xs = spread([...at, ...(marks?.length === 3 ? marks : guess.parts)])
  known = { marks, jobMarks, jobs: xs.slice(0, n), parts: xs.slice(n) }
  return known
}

// From one signpost to the next she goes slowly at first, so that a board stays in the picture
// while its card is read, and faster toward the end. The path never stands still while the
// page moves.
const LINGER = 0.65 // her speed as she leaves a signpost, as a share of the average
const onward = (f) => LINGER * f + (1 - LINGER) * f * f

// how far along the path she is, from the scroll (scroll.js)
export function distance(t, marks, jobMarks) {
  if (t < 2) return experience * Math.min(1, Math.max(0, (t - 0.1) / 1.9))
  if (t < 3) return experience + (stops[0] - experience) * (t - 2)
  const { jobs: jobShares, parts } = reading(marks, jobMarks)
  const xs = [...jobShares, ...parts]
  const w = t - 3
  const i = xs.findIndex((x) => w <= x) // the stop she is coming to
  if (i === 0) return stops[0]
  if (i < 0) return contact
  return stops[i - 1] + onward((w - xs[i - 1]) / (xs[i] - xs[i - 1])) * (stops[i] - stops[i - 1])
}
