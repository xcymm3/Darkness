// The mark itself keeps its original silhouette. A second layer carries the
// smaller sparks and shards so the socket, hit area and affixes never move.
const ornament = [
  '<path fill="#ffaf50" d="M12 36q-9-7 0-16l-1 7 4-2ZM44 22q-2-7 6-11l-1 7Z"/>',
  '<path fill="#c6faff" d="M8 13l2 7 6 2-6 2-2 7-2-7-6-2 6-2ZM53 36l3 6 6 2-6 2-3 6-2-6-5-2 5-2Z"/>',
  '<path fill="#faf0ff" d="M44 1 29 19l7 1-8 16 17-20-8-1ZM19 33 7 43l6 1-8 13 16-16-7-1Z"/>',
  '<g fill="#d5ff86"><circle cx="16" cy="33" r="4"/><circle cx="48" cy="18" r="3"/><circle cx="42" cy="27" r="1.8"/></g>',
  '<path fill="#a2fff7" d="M0 18q23-12 39 1Q18 12 0 21ZM16 45q28 6 47-5-8 14-47 5Z"/>',
  '<path fill="#ed99fc" d="M4 16q18-14 27-11L19 8 15 13l3-5ZM60 48q-18 14-27 11l12-3 4-5-3 5Z"/>',
]

export function livingIcon(t: number, key: string, size = 64) {
  const use = `<use href="#${key}"/>`
  if (!ornament[t]) return use
  return `<g class="essence essence-${t}">${use}<g transform="scale(${size / 64})"><g class="mote" style="transform-origin:32px 32px">${ornament[t]}</g></g></g>`
}
