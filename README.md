# PayOrbit · personal calendar, first build

See [SETUP.md](SETUP.md) for Cloudflare Workers Builds or manual deployment.

Use fictional data until live sign-in, recovery and reminders have been tested. This application only tracks planned payments. Auto-paid is an assumption about the scheduled day. No bank is contacted.

## Run locally

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. This starts the sample calendar in memory. Refresh to reset. `npm run demo` builds a self-contained PayOrbit-Demo.html for a desktop browser. It embeds the icons and fonts. Avoid private data in this demo. It has no account, persistence, installation or background reminders.

Try Quick entry with “Netflix 649 monthly on the 15th autopay via HDFC”. Review the parsed fields. Select a date to add an item. Click a payment to see status, mark a manual cycle paid or move it. On desktop drag to another day. Use Settings to import a CSV using an exported example. Each CSV row is a new definition, excluding history and acknowledgements. Importing paused plans as new definitions reactivates them. ICS is a monthly snapshot. Exports contain unmasked financial data.

## Checks and dependency updates

GitHub Actions runs tests, a build, Wrangler dry run, desktop and mobile smoke tests, npm audit, Gitleaks and CodeQL. It does not deploy or need any Cloudflare credentials.

After a successful PR run, the default-branch merge workflow accepts signed same-repository Dependabot PRs containing only stable patch or minor increases to direct npm dependencies in package.json with a package-lock.json change. The PR must be a single verified commit based on current main with all checks green. It squash-merges that exact revision and comments after success. Apply a hold label to stop a pending merge. Regular PRs, major upgrades, lockfile-only changes and action updates require review. The merge workflow's manual dispatch only tests the policy.

## Private beta access

1. Enable email and password and select Waitlist under Access mode in the production Clerk dashboard before deploying. Keep the original OWNER_ID and VAULT_KEY unchanged. The existing vault layout is reused.
2. Signed-out visitors see the request form at /. Clerk stores the submitted email. PayOrbit sends no owner alert. Review requests in Clerk under Waitlist and choose Invite. Use the invited address to complete sign-up. Direct invitations outside the waitlist do not grant application access.
3. Bookmark /sign-in for returning members. Verify invitation acceptance and sign-in with a test account on the production domain before sharing with friends. Invitations use Clerk's normal email flow.
4. Check the test account starts empty. Add fictional records to each account and confirm they stay separate. Ban the test user in Clerk and verify access stops. Non-owner access requires a verified primary email with a completed waitlist entry and an available Clerk backend. Changing the primary address may remove access.

The Worker scopes database keys, revisions, encrypted payload context, AI limits, push subscriptions and delivery claims by authenticated Clerk user ID. The owner retains the original database keys. Each account uses a separate AES-256-GCM key derived with HKDF-SHA256 from the same server-managed VAULT_KEY. The Worker can decrypt records. This is not end-to-end encryption.

Before deploying, back up D1 and securely retain the existing VAULT_KEY and OWNER_ID. No schema migration or new secret is required. Older books upgrade on read without changing the revision. Older Worker builds cannot read upgraded books. Use a compatible build for rollback.

The dashboard closes after 15 inactive minutes and discards unsaved edits. This local screen lock relies on browser storage and does not revoke the server session. Sign out before handing over a device. Use separate browser profiles for different users on shared devices because push subscriptions belong to the browser.

## PayOrbit AI (beta)

In the signed-in app, open AI assistant. Type expenses or paste a payment list, including JSON, in the same chat. The AI can return complete and incomplete drafts. Select a draft to answer its missing details or request a correction. Review the currency, amount, recurrence, date and flags before confirming Save. Up to 12 drafts per AI reply, 24 drafts per chat and 6,000 characters per message.

The browser screens messages and masks recognizable account, card and contact identifiers. Review the mask preview before sending. Credential-bearing inputs are rejected. The authenticated POST /api/assist route repeats validation and shares the existing AI rate limiter. Workers AI receives the screened message, today’s India date, extraction instructions and the selected draft fields when replying to or correcting a draft. It never receives the saved book or Clerk credentials from PayOrbit. Chat state stays in memory and is cleared on close. The AI route does not write to D1 or log prompts. Cloudflare processes the transmitted text, which may include private names, amounts and dates. Masking is heuristic, and provider-side processing and retention are outside this application's controls. Never enter banking credentials.

AI results are constrained to draft fields, amounts are checked against numeric evidence, unrequested reminder flags are suppressed, and all complete records require review. Models may still misunderstand details or omit expenses. Verify every draft before saving. No new keys, bindings or database migrations are required. Verify the existing AI and AI_LIMIT bindings after deployment and test using fictional expenses first. The offline sample has no AI access.

## Production verification

Check anonymous denial, a different account, sign in and sign out, revision conflict, reload after saving, and recovery using synthetic data. Verify the deployed Cloudflare CPU budget. On iPhone install via Safari's Add to Home Screen, open the installed app, then enable push under Settings. Verify push with a test autopay. The most recent subscription replaces the previous device for that account. Re-enable reminders once after upgrading. Legacy subscriptions are ignored. The database stores an endpoint hash linked to an account record ID for exclusive assignment. Subscription contents are encrypted. Changing accounts or signing out clears the local binding and attempts to unsubscribe. Disable reminders in Settings to remove the server registration. Previews are generic unless you explicitly enable names and amounts for 15 minutes. Already displayed notifications may remain visible in OS history. Disable OS previews on shared devices.

Cron enqueues checks at 03:30, 03:35 and 03:45 UTC. A daily D1 claim suppresses duplicates after successful submission. Delivery depends on device and provider availability. Keep an independent reminder for critical bills until live delivery and failure recovery are verified.

## Scope and constraints

- Each account uses its own AES-GCM encrypted book and revision check. A second encrypted row holds push details. The API accepts up to 400,000 bytes per request. Split into indexed records before large imports or long-term use. Backup automation, key rotation, security review and live free-tier profiling remain open.
- The offline demo parser handles one English entry at a time. There is no live MCP server or bank integration. Logo lookup uses local Simple Icons assets and aliases. Some names can mismatch. Review brand guidelines and both icon packages' licenses before distribution.
- Amounts are integer minor units. Totals use the selected currency. The budget is INR. One-time records count in monthly analytics only. Edits to an entire series recalculate history. Use Move for a single date or a split. Changes across past periods are not immutable audit records.
- The app blocks common credential labels and long numbers. It cannot identify every possible secret. Never enter credentials, PINs or card details. Privacy mode masks displayed amounts, not data in memory.
- Run `npm run demo` and then `CHROME=/path/to/chromium npm run smoke` on Linux for desktop and mobile-width Playwright checks. Tests use synthetic data and a temporary signing key. HTTP and D1 behaviour are simulated locally. A live Cloudflare deployment is a separate test.
