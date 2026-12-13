# Verification

## Candidates action list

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

With default waiting periods and a reporting date of November 30, 2026, both the classifier and the offline page matched the [expected spreadsheet rows](../tests/fixtures/sample-expected.json) from the [pre-build plan](../plan.md).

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
- [Messy export](messy.png) with bad dates, unrecognized statuses, shifted columns and a missing manager. Four records entered emails, nine were held and one was closed. Empty records and blank lines are counted separately.

### What the checks establish

Playwright opened a copy of the standalone HTML in an otherwise empty folder. The browser was offline. The tests checked for unexpected requests, page errors, external resources and changes to the URL. Real local file storage restored settings after a reload. Tests also simulated blocked reads, failed writes, corrupt settings and a denied clipboard. The native clipboard check granted permission in Chromium and pasted both managers' subjects and bodies into a second plain-text field. Full-text comparisons checked every paste.

A clean-install run took 288 ms from opening the HTML to sample results and 619 ms from file selection through four verified pastes. These are separate automated timings. The under-ten-minute setup and under-two-minute weekly workflow targets still need a timed human walkthrough, including reading the instructions and checking the messages. An external desktop editor was not tested.

The generated 10,000-row file reached usable results in 347 ms in that run, inside the five-second target. Each of two drafts contained all 4,900 expected applications. The other 200 records were held. Tests compared the complete copied text and navigated to the last row in both the filtered and full candidate lists.

A second 10,000-row export distributed applications unevenly across 100 managers and varied statuses and dates. Results appeared in 289 ms. The test found Manager 087, copied both fields, checked 99 remaining drafts, opened 198 overdue records, followed a candidate to Manager 099 and switched back to Manager 087 using the narrow picker. These local timings measure access to the first draft. They do not measure the time to review every application or guarantee that a mail client accepts a very large draft.

The build log includes npm's install-script notice for esbuild and Vite's warnings about ignored React client directives from the icon library. The build, byte comparison and offline checks completed successfully.
