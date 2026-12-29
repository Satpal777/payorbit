import * as legacy from "legacy-icons";
import * as icons from "simple-icons";
import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("public/logos", { recursive: true });
let entries = [];
for (let i of Object.values({ ...legacy, ...icons })) {
  if (!i.slug || i.slug.length < 3 || !i.path) continue;
  entries.push(i.slug);
  writeFileSync(
    "public/logos/" + i.slug + ".svg",
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#' +
      (parseInt(i.hex.slice(0, 2), 16) > 230 &&
      parseInt(i.hex.slice(2, 4), 16) > 230
        ? "232338"
        : i.hex) +
      '" d="' +
      i.path +
      '"/></svg>',
  );
}
writeFileSync("src/brands.json", JSON.stringify(entries));
console.log(entries.length);
