// Experience and work keep one file per item in content/; they are shown newest first by
// their start date ("2025.10"), so adding one is just adding a file.
const newestFirst = (files) =>
  Object.entries(files)
    .sort(([pathA, a], [pathB, b]) => b.start.localeCompare(a.start) || pathB.localeCompare(pathA))
    .map(([, item]) => item)
export const timeline = newestFirst(import.meta.glob('../content/experience/*.json', { eager: true, import: 'default' }))
export const works = newestFirst(import.meta.glob('../content/work/*.json', { eager: true, import: 'default' }))
