import fs from "node:fs";
const read = (f) => fs.readFileSync("demo/" + f, "utf8");
const base = (f) => fs.readFileSync("demo/" + f, "base64");
let html = read("index.html")
  .replace(/<link rel="(manifest|apple-touch-icon)"[^>]+>/g, "")
  .replace(
    /<link rel="stylesheet".*?href="\/(.*?)">/,
    (_, f) =>
      "<style>" +
      read(f).replace(
        /url\(["']?\/(assets\/.*?woff2)["']?\)/g,
        (_, f) => "url(data:font/woff2;base64," + base(f) + ")",
      ) +
      "</style>",
  );
const logos = Object.fromEntries(
  fs
    .readdirSync("demo/logos")
    .map((f) => [
      f.slice(0, -4),
      "data:image/svg+xml;base64," + base("logos/" + f),
    ]),
);
html = html.replace(
  /<script type="module".*?src="\/(.*?)"><\/script>/,
  (_, f) =>
    '<script type="module">window.logos=' +
    JSON.stringify(logos) +
    ";" +
    read(f).replaceAll("</script", "<\\/script") +
    "</script>",
);
fs.writeFileSync(
  "PayOrbit-Demo.html",
  html.replaceAll("/192.png", "data:image/png;base64," + base("192.png")),
);
