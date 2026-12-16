# Pocketback — landing page + waitlist

Static landing page, privacy policy and terms, served by a tiny Node server (no dependencies) that saves waitlist signups to Resend.

```
public/index.html     Landing page with waitlist form
public/privacy.html   Privacy policy (includes Google Limited Use statement)
public/terms.html     Terms of service
public/styles.css     Shared styles
server.js             Serves pages, handles POST /api/waitlist
```

Run locally: `npm start` → http://localhost:3000

## Deploy on Render

1. Push this folder to a GitHub repo.
2. Render → New → Web Service → pick the repo.
   - Build command: *(leave empty)*
   - Start command: `npm start`
3. Environment variables:
   - `RESEND_API_KEY` — from Resend
   - `RESEND_SEGMENT_ID` — optional, a segment/audience for waitlist contacts
   - `NOTIFY_EMAIL` — optional, your inbox for "new signup" emails
   - `FROM_EMAIL` — optional, e.g. `Pocketback <hello@pocketback.app>` (domain must be verified in Resend)
4. Settings → Custom Domains → add `pocketback.app` and `www.pocketback.app`, then add the DNS records Render shows you at GoDaddy. Render issues the HTTPS certificate automatically (required: .app only loads over HTTPS).

Without `RESEND_API_KEY`, signups are only written to the Render logs.

## Before going live

- Set up `hello@pocketback.app` and `privacy@pocketback.app` mailboxes or forwarding.
- Have a lawyer review the privacy policy and terms.
- Keep /privacy in step with the app: it promises Gmail data never leaves the phone. If that changes (for example, sending email text to an AI model), update the policy and Google's verification first.
- For Google verification: add `https://pocketback.app/privacy` as the privacy policy URL and `https://pocketback.app` as the homepage in the OAuth consent screen, and verify the domain in Google Search Console.
