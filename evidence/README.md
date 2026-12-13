# Verification

[Command output](test-output.txt) covers installation, type checking, unit tests in New York and Auckland time zones, the build, offline browser workflows and the large CSV check. Runs used Windows 11 on an AMD Ryzen 7 5800H with about 16 GB of memory and Chromium 160.0.8195.19.

The final clean install passed type checking, 79 unit tests in each time zone, 17 browser workflows and the separate large-file test. The [review record](review.md) describes the fixes that were retested.

## Sample check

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

## Screenshots

- [Opening the local file](start.png)
- [Clean export](clean.png) with five applications in emails, two within their waiting periods and one closed
- [Supplied sample](sample.png) and [narrow window](narrow.png)
- [Messy export](messy.png) with bad dates, unrecognized statuses, shifted columns and a missing manager. Four records entered emails, nine were held and one was closed. Empty records and blank lines are counted separately.

## What the checks establish

Playwright opened a copy of the standalone HTML in an otherwise empty folder. The browser was offline. The tests checked for unexpected requests, page errors, external resources and changes to the URL. Real local file storage restored settings after a reload. Tests also simulated blocked reads, failed writes, corrupt settings and a denied clipboard. The native clipboard check granted permission in Chromium and pasted both managers' subjects and bodies into a second plain-text field. Full-text comparisons checked every paste.

A clean-install run took 292 ms from opening the HTML to sample results and 617 ms from file selection through four verified pastes. These are separate automated timings. The under-ten-minute setup and under-two-minute weekly workflow targets still need a timed human walkthrough, including reading the instructions and checking the messages. An external desktop editor was not tested.

The generated 10,000-row file reached usable results in 490 ms in that run, inside the five-second target. Each of two drafts contained all 4,900 expected applications. The other 200 records were held. Tests compared the complete copied text and navigated to the last row of both tables. Timing varies by device.

The build log includes npm's install-script notice for esbuild and Vite's warnings about ignored React client directives from the icon library. The build, byte comparison and offline checks completed successfully.
