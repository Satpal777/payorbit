# Security

Use GitHub private vulnerability reporting for security issues. Do not post credentials, expense data, exports or screenshots in public issues, PRs or logs.

CI runs without deployment credentials. Keep Cloudflare credentials out of GitHub. The merge job never checks out PR code. Review all changes to build scripts, dependencies, workflows and Worker code before a manual deployment. A deployment can change how the Worker handles private data. Never enable automatic merges for these changes.

Browser build variables are public. Keep runtime secrets in Cloudflare and back up the encryption key separately. The encrypted database requires the original owner ID and vault key for recovery. Push notifications may expose payment details on a locked device.
