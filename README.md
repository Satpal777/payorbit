# PayOrbit · personal calendar, first build

See [SETUP.md](SETUP.md) for the manual GitHub Actions deployment and the complete configuration list. The CLI steps below are an alternative.

Use fictional data until live sign-in, recovery and reminders have been tested. This application only tracks planned payments. Auto-paid is an assumption about the scheduled day. No bank is contacted.

## Run locally

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. This starts the sample calendar in memory. Refresh to reset. `npm run demo` builds a self-contained PayOrbit-Demo.html for a desktop browser. It embeds the icons and fonts. Avoid private data in this demo. It has no account, persistence, installation or background reminders.

Try Quick entry with “Netflix 649 monthly on the 15th autopay via HDFC”. Review the parsed fields. Select a date to add an item. Click a payment to see status, mark a manual cycle paid or move it. On desktop drag to another day. Use Settings to import a CSV using an exported example. Each CSV row is a new definition, excluding history and acknowledgements. Importing paused plans as new definitions reactivates them. ICS is a monthly snapshot. Exports contain unmasked financial data.

## Deployment preparation

1. This repository contains public source code. Protect the main branch and production environment. Never commit .env files, Clerk credentials, exports, or vault keys. Store the keys in a password manager. Use a separate synthetic staging project.
2. Configure a Clerk instance with Google as the only sign-in method, secure the Google account with two-step verification and set the exact application origin. Record your Clerk user ID and JWT public key. This build enforces one owner in the Worker. Clerk sign-up restrictions are a separate dashboard setting.
3. Set VITE_CLERK_PUBLISHABLE_KEY and VITE_VAPID_PUBLIC_KEY as public build variables. Generate a Web Push VAPID keypair using trusted local tooling. Keep the private key out of Vite. Never use development mode in a live build.
4. Authenticate Wrangler on your own device. Run `npx wrangler d1 create payorbit` and enter its database ID in wrangler.jsonc. Run `npx wrangler d1 migrations apply payorbit --remote` and `npx wrangler queues create payorbit-push`. Set APP_ORIGIN to the final HTTPS origin, without trailing slash. Configure a matching custom domain for the Worker. The example is payorbit.example.com.
5. Run `npm test`, `npm run build`, then `npx wrangler deploy --dry-run`. Deploy with `npx wrangler deploy` only after reviewing the configuration. API requests fail closed without configuration. Set each Worker secret using `npx wrangler secret put NAME` or the dashboard. Use OWNER_ID, CLERK_JWT_KEY (PEM), VAULT_KEY (base64 of 32 random bytes from `openssl rand -base64 32`), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT (mailto contact). VAPID public keys must match. Keep OWNER_ID and VAULT_KEY stable or existing records will become unreadable.
6. Check anonymous denial, a different account, sign in and sign out, revision conflict, reload after saving, and recovery using synthetic data. Verify the deployed Cloudflare CPU budget. On iPhone install via Safari's Add to Home Screen, open the installed app, then enable push under Settings. Verify push with a test autopay. The most recent subscription replaces the previous device. Notification previews may show names and amounts even when privacy mode is active. Disable OS previews for sensitive data.
7. Cron enqueues checks at 03:30, 03:35 and 03:45 UTC. A daily D1 claim suppresses duplicates after successful submission. Delivery depends on device and provider availability. Keep an independent reminder for critical bills until live delivery and failure recovery are verified.

## Scope and constraints

- The first version uses a single AES-GCM encrypted book and revision check. A second encrypted row holds push details. The API accepts up to 400,000 bytes per request. Split into indexed records before large imports or long-term use. Backup automation, key rotation, security review and live free-tier profiling remain open.
- The built-in quick parser handles one English entry at a time. There is no live MCP server, AI connection or bank integration. Logo lookup uses local Simple Icons assets and aliases. Some names can mismatch. Review brand guidelines and both icon packages' licenses before distribution.
- Amounts are integer minor units. Totals use the selected currency. The budget is INR. One-time records count in monthly analytics only. Edits to an entire series recalculate history. Use Move for a single date or a split. Changes across past periods are not immutable audit records.
- The app blocks common credential labels and long numbers. It cannot identify every possible secret. Never enter credentials, PINs or card details. Privacy mode masks displayed amounts, not data in memory. No automatic session lock yet.
- Run `npm run demo` and then `CHROME=/path/to/chromium npm run smoke` on Linux for desktop and mobile-width Playwright checks. Tests use synthetic data and a temporary signing key. HTTP and D1 behaviour are simulated locally. A live Cloudflare deployment is a separate test.
