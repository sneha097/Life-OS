# LIFE OS — Production Authentication Checklist

Use this checklist when configuring or troubleshooting Google sign-in on the production deployment.

## Production URLs

- [ ] Public application: `https://lifegrid-os.vercel.app`
- [ ] Supabase project callback: `https://hvgugygpacbtxezmgfgg.supabase.co/auth/v1/callback`
- [ ] Supabase Site URL: `https://lifegrid-os.vercel.app`

## Supabase configuration

In **Authentication → URL Configuration**:

- [ ] Set the Site URL to `https://lifegrid-os.vercel.app`.
- [ ] Add `https://lifegrid-os.vercel.app/auth/callback` to the Redirect URLs allowlist.
- [ ] Add `https://lifegrid-os.vercel.app/auth/recover` to the Redirect URLs allowlist.
- [ ] Keep the Supabase callback URL configured in Google Cloud unchanged.

In **Authentication → Sign In / Providers → Google**:

- [ ] Enable the Google provider.
- [ ] Confirm the OAuth Client ID and Client Secret are configured.
- [ ] Never commit or share the Client Secret.

## Google Cloud configuration

In the OAuth web client:

- [ ] Authorized JavaScript origin includes `https://lifegrid-os.vercel.app`.
- [ ] Authorized redirect URI remains `https://hvgugygpacbtxezmgfgg.supabase.co/auth/v1/callback`.

## Vercel configuration

In **Project → Settings → Environment Variables**:

- [ ] Set the Production value of `NEXT_PUBLIC_SITE_URL` to `https://lifegrid-os.vercel.app`.
- [ ] Redeploy Production after changing environment variables.

## Manual verification

- [ ] Google login completes successfully.
- [ ] The browser returns to `lifegrid-os.vercel.app`.
- [ ] Refreshing the page preserves the signed-in session.
- [ ] Logout ends the session.

## Troubleshooting notes

- `Unsupported provider: provider is not enabled`: check that Google sign-in is enabled in Supabase and that its credentials are saved.
- `bad_oauth_state` / `OAuth state has expired`: retry in a fresh private browser window, avoid multiple simultaneous login attempts, and verify that the sign-in starts and returns on the same application domain. Also verify the production site URL and redirect allowlist.
- Do not commit `.env.local`, OAuth client secrets, service-role keys, database passwords, or other credentials.

> Update the checkboxes only after verifying each setting or test. This file intentionally contains no credentials.
