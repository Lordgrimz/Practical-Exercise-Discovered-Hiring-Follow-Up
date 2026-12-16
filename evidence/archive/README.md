# Previous verification runs

[Back to the latest results](../latest/README.md)

These screenshots, timings and counts reflect earlier versions of the tool.

## December 16 · Before manager questions

The [earlier review workflow](2026-12-16-before-questions/README.md), [test log](2026-12-16-before-questions/tests.txt) and [timed AI walkthrough](2026-12-16-before-questions/office-manager-timing.md) cover `65d3d0e`. That version kept all questions out of the drafts. Its timings apply only to that build.

## December 14 · Formatting checks before in-app corrections

The [December 14 report](2026-12-14/README.md) and [test output](2026-12-14/tests.txt) cover tagged fields and the earlier two-shortcut inbox. The [current workflow](../latest/README.md) adds a dedicated review page and in-app corrections.

## December 14 · Email editor before the formatting checks

[Sample](editor-sample.png) · [Email preview](editor-preview.png) · [Issue counts](editor-issues.png) · [Mobile](editor-mobile.png) · [Clean export](editor-clean.png) · [Messy export](editor-messy.png) · [Excluded rows](editor-fixes.png)

The [test run for commit `43e9e38`](editor-tests.txt) passed 107 unit tests in each time zone, 27 browser tests and three large-file tests. A subsequent check found a gap. The unknown status kept row 6 out of the email, but correcting the status alone let the name `<b>Dee</b>` into the draft as literal text. The [current checks](../latest/README.md) cover that case.

## December 14 · Excluded records by issue

[Inbox](review-inbox.png) · [All exclusions](review-excluded.png) · [Due without a manager](review-due.png) · [Narrow layout](review-narrow.png) · [Build and tests](review-tests.txt)

With November 30 as the reporting date, **Review 18 excluded** opened the 18 held rows. Rows 10, 18, 21, 22 and 32 came first. **5 due without a manager** opened exactly those five. With December 14 as the reporting date and the same file, the second button opened nine rows. Row 45 lacks a date, so it stayed out of the due list on both dates.

The **Issue** filter found ten records with no hiring manager, five with missing status dates and four conflicting records. Eli Kim's row 45 matched each of its two issues and appeared once in the full list. With all waits set to 21 days on November 30, the five due rows showed **Weekly review**. A due record that already had a manager did not increase the unassigned count.

Keyboard checks verified focus on each destination heading. The due list fit at widths of 320, 390, 768, 881, 1000 and 1366 pixels. Type checking, 102 unit tests in each time zone, 24 offline browser tests and three large-file tests passed. Both 10,000-row checks reached usable results in under one second on this machine.

## December 14 · Revised waiting periods

[Research and decision](../../follow-up-research.md) · [Expected source rows](../../tests/fixtures/sample-expected.json) · [Sample inbox](timing-sample.png) · [Narrow inbox](timing-narrow.png) · [Settings](timing-settings.png)

[Build and test results](timing-tests.txt) cover type checking, 99 unit tests in each of two time zones, the single-file build, 23 offline browser tests and three large-file tests. The 10,000-row checks reached usable results in 298 ms with two managers and 327 ms with 100 managers. The download test compared the preview with the first three CSV rows and checked an eight-day-old offer with a twelve-day wait.

The offline November 30 report includes 16 applications. Dana Wu has three follow-ups and nine verifications. Mike Torres has three follow-ups and one verification. Lena Smith, row 34, is the only addition to the earlier report. Eight records are waiting, 18 are held, four are closed and one is a duplicate. Together these account for all 47 source records.

Call checks cover rows 7, 15, 34 and 42. Two applications need booking checks and 14 have spent more than a week in status. These lists overlap. The five high-priority held records remain unassigned.

In a separate offline check, setting all six waits to 21 days left all 14 long waits visible under **Please verify**, with no call or booking prompts. The five high-priority holds stayed visible. The older runs below used the original defaults.

## Previous Candidates action list

[Standalone build and test output](action-list-tests.txt) covers type checking, 97 tests in each time zone, 22 offline browser workflows and 3 large-file tests. The 10,000-row test reached usable results in 276 ms on this run.

[Default table](action-list.png) · [Call checks](action-calls.png) · [Mobile booking checks](action-bookings.png)

With the November 30, 2026 sample, Enter selected each action and Space restored all 47 records. Call checks matched rows 7, 15 and 42. Booking checks matched rows 13 and 26. Long waits matched 14 records. The actions overlap and include only applications in emails.

The counts below include visible buttons, inputs, dropdowns and disclosure controls in Candidates above the first result, including the sort header. The default view had no horizontal overflow at any tested width.

| Width | Controls before → after | First row from top in pixels before → after |
| ---: | ---: | ---: |
| 1366 | 17 → 6 | 357 → 346 |
| 1024 | 17 → 6 | 357 → 346 |
| 768 | 16 → 6 | 394 → 337 |
| 390 | 16 → 6 | 610 → 494 |
| 320 | 16 → 6 | 610 → 540 |

