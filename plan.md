# Implementation plan · Discovered weekly follow-up

## What counts as done

An office manager opens one local HTML file, selects the weekly CSV and can immediately copy one accurate plain-text message per hiring manager with qualifying applications. Each entry gives the candidate, job, reason, days in status and next action. Every input record has an explained outcome. Reviewing or resolving held records is optional for copying valid messages. Opening the package and seeing results from the supplied sample takes under ten minutes with the README.

This is the original pre-build plan. It preserves the earlier waits and sample counts. The [December 14 timing revision](follow-up-research.md), [current decisions](decisions.md) and [expected sample rows](tests/fixtures/sample-expected.json) supersede those assumptions.

## Scope and evidence

| Source | What it establishes | Limit or trade-off |
| --- | --- | --- |
| [Exercise](instructions.txt) | A small tool, real sample plus synthetic test data, visible handling of messy exports, evidence and handoff. | Budget 4–6 hours. Keep manual review and email delivery. |
| [Decisions](decisions.md) and [glossary](GLOSSARY.md) | Single page, configurable delays and shared wording, read-only previews, local preference storage only. | A local file avoids setup and data transmission. Browser storage and clipboard access can fail. |
| [CSV](sample.csv) and [customer questions](customer-questions.md) | Evaluate the whole supplied file. Treat Status Date as entry into the current stage. | Coverage and true contact history are unknown. There is no application ID, manager address, booking date or offer deadline. Never infer missed contact, calendar events, or delivery. |

No backend, account, automatic sends, candidate outreach, CSV editing, per-manager editor, persistent run history or new data sources. No second “last week” filter. Keep inputs and pre-build documents unchanged. Use only the supplied fictional sample and synthetic records.

## Build sequence

### 1. Prove the offline package first · 25 minutes

- This folder has documents and a CSV, with no existing app or package scripts. Use Node 24 LTS and npm for development. Use React and TypeScript with Vite, a single-file inlining plugin, Papa Parse, Vitest and Playwright Chromium. Pin compatible versions in the lockfile. Keep browser automation, fixtures and the original sample outside the application bundle.
- Build `dist/index.html` with inline JS and CSS, system fonts, no lazy chunks, external assets or remote requests. Add an early meta Content Security Policy with default-src, connect-src, form-action and base-uri set to 'none', inline scripts and styles allowed, and data images only. Check the built policy and no blocked resources on load. As part of build, copy identical bytes to `Discovered-Follow-Up.html` in the project root, explicitly included in the submitted package and version control. Fail the build on mismatch. Target current desktop Chrome or Edge, verify in Chromium and record the exact version tested. Open an isolated copy via `file://` with networking disabled before building the rest of the UI. No local server or install for the office manager.
- Set up the build and test scripts described below. First write a hand-checked fixture of expected source rows from the table in this plan, independent of the implementation. Keep business rules in plain TypeScript functions that can be tested without a browser.

### 2. Read and reconcile records · 60 minutes

- In `src/import.ts`, strictly decode UTF-8, strip a leading BOM and parse comma-delimited CSV arrays with Papa Parse. Support escaped quotes, quoted commas, multiline fields and CRLF/LF. Retain original values and warnings. Report spreadsheet rows in record order (header = 1). Quoted line breaks never increment the row. Blank lines occupy a row number and are counted separately from data, excluding a final line terminator. Count delimiter-only or all-empty field records once as “empty record” in the quality summary, outside actionable review.
- Match headers after trimming, collapsing whitespace and folding case. Require Candidate Name, Email, Job Title, Hiring Manager, Status and Status Date. Ignore Assessment Score and extra columns for decisions. Report extras. Missing or ambiguous required headers, bad UTF-8, unreadable files and broken quoting with uncertain row boundaries stop generation with a specific correction. Explain empty or header-only files. Never present an incomplete parse as complete or leave prior drafts visible.
- Pad absent trailing optional or extra fields and warn. Hold other nonempty wrong-width rows once as “held · malformed” at medium priority. Show the raw row and expected field count. Exclude these rows from matching and routing because values may be shifted.
- Normalize spaces and case for comparisons, preserving first-seen display spelling. Parse dates strictly as YYYY-MM-DD, M/D/YYYY (month first, supported by 11/25) or D Mon YYYY (English). Validate actual calendar components, report formats found, and distinguish blank, impossible and future dates. Use integer calendar-day differences via UTC day numbers from date parts. Build today's default from local date parts. Recheck future dates whenever the reporting date changes. Format date labels directly from calendar parts with English month names (November 30, 2026). Show the slash-date convention. If any slash value is valid only as day-first, warn of inconsistent format and treat that value and ambiguous unequal slash dates as unusable until corrected. Still apply the closed-record exception.
- In `src/applications.ts`, group by trimmed lowercased email and normalized job as a pair. Never merge on name alone. With a usable key, collapse identical normalized records on the six required fields, ignoring score and extras. Preserve all source references and mark each extra copy once. Keep missing or invalid values distinct from valid ones. If remaining records with one key disagree, hold every distinct record in that group together, even for an active/Rejected conflict. Do not select the newest. Different jobs remain separate.
- After isolating blank, empty and malformed records, mark extra copies first. If every remaining record in a group is Rejected, close each distinct record and report discrepancies in the quality summary. Otherwise hold conflicting groups, including mixed active and Rejected. For the rest, hold missing required fields, unknown status and unusable dates on open records before testing below-threshold versus included. Unkeyed records stand alone. Missing fields on closed rows generate warnings only. Count each source data record once across these outcomes, with warnings separate.

