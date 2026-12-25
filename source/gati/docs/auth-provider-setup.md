# Gati Auth Provider Setup

The app now shows a login/signup screen before the main tabs.

## Supabase redirect URLs

Open Supabase Dashboard > Authentication > URL Configuration and add:

```text
gati://**
```

For Expo Go development, also add the exact redirect URL shown by the app if OAuth reports a redirect mismatch. It usually looks like:

```text
exp://*/--/auth/callback
```

## Email/password

Open Authentication > Providers > Email and enable:

- Email provider
- Email/password signups

For quick local testing, you can create users manually in Authentication > Users and turn on Auto Confirm User.

## Google

Open Authentication > Providers > Google.

1. Enable Google.
2. Create a Google OAuth Web client.
3. Add the Supabase callback URL shown on the Google provider page to Google Authorized redirect URIs.
4. Paste the Google client ID and secret into Supabase.

## Kakao

Open Authentication > Providers > Kakao.

1. Enable Kakao.
2. Create/configure a Kakao application.
3. Add the Supabase callback URL shown on the Kakao provider page to Kakao redirect URI settings.
4. Paste the Kakao REST API key/client secret values into Supabase.

## Apple

Apple login is shown only on iOS.

Open Authentication > Providers > Apple.

1. Enable Apple.
2. Configure Sign in with Apple in Apple Developer.
3. Add the Supabase callback URL shown on the Apple provider page.
4. Paste the Apple service ID/team/key values into Supabase.
