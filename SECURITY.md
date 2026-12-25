# Security policy

LIFE OS stores passwords, ID numbers and private diary entries, so security reports are taken seriously and handled first.

## Reporting a vulnerability

Please **don't open a public issue** for a security problem.

Report it privately through GitHub instead: open the repository's **Security** tab and press **Report a vulnerability**. Please include:

- what the problem is, and which page, route or file it's in
- the steps to reproduce it
- what an attacker could do with it, such as read another user's data or open a locker

You'll get a reply within 3 days. A fix for a confirmed problem that exposes user data is aimed for within 7 days. Once it's fixed, you'll be credited in the release notes if you'd like.

## Supported versions

Only the live deployment at [lifegrid-os.vercel.app](https://lifegrid-os.vercel.app) and the `main` branch get security fixes.

## What's in scope

- Reading or changing another user's data, including bypassing row-level security
- Recovering locker or diary contents without the passphrase, a passkey or a valid recovery link
- Cross-site scripting, or getting around the Content Security Policy
- Using family invite links or locker recovery links more than once, after they expire, or for another account
- Getting around the daily limits on AI calls, saves or uploads
- Secrets or personal data showing up in logs, error pages or responses

## What's out of scope

- Attacks that need full control of the server or of the user's device. The README's [Limitations](README.md#limitations) section explains why the locker can't protect against these.
- Missing security headers on third-party pages, such as Google's sign-in page
- Rate limits on Supabase's own sign-in endpoints, which Supabase manages
- Reports from automated scanners without a working example
- Changes made inside the shared demo account, which resets every night

## How the app protects data

| Area             | Protection                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| Locker and diary | Encrypted in the browser with AES-GCM. The key comes from the passphrase via PBKDF2 (600,000 rounds). |
| Database         | Row-level security on every table. Every query runs as the signed-in user.                            |
| Browser          | A nonce-based Content Security Policy on every page, plus HSTS, Permissions-Policy and no framing.    |
| Passkeys         | WebAuthn PRF. The device secret never leaves the device.                                              |
| Recovery         | Optional, sealed on the server with AES-256-GCM, and released only after a fresh email link.          |
| Abuse            | Daily per-user limits, and an 8-second limit on every database query.                                 |

The full design is in the README's [Security](README.md#security) section.

## For people running their own copy

- Keep `.env.local` out of Git. It's already listed in `.gitignore`.
- Generate `VAULT_RECOVERY_SECRET` and `CRON_SECRET` randomly, and never change the recovery secret once people use recovery.
- Use Supabase's publishable key in the browser. The service role key isn't needed and must never be added.
- Rotate any key that was ever pasted into a chat, an issue or a screenshot.