### 3. Classify and generate drafts · 45 minutes

In `src/rules.ts`, use one status table for default waits, section and suggested action. Flag only when **days in status > configured wait**. Show elapsed days, not excess days. Apply one rule per application. The table below fixes the action text for the app and test expectations. Use the exact reason “{status} recorded {n} {day/days} ago. No later status recorded in this CSV.” Insert literal display values, choosing singular for one.

| Status | Default wait | Section and next action |
| --- | ---: | --- |
| Assessment Completed | 3 | Follow-up needed · Check whether anyone has made contact. If needed, call to discuss next steps. |
| Interview Requested | 3 | Follow-up needed · Check for a booking. If none exists, resend the invitation or call. |
| New candidate | 7 | Follow-up needed · Review the application and record the next step. |
| Send Assessment | 7 | Please verify · Check whether the invitation went out. Send it only if still pending. |
| Interview Scheduled | 7 | Please verify · Check the interview date. If it has passed, record the outcome. |
| Offer Sent | 7 | Please verify · Check whether a response has come in and whether follow-up is due. |
| Rejected | — | Closed, never configurable. |

- Assign held rows **medium** if conflict, malformed structure, unknown status or unavailable age prevents classification. Otherwise assign **high** when over the threshold and **low** when still within it. Keep every issue and suggested correction. Never guess a missing manager.
- In `src/drafts.ts`, group included records by normalized manager name. The export cannot distinguish two managers with the same name, so the office manager must check recipients. Keep known managers with no qualifying rows visible as a no-draft confirmation. Beside every draft or no-draft confirmation, show the manager's held row count and a control that opens those records in the review table. Count reliable source manager labels only. Keep ownerless rows in the global review list. No warning or held record goes into copied text.
- Generate plain-text and formatted versions of one message per nonempty group. Insert manager name, count and reporting date into a subject with configurable wording. Use a named greeting, introduction and sign-off. Keep these four shared text fields separate from generated facts. Present Follow-up needed before Please verify, skip empty sections, order each by decreasing age then ascending source row. Include name, job, recorded status, elapsed days, reason and next action once per application. Omit candidate addresses and scores. Treat CSV values and template text as literal text, never executable HTML. Offer {Manager}, {Applications} and {Date} as insertable variables in the shared editor. Keep all three in the subject. Preview a selected draft with staged settings or show a labeled example before import. Preserve previously saved prefixes when upgrading.

### 4. Build the office manager's workflow · 75 minutes

#### Manager Inbox · Design B

- In `src/App.tsx`, use one page. Before import, lead with the CSV picker and reporting date. Keep **Template & timing** settings expandable. After import, show the filename, replacement control, latest valid status date, and a summary labeled “Based on this CSV.” Place the review notice above the inbox and the data quality summary below it.
- **Full width.** Put the manager list on the left and the selected manager's read-only subject and body on the right. Start with the first available draft. Each list entry shows the name, applications in the draft, held records and copy progress. Keep the selected manager's name and both copy controls visible while reading a long draft. Use neutral surfaces, restrained indigo for selection and primary actions, and a clearly worded amber warning for urgent exceptions.
- **Beside an email window.** When two panes would squeeze the message, switch to a single-column checklist with one manager expanded at a time. Keep counts and copy progress visible when collapsed. Preserve the selection, copy progress and review state across resizing. Use keyboard-accessible controls, visible focus, text labels for priority and announced errors.

