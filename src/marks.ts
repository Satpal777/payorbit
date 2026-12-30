import artwork from "./india.json" with { type: "json" };
// Compact drawings for small cells where a site's favicon is a wordmark or too small.
const shapes: Record<string, string> = {
  statebankofindia:
    '<path fill="#00a9e0" d="M11 23a11 11 0 1 1 2 0v-8a3.2 3.2 0 1 0-2 0z"/>',
  bankofindia:
    '<path fill="#ef7726" d="M12 0l2.9 8.5H24l-7.4 5.4 2.9 9L12 17.4 4.5 23l2.9-9L0 8.5h9.1z"/><circle cx="12" cy="12.6" r="3.5" fill="#087eb3"/><path fill="white" d="M10 12l2-2 2 2-2 3z"/>',
  hdfcbank:
    '<path fill="#ed1c24" fill-rule="evenodd" d="M1 1h22v22H1zM5 5v14h14V5z"/><path fill="#fff" d="M11 0h2v24h-2zM0 11h24v2H0z"/><path fill="#004c8f" d="M8 8h8v8H8z"/>',
  kotak:
    '<circle cx="12" cy="12" r="11.5" fill="#003465"/><path stroke="#ed1b2e" stroke-width="3" d="M12 4v16"/><path fill="none" stroke="white" stroke-width="2" d="M12 12C3-1-1 25 12 12S21 25 12 12"/>',
  pnb: '<circle cx="12" cy="12" r="11" fill="#a20d45"/><path fill="#ffcc21" d="M6 18V9l4-3v4q7-6 8 0t-8 5v3z"/><circle cx="14" cy="11.4" r="1.9" fill="#a20d45"/>',
  unionbank:
    '<path fill="#0063a7" d="M1 3h5v12q0 4 5 2l-3 5q-7 0-7-7zM9 3h5v10l-5 4z"/><path fill="#ed1c24" d="M17 3h6v12q0 9-14 7l6-5q2 0 2-3z"/>',
  indianbank:
    '<g fill="#ffbf00">' +
    Array.from(
      { length: 6 },
      (_, i) =>
        '<path transform="rotate(' +
        60 * i +
        ' 12 12)" d="M12 1l4 3-4 7-4-7z"/>',
    ).join("") +
    '</g><circle cx="12" cy="12" r="3" fill="#0761ae"/>',
  bankofmaharashtra:
    '<rect width="24" height="24" rx="5" fill="#1261a5"/><path fill="#fff" d="M2 11L12 4l10 7-10-3zM4 12h3v6H4zm6 0h4v6h-4zm7 0h3v6h-3zM3 19h18v2H3z"/>',
  centralbankofindia:
    '<g stroke-width="3" fill="none" transform="rotate(-40 12 12)"><rect x="1.5" y="7" width="13" height="10" rx="5" stroke="#1475b8"/><rect x="9.5" y="7" width="13" height="10" rx="5" stroke="#ed1c24"/></g>',
  punjabandsindbank:
    '<rect width="24" height="24" rx="5" fill="#ffda24"/><g fill="#007551"><path d="M3 17Q3 8 12 8q-1 8-9 9m9 2q0-9 9-10-1 9-9 10M11 7q1-5 6-5 0 5-6 5"/></g>',
  federalbank:
    '<rect width="24" height="24" rx="4" fill="#004780"/><path fill="#ffbf00" d="M4 5h17l-3 4H1zm3 5h13l-3 4H4zm3 5h9l-3 4H7z"/>',
  yesbank:
    '<path fill="#1361a1" d="M2 9h5l5 9-2 4z"/><path fill="#e52240" d="M8 16L23 1 11 22z"/>',
  idbibank:
    '<circle fill="#008776" cx="12" cy="12" r="11"/><circle fill="white" cx="12" cy="12" r="8"/><path fill="#ef7128" d="M11 6q-10 8 0 12zm2 0q10 8 0 12z"/>',
  bandhanbank:
    '<circle fill="#d72329" cx="12" cy="12" r="11"/><path fill="#fff" d="M12 1Q4 9 12 16Q20 9 12 1"/>',
  blinkit:
    '<rect width="24" height="24" rx="5" fill="#ffcc32"/><path fill="#158744" d="M13 2L5 14h6l-1 8 9-13h-7z"/>',
  tatacliq:
    '<path fill="#ca206d" fill-rule="evenodd" d="M12 1a11 11 0 1 0 0 22 11 11 0 1 0 0-22m0 5a6 6 0 1 1 0 12 6 6 0 1 1 0-12"/><path fill="#562994" d="M12 12l11 3-5 2-2 6z"/>',
  dmart:
    '<path fill="#007544" d="M2 6h20l-3 11H5z"/><path stroke="white" stroke-width="2" fill="none" d="M8 5l4 8 4-8"/><circle cx="7" cy="20" r="2" fill="#007544"/><circle cx="17" cy="20" r="2" fill="#007544"/>',
};
export const localMarks = new Map(Object.entries(artwork));
for (const [id, body] of Object.entries(shapes))
  localMarks.set(
    id,
    "data:image/svg+xml," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
          body +
          "</svg>",
      ),
  );
