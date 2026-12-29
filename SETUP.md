# Production checklist

The public repository does not require live keys for checks. Keep production deployment manual.

1. In GitHub, enable Actions and private vulnerability reporting. Keep default workflow permissions read-only. Protect main, enable secret scanning and push protection, and require the checks after their first successful run. Use the CodeQL workflow here instead of running a second default CodeQL setup. Do not expose production settings to forks.
2. Choose your HTTPS hostname. In Clerk configure production Google sign-in with your own Google OAuth credentials. Enable two-step verification on the Google account. Set the exact allowed origin. Register your own user, then copy the Clerk user ID and session JWT public key in PEM format. If you need to sign in first, the Worker denies private data access until the owner ID is set.
3. On a trusted computer with Node 24 run `node generate-keys.mjs` once. It creates a local file named .payorbit-keys in your home directory, outside the checkout. Back up the values privately. Never paste them into issues, commits or chat.
4. In Cloudflare create a D1 database named payorbit and queue named payorbit-push. Copy the database ID and account ID. Create a scoped account API token for Workers Scripts edit, D1 edit and Queues edit. Limit it to the intended account. Provision the custom domain separately in the dashboard.
5. In GitHub Settings → Environments, create production. Restrict deployments to main. Add the following environment values.

| Type | Name | Value |
|---|---|---|
| Secret | CLOUDFLARE_API_TOKEN | Scoped deployment token |
| Variable | CLOUDFLARE_ACCOUNT_ID | Cloudflare account ID |
| Variable | D1_DATABASE_ID | UUID for payorbit |
| Variable | APP_ORIGIN | HTTPS origin without a trailing slash |
| Variable | VITE_CLERK_PUBLISHABLE_KEY | Production publishable key |
| Variable | VITE_VAPID_PUBLIC_KEY | VAPID_PUBLIC_KEY from the local file |

6. After checks pass, run Actions → Deploy PayOrbit → Run workflow on main as the repository owner. This applies migrations and creates the Worker. Production settings are applied only inside the temporary runner. Do not run a second automatic deployment through Workers Builds.
7. Attach the custom domain under Workers & Pages → payorbit → Settings → Domains & Routes. Disable unnecessary preview and workers.dev endpoints. In Settings → Variables and Secrets add these Worker secrets. Keep runtime values separate from the GitHub token.

| Worker secret | Value |
|---|---|
| OWNER_ID | Exact Clerk production user ID |
| CLERK_JWT_KEY | Clerk session verification public PEM |
| VAULT_KEY | Base64 encryption key from local file |
| VAPID_PUBLIC_KEY | Same public value as the build |
| VAPID_PRIVATE_KEY | Private value from local file |
| VAPID_SUBJECT | mailto address for Web Push |

8. Verify denial when signed out or signed in as a different account, test a fake payment and reload, then install on the Home Screen and enable notifications. Check that the Worker has a D1 binding DB, Queue producer PUSH and consumer, and the three scheduled runs at 09:00, 09:05 and 09:15 IST. Confirm the first accepted reminder suppresses subsequent ones. Check recovery with test data before storing sensitive records. Push notifications include amounts and names.
