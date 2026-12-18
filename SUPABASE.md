# Setting up Supabase for Viply

With Supabase, Viply confirms each new account's email before it can log in, lets people reset a forgotten
password, and keeps all data in a database: accounts, free-generation counts, each client's Brand DNA,
plans and calendar, feedback, and Market Intel. Without it, Viply keeps using local files in `/data`.

You need about 30 minutes, a Supabase account, a Resend account and a domain you can add DNS records to.

## 1. Create the Supabase project

1. Create a project at supabase.com. Choose a region close to your clients.
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql` and press **Run**.
3. Open **Project Settings → API** (in newer dashboards: **API Keys**) and copy into `.env` on your server:
   - Project URL → `SUPABASE_URL`
   - `anon` / publishable key → `SUPABASE_ANON_KEY`
   - `service_role` / secret key → `SUPABASE_SERVICE_ROLE_KEY` (server only: never in a `VITE_` variable)
4. Set `APP_URL` to your site's address, for example `https://viply.app`.

## 2. Turn on email confirmation and the return links

1. **Authentication → Sign In / Providers → Email**: keep **Confirm email** on.
2. **Authentication → URL Configuration**:
   - **Site URL**: your `APP_URL`.
   - **Redirect URLs**: add `APP_URL/auth/callback` and `APP_URL/reset-password`
     (and `http://localhost:5173/**` if you test locally).

## 3. Send emails through Resend

Supabase's built-in email only reaches your own team and sends 2 emails an hour, so it can't be used for real clients.

1. In Resend, add and verify your domain (it gives you DNS records to add), then create an API key.
2. In Supabase, open **Authentication → Emails → SMTP Settings**, turn on custom SMTP and enter:
   - Host `smtp.resend.com`, port `465`, username `resend`, password: your Resend API key
   - Sender email, for example `no-reply@your-domain`, and sender name `Viply`
3. After this, Supabase allows 30 emails an hour. Raise it under **Authentication → Rate Limits** when you need more.
4. Optional: edit the email texts under **Authentication → Emails → Templates**.

## 4. Sign-up captcha (optional, recommended)

1. In the Cloudflare dashboard, open **Turnstile**, add a widget for your domain and copy both keys.
2. Put the site key in `VITE_TURNSTILE_SITE_KEY` and the secret key in `TURNSTILE_SECRET_KEY`.
3. Rebuild the website (`npm run build`), because `VITE_` values are baked in at build time.

Viply's server checks the captcha itself, so leave Supabase's own captcha setting off.

## 5. Move existing data and start

1. If the server already has data in `/data`, run `npm run import-data` once. It copies feedback, Market Intel
   briefs, reports and the run log. Accounts are not copied: people sign up again and confirm their email.
2. Restart the server. The first log line should say `Accounts: Supabase Auth` and `Data: Supabase database`.
3. Sign up with your own email, confirm it, log in, and check that the Overview, Create Content and Content Plan
   pages keep your data after you log in from another browser.
4. Sign up with every address in `ADMIN_EMAILS`, so those accounts are yours.

## Good to know

- Brand DNA, plans and the calendar from the older browser-only version are uploaded the first time a client
  logs in from the same browser with the same email.
- Logging out removes that account's data from the browser; it stays on the server.
- Counters (free generations, "Improve it") are safe with one server instance. Before running several instances,
  move them into database functions.
