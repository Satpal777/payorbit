import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const s = await createServer({
  optimizeDeps: { include: ["motion/mini"] },
  server: { host: "127.0.0.1", port: 5249, strictPort: true },
});
await s.listen();
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--disable-gpu"],
});
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [320, 640],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(30000);
    await p.route("**/src/main.tsx", async (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: `
import React from '/node_modules/.vite/deps/react.js';
import DOM from '/node_modules/.vite/deps/react-dom_client.js';
import '/src/style.css';import '/src/makeover.css';import {Invite} from '/src/Invite.tsx';
window.calls=[];DOM.createRoot(document.getElementById("root")).render(React.createElement(Invite,{join:async email=>{window.calls.push(email);return window.calls.length>1}}));
`,
      }),
    );
    await p.goto("http://127.0.0.1:5249/");
    const box = p.getByRole("textbox");
    await box.waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    const send = p.getByRole("button", { name: "Request access" });
    await box.fill("invalid");
    await send.click();
    assert.equal(await p.evaluate(() => window.calls.length), 0);
    await box.fill("friend@example.com");
    await send.click();
    await p.getByRole("alert").waitFor();
    await send.click();
    await p.getByRole("status").waitFor();
    assert.equal(await p.evaluate(() => window.calls.length), 2);
    console.log("Invite verified", width);
    await p.close();
  }
} finally {
  await b.close();
  await s.close();
}
