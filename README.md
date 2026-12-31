# Trackit

A personal dashboard with daily tasks, finance, countdowns, knowledge, saved links, a calendar, analytics and settings. Each dashboard summary has a **View all** list. Select a row to read details. Use the corresponding section in the sidebar to add, edit or delete records. **Customize** arranges widgets and **Ctrl K** opens search. The sidebar collapses on desktop and becomes a menu on phones.

## Run on this computer

Use Node.js 24 with npm. Run these commands in the Trackit folder for a clean install and a local production preview.

```powershell
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4183 --strictPort
```

Open [Trackit](http://127.0.0.1:4183/). Keep using the same browser and address to see local data. For development, use `npm run dev` and the URL printed by Vite. That address can have its own local workspace.

For a hosted installation, serve the contents of `dist` at the root of an HTTPS origin. Use the browser installation option on supported devices. The production service worker caches the shell and assets. After an initial online load the local workspace can run offline. Close existing tabs when installing an updated build.

## Bring your countdowns across

- On the same origin and browser profile, the first local launch copies the original `remember.v1` reminders, categories and trash into IndexedDB. The old value remains untouched.
- If you opened the original HTML file directly, open the updated `index.html` at that same file path in the same browser profile. Use **Download countdown backup** if offered. For a different server or browser use the original JSON backup.
- Open **Settings → Restore JSON** and choose **Merge** to keep current records. **Replace workspace** downloads a backup first and replaces the active Trackit workspace, including its preferences. Inspect the destination account before restoring.
- Local mode is accessible to anyone using this browser profile. The old shared username and password have been retired. To sync, choose **Settings → Sign in to sync**. Use an existing Supabase account or create one and complete email verification if required. Use **Settings → Import local workspace** to copy browser records into that account. Signing out returns to local mode.

## Supabase

The configured My Library project already has the Trackit migration. Its other tables are independent. The project shares Supabase Auth across its apps, including password changes. Client configuration lives in the ignored `.env.local` file.

For a new project, run [supabase/trackit.sql](supabase/trackit.sql) once, enable email authentication and configure your app URL for email confirmation. Copy `.env.example` to `.env.local`, supply the project URL and an active publishable key, and restart Vite or rebuild. Keep server secrets out of all VITE variables. With both variables absent the app works locally.

Each account has one `trackit_workspaces` row with its revision, preferences, daily notes and label definitions. Its related `trackit_records` rows store individual module records with nested schedules, dated outcomes, views and files. Owner policies protect both tables. The two invoker functions read and save consistent snapshots. Only changed record rows are written. Attachments travel in the private workspace JSON, with a 2 MB limit per uploaded file. Large libraries increase transfer size and can reach browser or project limits.

Signed-in workspaces refresh on focus and every 30 seconds while visible. A signed-in reload needs a network connection. If a save fails, keep the tab open until synced or download the pending edits. A revision conflict stops overwrites. Download edits and reload the latest data. Merge adds missing records and keeps existing IDs and preferences. Reapply any changes to already matching records manually.

## Using the trackers

- **Daily Tracker** shows each scheduled occurrence. Complete, skip or reopen it independently. Past pending occurrences count as missed. Set the interval for custom repeats. Select a task to edit or archive it. Saved outcomes remain available in history. The daily note belongs to the selected date.
- **Finance Tracker** supports period summaries and all-history search. Select a transaction to edit it. CSV and print reports use the current filters. The default currency is INR. Currency changes affect labels and formatting only.
- **Countdowns & Events** keeps the series, game and movie presets, custom date and time pickers, grouped timers, category management and recycle bin. List view separates grouped events. **Calendar** connects dated tasks and events across day, week, month and year views. Schedules use the selected timezone and keep wall-clock times when the preference changes.
- **Knowledge Repository** accepts images, files, AI details and custom fields. Create repositories and folders when saving entries or in Settings. **Saved Content** supports YouTube embeds, optional thumbnails, original links, favourites and a history of opened entries. Mark items watched or read to count them in analytics. You can disable third-party previews in Settings.
- **Analytics** shows task completion, streaks, learning and spending. Focus a chart bar for its value. **Settings** includes JSON backups with attachments, CSV summaries and print reports. Choose Save as PDF in the print dialog. Protect exported files like any private records.
- Notifications require permission and an active app. Mobile and background browser limits can delay or suppress them. There is no background delivery server.

## Development and verification

React and TypeScript drive the workspace. The existing event forms and timers live in `public/events.js` with their styles in `styles.css`. The adapter in `src/main.tsx` connects them to the shared store. See `src/model.ts` for validation and migration, `src/time.ts` for calendar arithmetic, `src/storage.ts` for persistence, `src/reports.ts` for exports and `scripts/offline.mjs` for the asset cache. See [PLAN.md](PLAN.md) for scope and design.

```powershell
npm test
npm run build
npm run e2e
```

The unit tests use Node and an in-memory PostgreSQL instance. Browser tests use installed Chrome and the production preview. They use temporary browser profiles and simulate account responses for sync checks. No production test user or records are required.
