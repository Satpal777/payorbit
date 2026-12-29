import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
});
try {
  for (const width of [1380, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 930 } });
    p.on("pageerror", console.error);
    p.setDefaultTimeout(45000);
    await p.goto(new URL("./PayOrbit-Demo.html", import.meta.url).href);
    await p.screenshot({ path: "/tmp/" + width + ".png" });
    console.log(
      await p.title(),
      await p
        .locator("body")
        .innerText()
        .then((s) => s.slice(0, 200)),
    );
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    const view = (name) =>
      p
        .getByRole("group", { name: "Calendar view" })
        .getByRole("button", { name, exact: true })
        .click();
    await p.getByTitle("Privacy mode").click();
    assert.equal(await p.locator(".ring,.spark").count(), 0);
    assert(!/₹/.test(await p.locator("main").innerText()));
    await p.getByTitle("Privacy mode").click();
    await p.getByTitle("Search payments").click();
    const search = p.getByRole("searchbox");
    await p.waitForFunction(() =>
      document.activeElement?.matches("input[type=search]"),
    );
    await search.fill("Netflix");
    assert.equal(
      await p.locator(".grid .chip:not([title^=Netflix])").count(),
      0,
    );
    await p.getByRole("button", { name: "Clear", exact: true }).click();
    await p.getByTitle("Search and filters").click();
    await view("Week");
    assert.equal(await p.locator(".cell").count(), 7);
    await view("Agenda");
    await p.getByText(/Scheduled and recorded/).waitFor();
    await view("Month");
    if (await p.locator(".more").count()) {
      await p.locator(".more").first().click();
      assert((await p.locator(".day .row").count()) >= 2);
      await p.keyboard.press("Escape");
      await p.getByRole("dialog").waitFor({ state: "hidden" });
    }
    await p.getByRole("button", { name: "Quick entry" }).click();
    await p
      .locator("textarea")
      .fill("Netflix 999 monthly on the 15th autopay via HDFC");
    await p.getByText("Review payment").click();
    await p.getByText("Save payment").click();
    await p.getByText("Saved", { exact: true }).waitFor();
    await p.getByText("Insights", { exact: true }).click();
    await p.getByText("Daily spending").waitFor();
    await p.getByText("Calendar", { exact: true }).click();
    await p.getByRole("button", { name: "Year", exact: true }).click();
    assert.equal(await p.locator(".months button").count(), 12);
    await p.locator(".months button").first().click();
    await p.locator(".cell").first().click();
    await p.getByRole("dialog").waitFor();
    console.log("ok", width);
  }
} finally {
  await browser.close();
}