## Previous Candidates table

[Test output](candidate-table-tests.txt) records a successful type check, 94 unit tests in each of two time zones, a standalone build, 22 browser tests and 3 large-file tests. The 10,000-row file took 345 ms to reach usable results on this run.

[Offline comparisons](candidate-table-verification.txt) confirmed that all 47 sample outcomes and priorities and both manager emails matched the previous build. With the November 30, 2026 reporting date, 3 applications warranted a call check, 2 warranted a booking check and 14 had spent more than seven days in status. These filters cover applications in emails and can overlap. The export cannot confirm whether someone called or booked.

Increasing the assessment wait from 3 to 7 days reduced call checks from 3 to 2. The page and results fit widths of 320, 390, 768, 1024 and 1366 pixels without horizontal scrolling.

[All candidates](candidates-all.png) · [Call checks](candidates.png) · [Mobile booking checks](narrow-candidates.png)

Standalone HTML SHA-256 `7a1154fa0b4a9723fb7a38131ff229ef5a75fa82614241b3d66612914a406dc0`

## Previous verification

[Command output](test-output.txt) covers installation, type checking, unit tests in New York and Auckland time zones, the build, offline browser workflows and the large CSV check. Runs used Windows 11 on an AMD Ryzen 7 5800H with about 16 GB of memory and Chromium 160.0.8195.19.

The final clean install passed type checking, 85 unit tests in each time zone, 18 browser workflows and two large-file tests. The [review record](review.md) covers the earlier implementation. The current tests also check tab navigation, manager search, the staged reset and its cancellation, and narrow-screen filters.

### Sample check

With the original waiting periods and a reporting date of November 30, 2026, both the classifier and the offline page matched the expected spreadsheet rows from the [pre-build plan](../../plan.md).

| Outcome | Expected | Observed |
| --- | ---: | ---: |
| Dana Wu · follow-up and verification | 2 + 9 | 2 + 9 |
| Mike Torres · follow-up and verification | 3 + 1 | 3 + 1 |
| Held · high, medium and low | 5 + 9 + 4 | 5 + 9 + 4 |
| Within waiting period | 9 | 9 |
| Closed | 4 | 4 |
| Extra copies | 1 | 1 |
| Source records | 47 | 47 |

Dana had two held rows and Mike had six. Ten lacked a manager. Row 45 had two issues but counted once. The Plumber records for Rosa Lopez conflicted. Her separate HVAC application appeared in Mike's draft. Hana Lee's second record pointed back to row 5. Raising the assessment wait to seven removed Ivan Santos from Dana's draft. Raising it to nine changed the priority of rows 10 and 18.

### Screenshots

- [Opening the local file](start.png)
- [Clean export](clean.png) with five applications in emails, two within their waiting periods and one closed
- [Supplied sample](sample.png) and [narrow window](narrow.png)
- [Settings](settings.png) and [search across 100 managers](many-managers.png)
- [Messy export](messy.png) with bad dates, unrecognized statuses, shifted columns and a missing manager. Row 6 deliberately contains `<b>Dee</b>` and a script-like status in the [test file](../../tests/fixtures/messy.csv). The review table shows both as text. Four records entered emails, nine were held and one was closed. Empty records and blank lines are counted separately.

### What the checks establish

Playwright opened a copy of the standalone HTML in an otherwise empty folder. The browser was offline. The tests checked for unexpected requests, page errors, external resources and changes to the URL. Real local file storage restored settings after a reload. Tests also simulated blocked reads, failed writes, corrupt settings and a denied clipboard. The native clipboard check granted permission in Chromium and pasted both managers' subjects and bodies into a second plain-text field. Full-text comparisons checked every paste.

A clean-install run took 288 ms from opening the HTML to sample results and 619 ms from file selection through four verified pastes. These are separate automated timings. The under-ten-minute setup and under-two-minute weekly workflow targets still need a timed human walkthrough, including reading the instructions and checking the messages. An external desktop editor was not tested.

The generated 10,000-row file reached usable results in 347 ms in that run, inside the five-second target. Each of two drafts contained all 4,900 expected applications. The other 200 records were held. Tests compared the complete copied text and navigated to the last row in both the filtered and full candidate lists.

A second 10,000-row export distributed applications unevenly across 100 managers and varied statuses and dates. Results appeared in 289 ms. The test found Manager 087, copied both fields, checked 99 remaining drafts, opened 198 overdue records, followed a candidate to Manager 099 and switched back to Manager 087 using the narrow picker. These local timings measure access to the first draft. They do not measure the time to review every application or guarantee that a mail client accepts a very large draft.

The build log includes npm's install-script notice for esbuild and Vite's warnings about ignored React client directives from the icon library. The build, byte comparison and offline checks completed successfully.
