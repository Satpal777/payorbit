import test from "node:test";
import assert from "node:assert/strict";
import { brandId } from "../src/brand.ts";
import { localMarks } from "../src/marks.ts";
test("Indian retail brands match inside descriptions", () => {
  for (const [name, id] of Object.entries({
    "Order on Myntra – shoes": "myntra",
    "MYNTRA.COM": "myntra",
    "Tata CLiQ Fashion": "tatacliq",
    "Snacks via Blinkit": "blinkit",
    "Jio Mart": "jiomart",
    "Nykaa Fashion": "nykaa",
    "Flipkart via HDFC": "flipkart",
    "Big Basket": "bigbasket",
    "Coin by Zerodha": "zerodha",
    "Amazon Pay": "amazonpay",
    "Apple Music via SBI": "applemusic",
  }))
    assert.equal(brandId(name), id, name);
});
test("bank names, abbreviations and method fallback", () => {
  for (const [name, id] of Object.entries({
    "BOI loan": "bankofindia",
    "EMI Bank of India": "bankofindia",
    "Bank of Baroda": "bankofbaroda",
    "S.B.I. card": "statebankofindia",
    "State Bank of India": "statebankofindia",
    "Kotak Mahindra Bank": "kotak",
    "Union Bank of India": "unionbank",
    "Indian Overseas Bank": "iob",
    "IDFC FIRST Bank": "idfcfirstbank",
    "HDFC EMI": "hdfcbank",
    "Punjab & Sind Bank": "punjabandsindbank",
  }))
    assert.equal(brandId(name), id, name);
  assert.equal(brandId("Unlistedmerchant", "SBI"), "statebankofindia");
  assert.equal(brandId("Unlistedmerchant"), undefined);
  assert.equal(brandId("Boiler"), undefined);
});
test("all Indian marks resolve without remote URLs", () => {
  for (const [key, value] of localMarks) {
    assert.equal(brandId(key), key);
    assert.match(value, /^data:image\/(webp|svg\+xml)[;,]/);
  }
});
