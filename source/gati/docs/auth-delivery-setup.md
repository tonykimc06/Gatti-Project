# Auth Delivery Setup

These settings are required for real OTP delivery.

## Email OTP

Supabase's built-in email sender is development-only and can hit very low project-wide limits. To remove the email rate issue:

1. Open Supabase Dashboard > Authentication > SMTP Settings.
2. Enable custom SMTP.
3. Connect a provider such as Resend, SendGrid, Postmark, or Amazon SES.
4. After SMTP is active, open Authentication > Rate Limits and raise email limits as needed.

## Phone OTP

Phone OTP will not send until a phone/SMS provider is configured.

1. Open Supabase Dashboard > Authentication > Providers > Phone.
2. Enable Phone.
3. Configure an SMS provider such as Twilio, MessageBird, Vonage, or Textlocal.
4. Use E.164 phone format. The app converts Korean `010-0000-0000` style numbers to `+821012345678` before sending.

## Gatti ID login

Run `supabase/migrations/0002_auth_identifier_login.sql` after the base schema. It adds the lookup needed for `gatti id + password` login.
