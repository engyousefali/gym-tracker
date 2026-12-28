# Gym Tracker — Claude Code instructions

Personal, offline-only gym workout tracker (Expo / React Native). One user, no backend, no login.
The full spec is in `DOCUMENTATION.md` (written in Egyptian Arabic). Read it before starting any task.

## How we work

- Build in the order of the roadmap at the end of `DOCUMENTATION.md` ("نبدأ عملي إزاي"). One step at a time.
- At the start of a session, check the checklist in `DOCUMENTATION.md` to see which step is next.
- When a step is done: run `npx tsc --noEmit` and `npm test`, fix errors, tick its checkbox in `DOCUMENTATION.md`, and summarize what changed.
- Tests: `tests/*.test.mts` run the real `src/` modules in Node 24 on an in-memory SQLite (`tests/harness.mts`). Add one for new DB logic.
- Ask before adding a dependency that is not in the stack below. Install Expo packages with `npx expo install`.
- Git: `main` on https://github.com/engyousefali/gym-tracker (private). Commit messages in English.
- Explain things to me in Egyptian Arabic; keep code, identifiers and commit messages in English.

## Stack

- Expo SDK 58 + TypeScript (strict) + Expo Router (file-based routes in `src/app/`, alias `@/` = `src/`)
- expo-sqlite + Drizzle ORM (`drizzle-kit` for migrations, `babel-plugin-inline-import` to bundle the `.sql` files). Schema in `src/db/schema.ts`
- The active workout lives in SQLite (session with `ended_at = NULL`, each set written immediately); Zustand holds only position + rest timer
- Zustand with `persist` for the active workout (`src/store/workout.ts`)
- Android only (user's phone). Rest-timer notification = local Expo module `modules/rest-timer` (Kotlin, ongoing
  notification + chronometer + pause/resume/Reset actions), not Notifee (unmaintained since Dec 2024). No iOS Live Activity.
- Builds: EAS cloud (`eas.json`: `development` = dev client, `preview` = standalone APK). No local Android SDK on this
  machine, so Kotlin is only compiled by EAS. Never commit/keep a generated `android/` folder (CNG).
- Expo Go still works for everything except the notification (`RestTimer` native module is null there → no-op).
- Charts: own components on react-native-svg (`src/components/charts.tsx`), single series in the accent color,
  laid out `direction: 'ltr'` (time axis). No charts library.
- Files: expo-file-system (new `File`/`Paths` API) / expo-sharing / expo-document-picker

## Domain rules (do not break these)

1. **Template vs. what happened.** `day_templates` + `template_exercises` hold only the exercise list and order. No sets, reps, equipment or unit in templates.
2. **Today-only edits.** When a day is picked, copy its template exercises into `session_exercises`. Every edit during a workout (add / remove / reorder exercises, pick equipment, change unit, set CRUD) touches only the session rows, never the template.
3. **Exception:** adding a new equipment option with the "+" button inserts a new row in `variants`, so it is available next time.
4. **Sets belong to a variant.** `sets` → `session_exercises` (which holds `variant_id` and `unit`). "Last time" numbers = the latest `session_exercises` with the same `variant_id`.
5. **Units.** `kg` or `plates`. Cable variants default to `plates` (`variants.default_unit`). Never mix units in stats or charts; 1RM only for kg.
6. **Rest timer counts up.** It (re)starts from 0 when the user taps "+ مجموعة". The elapsed rest is saved as `rest_seconds` on the new set. Store `restStartedAt` (+ `pausedElapsed` for pause), never a running counter, so time survives the app being killed. Controls: pause / resume / reset. No timer for back-dated sessions.
7. **Back-dated sessions** use the same flow with a chosen date and `source = 'manual'`; CSV import uses `source = 'imported'`.
8. No week schedule: the user picks the program and day each time.
9. **Timed exercises.** `exercises.kind` is `reps` or `time` (cardio, plank). Timed sets store `sets.duration_seconds` (stopwatch per set, start time in the store like the rest timer); no weight/unit shown, progress charts the longest set.

## UI

- Arabic, right-to-left. All user-facing strings in Egyptian Arabic.
- RTL comes from `direction: 'rtl'` on every screen root (`src/components/Screen.tsx`) and on each `Modal` root, not from I18nManager (doesn't work in Expo Go). Use `AppText` (Cairo, weight prop) instead of `Text`.
- Dark theme from the prototype (https://claude.ai/artifact/Qh5EG6dVfV2V68GKtMXaJZ):
  - background `#0F1113`, surface `#1A1D21`, surface-2 `#24282D`, border `#2E3338` / `#3A4046`
  - text `#F2F4F5`, secondary text `#D5DADE`, muted `#9AA3AB`
  - accent `#C8F25A` (text on accent: `#0F1113`)
  - font: Cairo (expo-google-fonts), rounded cards (radius 12–18)
- Touch targets at least 44 px. Big inputs for weight and reps (used between sets, sweaty hands).
- Screens and their contents: see the "الشاشات" table in `DOCUMENTATION.md`.

## Project layout

```
src/app/                 routes (index, workout/systems, workout/days, workout/today, workout/log, workout/summary, history, history/[id])
                         today + log double as the editor for a finished session (ended_at set): no timer, store untouched
src/theme.ts             color + font tokens
src/db/workout.ts        workout queries/mutations (sync Drizzle calls). In raw `sql` subqueries write the outer
                         table literally ("sessions"."id"): in single-table selects drizzle renders ${col} unqualified
src/db/useDbQuery.ts     hook: run a sync query, re-run after any DB write
src/lib/                 date (local YYYY-MM-DD, Arabic labels), arabic (count words), number (parse Arabic digits)
src/features/import/     csv.ts: pure CSV parse + validation (src/db/importCsv.ts writes it)
src/features/backup/     share/pick files; src/db/backup.ts builds/validates/restores the JSON (all tables, ids kept)
src/app/settings.tsx     CSV import, backup export/restore, notification permission
src/app/programs*        screen 8: programs tab (→ programs/[programId] days → template/[dayId] exercise list) and
                         library tab (→ library/[exerciseId]: name, muscle, equipment + default unit). Queries in
                         src/db/library.ts; anything used in history can't be deleted, deleting a day/program keeps
                         sessions (day_name stays). Shared UI: ReorderRow, ExercisePickerSheet, PromptModal
src/app/progress*        months bar chart + exercise list; per exercise: series by (equipment, unit), weight / 1RM (kg
                         only) / reps chart, PRs, table. Stats are pure in src/features/progress/stats.ts
Back-dated workout: home → workout/systems?mode=manual (DatePicker) → days?date= → source 'manual', no timer
src/db/                  schema.ts, client.ts, seed.ts, migrations/ (after editing schema: `npx drizzle-kit generate --name <change>`)
src/store/workout.ts     active workout position + rest timer state (persisted in expo-sqlite/kv-store)
src/features/timer/      RestNotificationSync: store ↔ notification (show/hide, adopt button presses via timerUpdatedAt)
modules/rest-timer/      native module (Kotlin): RestTimerModule, ActionReceiver, Notifier, TimerState (SharedPreferences)
src/components/          shared UI
```

## Seed data

The default program "أماميات / خلفيات" with its exercises, muscles and equipment is listed in `DOCUMENTATION.md` ("النظام الافتراضي"). `src/db/seed.ts` must insert exactly that list, and run only when the database is empty.
