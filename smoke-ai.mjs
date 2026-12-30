import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5216, host: "127.0.0.1", strictPort: true },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
});
try {
  for (const width of [390, 1300]) {
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    p.on("pageerror", console.error);
    p.setDefaultTimeout(12000);
    await p.route("**/src/main.tsx", async (route) => {
      const res = await route.fetch();
      await route.fulfill({
        response: res,
        body: (await res.text()).replace(
          "initial: sample()",
          "initial: {items:[],budget:10000}, api:window.mockApi",
        ),
      });
    });
    await p.addInitScript(() => {
      window.calls = [];
      const row = {
        name: "Example Music",
        amount: 89,
        currency: "INR",
        date: "",
        rate: "",
        category: "Technology",
        mode: "",
        method: "",
        flag: "no",
        notes: "",
      };
      window.mockApi = async (path, body) => {
        window.calls.push({ path, body });
        if (path === "book") return { rev: 1 };
        if (body.focus)
          return {
            items: [
              {
                ...body.focus,
                date: "2028-01-15",
                rate: "Monthly",
                mode: "Autopay",
              },
            ],
          };
        return {
          items: [
            {
              ...row,
              name: "Fuel",
              amount: 350,
              date: "2028-01-01",
              rate: "One-time",
              mode: "Manual",
              category: "Travel",
            },
            row,
          ],
        };
      };
    });
    await p.goto("http://127.0.0.1:5216/");
    await p.getByText("AI assistant", { exact: true }).first().click();
    const box = p.locator("textarea");
    await box.fill("UPI PIN 1234");
    await p.getByRole("button", { name: "Send", exact: true }).click();
    await p.getByRole("alert").waitFor();
    assert.equal(await p.evaluate(() => window.calls.length), 0);
    await box.fill(
      "Fuel ₹350 today and Example Music ₹89 card 4111 1111 1111 1111",
    );
    await p.getByRole("button", { name: "Send", exact: true }).click();
    await p.getByText("Identifiers masked").waitFor();
    assert.equal(await p.evaluate(() => window.calls.length), 0);
    await p.getByRole("button", { name: "Send masked message" }).click();
    await p.getByText("1 need details").waitFor();
    assert(
      !JSON.stringify(await p.evaluate(() => window.calls)).includes("4111"),
    );
    await box.fill("Monthly on 15th autopay");
    await p.getByRole("button", { name: "Send", exact: true }).click();
    await p.getByText("2 ready", { exact: true }).waitFor();
    assert.equal(
      await p.evaluate(() => window.calls.at(-1).body.focus.name),
      "Example Music",
    );
    assert.equal(
      await p.evaluate(() => window.calls.some((c) => c.path === "book")),
      false,
    );
    await p.screenshot({ path: "/tmp/beta-" + width + ".png" });
    await p.getByRole("button", { name: "Review 2", exact: true }).click();
    await p.getByText("Review drafts").waitFor();
    await p.getByRole("button", { name: "Save 2 payments" }).click();
    await p.getByText("Saved", { exact: true }).waitFor();
    assert.equal(
      await p.evaluate(() => window.calls.at(-1).body.book.items.length),
      2,
    );
    console.log("Beta chat verified", width);
  }
} finally {
  await browser.close();
  await server.close();
}
