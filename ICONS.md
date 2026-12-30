# Indian payment icons

PayOrbit bundles the icons used by the name matcher. Opening the calendar, editing a name and reviewing a draft do not require a third-party lookup. Matching uses the payment name first, then the payment method. An unavailable image falls back to the expense symbol.

## Website icons

The following website favicons were collected at development time using the Google favicon service or the site's favicon, then resized and encoded as WebP for small displays in src/india.json. The Myntra icon is cropped to the ribbon. Marks belong to their respective owners. These assets identify merchants and banks and imply no endorsement. Check brand terms before redistributing the artwork.

- Financial services — bankofbaroda.in, canarabank.com, iob.in, ucobank.com, idfcfirstbank.com, indusind.com, rblbank.com, icicibank.com, groww.in, zerodha.com
- Shopping and delivery — myntra.com, ajio.com, meesho.com, nykaa.com, zepto.com, jiomart.com, flipkart.com, swiggy.com, bigbasket.com, snapdeal.com, purplle.com, croma.com

## Small illustrations

The 17 drawings in src/marks.ts are custom approximations or symbolic substitutes for SBI, Bank of India, HDFC, Kotak, Punjab National Bank, Union Bank of India, Indian Bank, Bank of Maharashtra, Central Bank of India, Punjab & Sind Bank, Federal Bank, Yes Bank, IDBI, Bandhan Bank, Blinkit, Tata CLiQ and DMart. They are not official assets. Other supported brands continue to use the existing Simple Icons library.

Run `node --test tests/brands.mjs` to check aliases, name matching and the embedded image formats.
