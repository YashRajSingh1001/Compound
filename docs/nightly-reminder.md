# Nightly 22:45 reminder

Every night at 22:45 India time, Supabase calls `POST /api/cron/nightly-checkin`. If today has no check-in, or today's vocab isn't done, Compound sends a push to your iPhone through ntfy. When everything is done, nothing is sent.

## 1. Phone

Install **ntfy** from the App Store. Tap **+** and subscribe to your secret topic name (the same value as `NTFY_TOPIC` below). Leave the server as ntfy.sh. Anyone who knows the topic name can read it, so make it random.

## 2. Vercel environment variables

| Name | Value |
| --- | --- |
| `NTFY_TOPIC` | A random topic name, e.g. `compound-` plus 16 random letters |
| `CRON_SECRET` | 32+ random characters |
| `NTFY_CLICK_URL` | Optional: the page to open when you tap the notification, e.g. your Claude Project's link |

Generate random values on your laptop with:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

## 3. Supabase schedule

In the SQL Editor, replace `PASTE_CRON_SECRET` with the same `CRON_SECRET`, then run:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'compound-nightly-checkin',
  '15 17 * * *',
  $$
  select net.http_post(
    url := 'https://compound-gray-pi.vercel.app/api/cron/nightly-checkin',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'PASTE_CRON_SECRET'),
    body := '{}'::jsonb
  );
  $$
);
```

`15 17 * * *` is 17:15 UTC, which is 22:45 IST.

## 4. Check it

Test it without waiting for 22:45. This only shows what would be sent:

```bash
curl -H "x-cron-secret: YOUR_CRON_SECRET" "https://compound-gray-pi.vercel.app/api/cron/nightly-checkin?dry"
```

Leave off `?dry` to send a real push now.

See whether the job ran, and what the endpoint answered:

```sql
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
select status_code, content, created from net._http_response order by created desc limit 5;
```

Change the time with `select cron.alter_job((select jobid from cron.job where jobname = 'compound-nightly-checkin'), schedule := '15 17 * * *');`, or stop it with `select cron.unschedule('compound-nightly-checkin');`.
