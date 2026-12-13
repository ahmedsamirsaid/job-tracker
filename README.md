# Jobflow

A two-person application board for GitHub Pages. Search external job boards, save postings, drag cards between stages or use the card menu, track follow-ups, and link the résumé version used for each job. Closed jobs appear in a sixth column when present.

## Try locally

Use Node 24. Run `npm ci`, `npm run build`, then `npm run preview -- --host 127.0.0.1`. For development use `npm run dev`.

On localhost, the preview loads Job tracker.xlsx automatically for new boards and untouched samples. Existing edits are preserved. Use **Import Excel** to replace a saved board. Local changes live only in this browser on this site and path. Export JSON before changing browsers or switching to team mode. Backups contain private data in plain text.

## Two-person sync

1. Create a dedicated Supabase project. Under Authentication → Users, create two confirmed email/password accounts. Disable public signup. Give each teammate their own sign-in.
2. Copy both user UUIDs into a private copy of team.sql in the SQL editor, replacing the two placeholders. Run once. Check that the Data API exposes public.tracker. The policy allows both users to read and edit the entire board. Changing a display name does not change access.
3. For local development put these two values in an ignored .env.local file and restart Vite. For Pages, set them as repository variables under Settings → Secrets and variables → Actions → Variables before building.
   - VITE_SUPABASE_URL is the HTTPS project URL.
   - VITE_SUPABASE_KEY is the publishable key beginning with sb_publishable_. Everything in the frontend is public. Never use a secret or service role key.
4. Sign in and set the names or import once from one account. The other account sees the same workspace. The tracker polls every ten seconds while visible outside editors. Concurrent saves use a revision check. If a save conflicts, copy any unsaved notes, close the editor, reload and retry.

## Import and privacy

Use the original Job tracker.xlsx layout. The first two worksheets supply member names. Columns A through J are Role, Company, Where, Visa / remote, Fit, Resume, Status, Checked, Link and Notes. Keep the original stage names. The browser reads the file, including embedded hyperlinks. Confirming replaces all jobs, names and résumé references. In shared mode those records go to Supabase. The workbook itself stays on your computer.

Set restricted document links in Resumes. Grant the intended readers access at the document provider. Never put private files or backups in the published directory. Use a dedicated site origin if other applications on the same host are untrusted, since browser storage is shared by origin.

## Publish

Create an empty GitHub repository, select **Settings → Pages → Source → GitHub Actions**, configure the two variables for shared access, and push the project to main. The workflow publishes only dist. Re-run it after variable changes. Without both variables configured together, a partial configuration fails the build. Omitting both enables local mode.

```sh
git remote add origin https://github.com/OWNER/REPOSITORY.git
git add .github .gitignore README.md *.js *.mjs *.html *.css package*.json team.sql
git commit -m "Build Jobflow application tracker"
git push -u origin main
```

## Verify

Run `node database.test.mjs` for a local PostgreSQL policy check with simulated identities. With the production preview on port 4173, run `npx playwright install chromium` then `node test.mjs`. The browser test checks workbook import when the original 40-row file is present. Test the deployed sign-in with each account before adding sensitive data.

[Pages workflow reference](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Supabase row security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Open the private workbook on Pages

[Visit Jobflow](https://ahmedsamirsaid.github.io/job-tracker/) and click **Import Excel** to load your own file. Open the private link once per browser to decrypt the initial snapshot. The regular URL then reopens the saved board. Anyone with the link can read the snapshot. Keep it out of Git and share only with your teammate. Changes are browser-local. To revoke access to future snapshots, encrypt them with a fresh key. Previously downloaded copies cannot be revoked.

You can also run `node launcher.mjs` alongside Job tracker.xlsx to generate Open-Jobflow.private.html. Open that file locally and click **Open my tracker**. It passes the workbook to the Pages tab in your browser on first use. It preserves a previously saved board. The generated HTML includes a full copy of the workbook. Keep it private. Regenerate it after spreadsheet changes and use Settings → Import Excel to deliberately replace existing data.

## Daily openings

[Browse jobs](https://ahmedsamirsaid.github.io/job-tracker/#jobs) or choose Find jobs on your unlocked board. Choose a member, filter by location, mode or discovery date, and click Track to review and save a posting. “Recommended” puts Egypt first, then remote openings mentioning EMEA, Africa or worldwide availability. Check location restrictions, sponsorship and availability at the employer. A listing can be active on an employer's board even if posted months ago.

The [GitHub Actions workflow](https://github.com/ahmedsamirsaid/job-tracker/actions/workflows/pages.yml) runs daily at 08:17 Africa/Cairo. **Run workflow** on main requests an extra refresh. Pushes deploy without recollecting. The collection job commits only public/jobs.json and scripts/seen.json when changed. Build and publish follow in that same workflow. Check the run summary for new counts and warnings. GitHub may delay scheduled jobs.

- scripts/sources.json contains employer board identifiers for Greenhouse, Ashby, Lever, Workable and SmartRecruiters. Add verified public board identifiers here. No sign-in or private board keys are needed.
- scripts/collect.mjs matches engineering, data, AI and research titles worldwide. It reads public job metadata without collecting candidate details or storing descriptions. Work mode uses explicit source fields and employer wording, otherwise Unspecified. First found is the Cairo discovery date, separate from the employer's published date.
- public/jobs.json holds current matches. Successful refreshes remove missing listings. Failed sources retain prior results and show a warning. If all feeds fail, the workflow stops before publishing. A rate limit pauses further requests to that platform for the run.
- scripts/seen.json preserves first discovery dates using hashes of source posting IDs and normalized URLs. A job returning with a known ID or URL retains its original discovery date. A repost with a new ID and URL can count as new. Different requisitions may share a title. Collection never changes existing applications or the private snapshot.
- With Node 24, run `node --test scripts/collect.test.mjs` for offline tests, `node scripts/collect.mjs` for a refresh and `node scripts/browser.test.mjs` against the local production preview for an end-to-end check.
