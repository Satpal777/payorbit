import brands from "./brands.json" with { type: "json" };
import { localMarks } from "./marks.ts";
const library = new Set([...brands, ...localMarks.keys()]);
const aliases = new Map(
  Object.entries({
    chatgpt: "openai",
    yt: "youtube",
    gpay: "googlepay",
    jiofiber: "jio",
    applecombill: "apple",
    googleone: "google",
    myntraapp: "myntra",
    mintra: "myntra",
    myntraonline: "myntra",
    tatacliqfashion: "tatacliq",
    instamart: "swiggy",
    swiggyinstamart: "swiggy",
    grofers: "blinkit",
    bigbasketnow: "bigbasket",
    bbnow: "bigbasket",
    amazonindia: "amazon",
    amazonin: "amazon",
    flipkartplus: "flipkart",
    zeptocafe: "zepto",
    nykaafashion: "nykaa",
    coinbyzerodha: "zerodha",
    zerodhacoin: "zerodha",
    kitebyzerodha: "zerodha",
    hdfc: "hdfcbank",
    icici: "icicibank",
    axis: "axisbank",
    sbi: "statebankofindia",
    sbicard: "statebankofindia",
    sbicards: "statebankofindia",
    yono: "statebankofindia",
    boi: "bankofindia",
    bob: "bankofbaroda",
    bobworld: "bankofbaroda",
    punjabnationalbank: "pnb",
    ubi: "unionbank",
    unionbankofindia: "unionbank",
    canara: "canarabank",
    indianoverseasbank: "iob",
    uco: "ucobank",
    punjabsindbank: "punjabandsindbank",
    mahabank: "bankofmaharashtra",
    centralbank: "centralbankofindia",
    kotakmahindra: "kotak",
    kotakmahindrabank: "kotak",
    kotakbank: "kotak",
    kotak811: "kotak",
    idfc: "idfcfirstbank",
    idfcfirst: "idfcfirstbank",
    indusindbank: "indusind",
    rbl: "rblbank",
    bandhan: "bandhanbank",
    idbi: "idbibank",
  }),
);
function resolve(text: string) {
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  // Prefer a specific merchant over incidental product words and payment rails.
  for (const preferred of [true, false]) {
    for (let i = 0; i < words.length; i++) {
      for (let n = Math.min(5, words.length - i); n > 0; n--) {
        const key = words.slice(i, i + n).join("");
        const id = aliases.get(key) ?? key;
        if (
          library.has(id) &&
          (!preferred ||
            localMarks.has(id) ||
            aliases.has(key) ||
            [
              "amazon",
              "amazonpay",
              "amazonprime",
              "amazonmusic",
              "axisbank",
              "zomato",
            ].includes(id))
        )
          return id;
      }
    }
  }
}
export function brandId(name: string, method = "") {
  const primary = name.split(/\s+(?:via|using|paid with|through)\s+/i);
  return (
    resolve(primary[0]) ??
    resolve(primary.slice(1).join(" ")) ??
    resolve(method)
  );
}