#### Informational exceptions · Option A

- Show **Records excluded from emails** with a concise explanation and an expandable review table. With the sample defaults on November 30, show “18 records need review. Five are past their waiting period and have no hiring manager. You can copy both prepared emails now.” Derive counts and wording from the current run. Only held rows count here. Closed, below-threshold and duplicate rows are explained separately.
- Keep the notice visible when the table is collapsed. Never require opening, acknowledging or resolving it to copy valid drafts. Show the source row, candidate, job, status, known age, reason and suggested correction. Group by priority, then job. Keep each conflict together with the differing fields visible. Let the office manager switch from a manager's held rows back to all held rows without losing the draft selection.
- No assignment, editing, or resolution controls. To correct a record, update it in Discovered and import a fresh export. File-level errors in step 2 still stop draft generation.
- Add a collapsed **All rows by outcome** view with row, candidate, job, manager, status, known age, outcome and reason. Provide counts, paging and access to the last record in both tables. Page by conflict group where needed to keep related rows together.

#### Run state and preferences

- Keep the import separate from derived results. On replacement, immediately clear old run state and ignore stale asynchronous completions. Recalculate from source records on valid date or threshold changes, including review priorities, counts, draft membership and ordering. Do not leave stale drafts copyable after invalid input. Date changes and new imports clear copy progress. Template edits update wording only.
- Offer read-only selectable subject and body with separate copy buttons. Try clipboard writes on user action. On failure, select the text and explain manual copy. Mark Body copied only after a successful write of the current body for the current manager and run. Never mark sent. Invalidate copied state for changed or removed bodies, including after Apply or Reset. Preserve it for unchanged bodies. Ignore late clipboard completions for obsolete text.
- In `src/preferences.ts`, start with built-in defaults. Apply settings together after validating exactly six nonnegative safe integer day counts (zero permitted, blank and fractions invalid) and four plain-text template fields. Generate mandatory candidate lines separately and validate the subject variables. Warn users to keep personal information out of shared text.
- Persist **only** the four unfilled template strings and six waits under one versioned app key in `localStorage`. Construct that payload from an allowlist, never the full state. Do not prefill editable fields from imported data. No reporting date, CSV, manager or applicant data, generated text, review rows or copy progress in storage, URLs or logs. Restore valid preferences on reopen. Reject malformed or unexpected saved data and use defaults. Catch storage access, read, write and removal errors. Remain usable in memory with an explicit warning that changes may not persist. Reset restores both defaults, removes only this key and recalculates without a new import. Local-file storage varies by browser and path.
- Keep processing linear except sorting. Use keyed maps and avoid repeated per-manager scans. Bound the displayed review rows and expand drafts on demand without truncating copied text. Yield between processing batches if browser timing reveals blocking. Keep an import busy state and measure on the standalone artifact.

### 5. Verify and package · 95 minutes

Create these scripts in `package.json` and run from this folder. Use `npm install` during initial scaffolding to create the lockfile. Reproduce from a clean install with the following commands.

```text
npm ci
npx playwright install chromium
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:large
```

- Map scripts to `tsc --noEmit`, `vitest run` scoped to unit tests, `vite build`, `playwright test tests/e2e/workflow.spec.ts` and `playwright test tests/e2e/large.spec.ts`, respectively. Require successful exits. Separate unit and browser discovery. Both browser suites open the isolated root deliverable in a clean browser context with external requests blocked and recorded. Fail on unexpected network attempts, page errors or missing assets.
- Add synthetic fixtures under `tests/fixtures/` named clean, messy, duplicates, boundaries, columns, empty and no-stuck with the .csv extension. Include header-only, invalid and duplicate headers, quoted multiline values, literal HTML, whitespace, reordered and unknown columns, score absent, missing fields on closed and active records, normalized duplicate and conflicting groups, unknown status, invalid and future dates, leap days and calendar differences across daylight-saving changes. Check strict boundaries at 0/1, 3/4 and 7/8 days and each status. Reconcile source counts and check warnings separately.
- Test identical normalized rows, all-Rejected differences versus mixed closed/open, missing optional tails versus shifted columns, blank and delimiter-only rows, multiline spreadsheet row numbering, bad UTF-8, ambiguous day-first evidence and a single application aged one day with a manager name containing `$&`. Test dates in two separate unit processes launched by the test script with TZ=America/New_York and TZ=Pacific/Auckland. Run focused Playwright date checks with the same timezoneIds and en-US locale. Pin the clock to 2026-11-30T02:00Z (local Nov 29 and Nov 30 respectively). Assert today's default, an explicitly selected November 30 in subjects in both zones and two elapsed days across March 7–9 and October 31–November 2, 2026, in New York.
- Exercise the **unchanged supplied export** through both the parser and the built page. Reset defaults and select **2026-11-30**. Assert exact membership, ordering, section headings, reasons, ages, suggestions and manager separation. Source rows below include the header as line 1.

