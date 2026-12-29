# PayOrbit · personal calendar, first build

See [SETUP.md](SETUP.md) for Cloudflare Workers Builds or manual deployment.

Use fictional data until live sign-in, recovery and reminders have been tested. This application only tracks planned payments. Auto-paid is an assumption about the scheduled day. No bank is contacted.

## Run locally

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. This starts the sample calendar in memory. Refresh to reset. `npm run demo` builds a self-contained PayOrbit-Demo.html for a desktop browser. It embeds the icons and fonts. Avoid private data in this demo. It has no account, persistence, installation or background reminders.

Try Quick entry with “Netflix 649 monthly on the 15th autopay via HDFC”. Review the parsed fields. Select a date to add an item. Click a payment to see status, mark a manual cycle paid or move it. On desktop drag to another day. Use Settings to import a CSV using an exported example. Each CSV row is a new definition, excluding history and acknowledgements. Importing paused plans as new definitions reactivates them. ICS is a monthly snapshot. Exports contain unmasked financial data.

## Checks and dependency updates

GitHub Actions runs tests, a build, Wrangler dry run, desktop and mobile smoke tests, npm audit, Gitleaks and CodeQL. It does not deploy or need any Cloudflare credentials.

After a successful PR run, the default-branch merge workflow accepts signed same-repository Dependabot PRs containing only stable patch or minor increases to direct npm dependencies in package.json with a package-lock.json change. The PR must be a single verified commit based on current main with all checks green. It squash-merges that exact revision and comments after success. Apply a hold label to stop a pending merge. Regular PRs, major upgrades, lockfile-only changes and action updates require review. The merge workflow's manual dispatch only tests the policy.

## Optional AI entry

In the signed-in app, open Quick entry → AI assist. Enter up to six expenses in 600 characters, for example “Petrol ₹500 today and Netflix ₹649 monthly on the 15th autopay”. Choose Send to AI for review. Check the amount, currency, date and repeat settings for each item. Tap a draft to edit it or remove it with ×. Save confirms the entire batch. Local entry is the default every time.

The owner-only POST /api/drafts route sends the description and current India date with extraction instructions to Cloudflare Workers AI (Llama 3.3 70B Fast). The model receives no saved book or authentication credentials. Never include sensitive details. Screening is partial and models can miss or invent details. The handler does not log prompts or write the database.

The repository declares AI and AI_LIMIT (six requests per minute per Cloudflare location). Keep Workers Free for the [free allocation](https://developers.cloudflare.com/workers-ai/platform/pricing/). Paid plans can incur overages. No AI key or database migration is needed. After deployment verify both bindings and try fictional entries first. If AI is unavailable, switch back to Local.

## Production verification

Check anonymous denial, a different account, sign in and sign out, revision conflict, reload after saving, and recovery using synthetic data. Verify the deployed Cloudflare CPU budget. On iPhone install via Safari's Add to Home Screen, open the installed app, then enable push under Settings. Verify push with a test autopay. The most recent subscription replaces the previous device. Notification previews may show names and amounts even when privacy mode is active. Disable OS previews for sensitive data.

Cron enqueues checks at 03:30, 03:35 and 03:45 UTC. A daily D1 claim suppresses duplicates after successful submission. Delivery depends on device and provider availability. Keep an independent reminder for critical bills until live delivery and failure recovery are verified.

## Scope and constraints

- The first version uses a single AES-GCM encrypted book and revision check. A second encrypted row holds push details. The API accepts up to 400,000 bytes per request. Split into indexed records before large imports or long-term use. Backup automation, key rotation, security review and live free-tier profiling remain open.
- The built-in quick parser handles one English entry at a time. There is no live MCP server or bank integration. Logo lookup uses local Simple Icons assets and aliases. Some names can mismatch. Review brand guidelines and both icon packages' licenses before distribution.
- Amounts are integer minor units. Totals use the selected currency. The budget is INR. One-time records count in monthly analytics only. Edits to an entire series recalculate history. Use Move for a single date or a split. Changes across past periods are not immutable audit records.
- The app blocks common credential labels and long numbers. It cannot identify every possible secret. Never enter credentials, PINs or card details. Privacy mode masks displayed amounts, not data in memory. No automatic session lock yet.
- Run `npm run demo` and then `CHROME=/path/to/chromium npm run smoke` on Linux for desktop and mobile-width Playwright checks. Tests use synthetic data and a temporary signing key. HTTP and D1 behaviour are simulated locally. A live Cloudflare deployment is a separate test.
