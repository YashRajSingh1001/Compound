# Journal in a Google Doc: one-time setup

1. Open console.cloud.google.com and pick the same project you used for Google Health.
2. APIs and services, Library, search "Google Docs API", press Enable.
3. APIs and services, OAuth consent screen (or Google Auth Platform), Data access, Add or remove scopes. Add `https://www.googleapis.com/auth/documents` and save.
4. Run `supabase/migrations/0015_google_docs.sql` in the Supabase SQL Editor.
5. Push the code, then open https://compound-gray-pi.vercel.app/api/google-docs/connect while signed in to Loop and approve. Loop creates a doc called "Loop journal" and shows its link.
6. To use your own doc instead, tell Claude: "use this doc for my journal" and paste the link.
7. Re-paste the instructions box into your Claude Project so Claude writes the daily entry.

If your Google app is in "Testing" mode, the approval can expire after 7 days. Publishing the app to "In production" avoids that.