| Outcome | Expected source rows | Count |
| --- | --- | ---: |
| Dana Wu · Follow-up needed | 15, 42 | 2 |
| Dana Wu · Please verify | 2, 33, 44, 9, 43, 36, 37, 39, 41 | 9 |
| Mike Torres · Follow-up needed | 13, 7, 26 | 3 |
| Mike Torres · Please verify | 5 | 1 |
| High review | 10, 18, 21, 22, 32 | 5 |
| Medium review | 3, 4, 6, 20, 24, 25, 45, 46, 48 | 9 |
| Low review | 8, 28, 35, 40 | 4 |
| Below threshold | 12, 14, 16, 17, 19, 23, 27, 30, 34 | 9 |
| Closed | 11, 29, 31, 38 | 4 |
| Extra copy | 47 duplicates 5 | 1 |

Total **47 = 15 included + 18 held + 9 below + 4 closed + 1 duplicate**. Row 45 has two warnings. Only Rosa's Plumber pair is held, her HVAC entry remains in Mike's draft. Assert all 47 once by outcome in unit and browser tests. Mike's panel links to six held rows (3, 4, 6, 24, 25, 48), Dana's to two (20, 46). Test a known manager with only held records and verify the no-draft confirmation still links to those records.

- Test the full-width inbox and narrow checklist. With review collapsed, copy both managers' drafts without acknowledging the 18 held records. Confirm that the five urgent unassigned rows stay visible in the notice and no held row appears in either email. Open Mike's six held rows, return to all 18, and resize. Verify that Mike stays selected, copy progress survives, and neither view allows editing or reassignment.
- Change Assessment Completed from 3 to 7. Dana loses row 42, Mike stays at 4. Raise it to 9 and rows 10 and 18 drop from high to low. Reset to recover the baseline. Check independent changes to each setting, invalid input, changed greeting, no-draft state, selectable previews, successful and denied copy, stale copy resets and replacing the file with empty or malformed input.
- Inspect the saved payload for the exact allowlist and absence of sample data. Test same-path reload with working storage, corrupt values, denied storage, failed writes and reset with an unrelated sentinel key. Verify that only preferences can return. Use a controlled storage double if native file storage is unavailable and record native behavior separately. Manually check real copy and paste into a local text editor.
- Generate `large.csv` during testing with 10,000 unique synthetic applications and known results. Measure file selection through usable results on the built page. Target under five seconds. Capture actual duration, machine and browser, verify responsiveness and count reconciliation, and compare complete copied output through the last entry. Report timing misses explicitly. Include enough held records to exceed one review page and verify navigation to the last held record and the last outcome. Test interleaved conflicts and verify their records remain adjacent.
- Time a fresh README walkthrough under ten minutes. Separately target under two minutes from sample selection through date selection, review and copying both subjects and bodies, excluding exception investigation and sending. Keep targets distinct from measured results.

## Handoff

Link the prebuilt `Discovered-Follow-Up.html` from the README. Explain that an offline file avoids setup and copy-ready plain text works across mail apps without accounts. Recommend a fresh Discovered export when correcting records, or comma-delimited UTF-8 with ISO dates. Deliver the verified root HTML alongside source, lockfile, sample, plain-English README and evidence. Document the offline steps, date and threshold meanings, preference limits and reset, missing information, manual clipboard fallback and how to reimport corrections. Include the existing definition of done and customer questions. Retain test output, expected versus actual counts, timings and screenshots of clean and messy results. Keep raw unedited agent logs and the half-page next-steps and reuse note. Record the required 5–10 minute setup walkthrough and prepare the written setup answers and profile links listed in the brief. Use the applicant's own actual setup details. Share or submit externally only when authorized.

The sequence budgets about five hours before final recording and contingency. If time is tight, prioritize correct classification, safe routing, offline operation and verification over visual polish. A plan review does not certify the future implementation.
