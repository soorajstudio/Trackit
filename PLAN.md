# Trackit · Software requirements and delivery plan

## Scope and acceptance

One person manages a private workspace across devices. The dashboard is home. Preserve existing countdown screens, presets, grouped timers, date and time pickers, categories and recycle bin. A browser with existing remember.v1 data must be able to use it locally without losing the original. A different origin or device can import a JSON export. Never upload local data to an account implicitly.

| Destination | User flow and acceptance check |
| --- | --- |
| Dashboard | See local date and time, today's task completion and streaks, live events, income and expenses, recent notes and saves. Quick-add any record. Hide and reorder widgets, then reload. |
| Daily Tracker | Choose day, create a task with priority, category, deadline, reminder and repeat unit/interval. Complete, skip or reopen a single occurrence. Review missed days, history, daily notes and streaks. Edit, archive, restore or delete. |
| Finance Tracker | Record income or expense with time, amount, payment method and notes. Search, filter, edit, delete and export transactions. Compare periods and spending by category, defaulting to INR. |
| Countdowns & Events | Keep current flows, integrate calendar and dashboard, add missing event fields, list layout, approaching dates and history. |
| Knowledge Repository | Organize by repository, folder, category and subcategory. Add files, URL, notes, metadata, AI details, rating, status and tags. Search, filter, sort, view and edit in grid or list. |
| Saved Content | Save a link with platform, thumbnail, tags and notes, favourite it and track viewing. Use supported embeds or open the original. Search, filter and switch layouts. |
| Calendar | Move between days, weeks, months and years. Open dated tasks, deadlines, reminders and events, including repeats. |
| Analytics | Select periods to inspect completion, consistency, streaks, spending, knowledge and viewing activity. Drill into chart values. |
| Settings | Manage profile, preferences, categories, dashboard, privacy, notifications, account, JSON backup/restore, CSV and printable PDF reports. |

## Interaction and design

Keep the blue bell, lake artwork, DM Sans and existing editorial accents. Use a collapsible sidebar, compact phone navigation, clearly labelled actions, visible keyboard focus, accessible dialogs, consistent line icons, neutral surfaces and restrained colour for status. Include dark, light and system modes, loading, validation, empty and failure states. Reduce motion when requested.

## Architecture and data

Use Vite, TypeScript and React for the shell and new screens. Isolate the existing JavaScript event UI behind an adapter to retain its specialized behaviour. Keep shared scheduling, date, validation and aggregation functions separate from views. Use browser persistence for local mode, a service worker for the app shell, and Supabase Auth and PostgreSQL for signed-in workspaces. Store client configuration outside version control. Scope queries and row policies to the authenticated owner. Detect conflicting saves and offer recovery. Keep account and local storage separate.

| Data | Ownership and relationships |
| --- | --- |
| Profile and preferences | One per auth user, with timezone, formatting, dashboard and notification settings |
| Categories and collections | Per-owner categories with nested subcategories, repositories with folders |
| Events | Category/subcategory references, local schedule and interval, metadata, completion history and trash state |
| Tasks | Schedule definitions with dated outcomes keyed by task and date. Daily notes keyed by date |
| Transactions | Dated income or expense with category, amount and payment method |
| Knowledge and saved links | Per-owner entries with collection references, status dates, metadata, attachment references and viewing history |

Use an owner-scoped workspace revision for consistent multi-module restore and sync. Keep file access private. Organize source into application shell, module views, data adapters, reusable components and domain utilities under src, static resources under public, schema under supabase and checks under tests.

## Constraints

Cloud operation requires a Supabase project, schema installation and public client configuration. No project configuration was found in this checkout. Local mode trusts the device. Offline storage is subject to browser quotas. Browser reminders depend on permission and an active app. Third-party platforms may restrict previews. PDF export uses the browser print dialog. Recurrences use the workspace timezone and calendar boundaries. Currency choice changes display without exchange-rate conversion.

## Phases after approval

1. Add the shell, local migration, authentication, storage, sync and countdown integration.
2. Implement daily tracking and finance, then knowledge and saved content.
3. Connect dashboard, calendar, analytics, preferences, reports and offline installation.
4. Verify build, date calculations, data isolation, backup, CRUD, mobile and desktop flows. Document setup, test results and any unverified external integrations.
