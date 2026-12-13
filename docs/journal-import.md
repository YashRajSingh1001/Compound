# Importing your old journal

The importer runs on your own computer and writes straight to your database. The text never goes to an AI model or any other service.

1. In Google Docs, choose File, Download, Plain text (.txt). Save it anywhere, for example `journal.txt`.
2. Each entry must start with its date on its own line. These forms work: `2026-12-12`, `12 Dec 2026`, `12/12/2026` (day first), `December 12, 2026`, `Sat, 12 Dec 2026`. Everything under a date line belongs to that day.
3. Try it first. This saves nothing and tells you how many entries it found:

```powershell
npm run import:journal -- "C:\path\to\journal.txt"
```

4. If the count and the date range look right, save them. Days that already have an entry are skipped:

```powershell
npm run import:journal -- "C:\path\to\journal.txt" --apply
```

Add `--overwrite` only if you want the imported text to replace days that already have an entry.
