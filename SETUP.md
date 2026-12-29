# Production checklist

GitHub Actions checks the build and tests. It never deploys. A separate policy can merge eligible Dependabot updates into main. No production credentials belong in GitHub.

1. In GitHub, enable Actions and private vulnerability reporting. Keep default workflow permissions read-only. Protect main, enable secret scanning and push protection, and require the checks after their first successful run. Use the CodeQL workflow here instead of running a second default CodeQL setup. Do not expose production settings to forks.
2. Choose your HTTPS hostname. In Clerk configure production Google sign-in with your own Google OAuth credentials. Enable two-step verification on the Google account. Set the exact allowed origin. Register your own user, then copy the Clerk user ID and session JWT public key in PEM format. If you need to sign in first, the Worker denies private data access until the owner ID is set.
3. On a trusted computer with Node 24 run `node generate-keys.mjs` once. It creates a local file named .payorbit-keys in your home directory, outside the checkout. Back up the values privately. Never paste them into issues, commits or chat.
4. For a manual release, use a clean local checkout of a reviewed main commit with Node 24. Run `npm ci --ignore-scripts` and `npx wrangler login` on your own computer. Authorize Wrangler via browser OAuth. No Cloudflare API token or deployment environment is needed in GitHub.
5. In Cloudflare create a D1 database named payorbit and queue named payorbit-push. In the local shell set D1_DATABASE_ID, APP_ORIGIN (exact HTTPS origin without trailing slash), VITE_CLERK_PUBLISHABLE_KEY (production) and VITE_VAPID_PUBLIC_KEY. The two VITE values are public. Keep private keys out of the build.
6. Run `npm test`, `node configure.mjs`, `npm run build` and `npx wrangler deploy --dry-run`. The configuration step writes local values to wrangler.jsonc. Do not commit that change. To publish, review the migration, run `npx wrangler d1 migrations apply payorbit --remote` then `npx wrangler deploy`. Undo only the generated configuration edits in your clean checkout after use.
7. Attach the custom domain under Workers & Pages → payorbit → Settings → Domains & Routes. Disable unnecessary preview and workers.dev endpoints. In Settings → Variables and Secrets add these Worker secrets.

| Worker secret | Value |
|---|---|
| OWNER_ID | Exact Clerk production user ID |
| CLERK_JWT_KEY | Clerk session verification public PEM |
| VAULT_KEY | Base64 encryption key from local file |
| VAPID_PUBLIC_KEY | Same public value as the build |
| VAPID_PRIVATE_KEY | Private value from local file |
| VAPID_SUBJECT | mailto address for Web Push |

8. Verify denial when signed out or signed in as a different account, test a fake payment and reload, then install on the Home Screen and enable notifications. Check that the Worker has a D1 binding DB, Queue producer PUSH and consumer, and the three scheduled runs at 09:00, 09:05 and 09:15 IST. Confirm the first accepted reminder suppresses subsequent ones. Check recovery with test data before storing sensitive records. Push notifications include amounts and names.
