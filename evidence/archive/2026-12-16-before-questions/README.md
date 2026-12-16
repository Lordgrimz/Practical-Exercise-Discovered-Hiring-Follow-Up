# Verification · December 16, 2026

Archived build [65d3d0e](https://github.com/Lordgrimz/Practical-Exercise-Discovered-Hiring-Follow-Up/tree/65d3d0e) · [Latest results](../../latest/README.md) · [Test output and SHA-256](tests.txt) · [Earlier runs](../README.md)

The November 30 sample still starts with **16 applications in two drafts and 18 records to review**. The CSV leaves out manager names and status dates and gives conflicting versions of two applications. We tested whether the office manager could fix the records she could verify and leave the rest out of drafts.

## What changed after feedback

The [previous inbox](../2026-12-14/sample.png) offered two ways into the excluded list. **Review 18 excluded** now opens [Needs review](review.png). The office manager can also select **Needs review** under **Draft status** in [Candidates](candidates.png). That route carries the search, job, manager and hiring stage into review.

![Review page with 5 due now, 9 to verify and 4 still waiting, showing the action for each assignment](review.png)

## Walkthrough with fictional answers

We used **Use sample CSV** on the [opening screen](start.png) with default waits. The example manager, dates and choices below are test inputs. The export alone cannot confirm them. The app sent no email.

| Step and evidence | Resolved rows | Still held | Applications in drafts |
| --- | ---: | ---: | ---: |
| [Original sample](sample.png) | 0 | 18 | 16 |
| [Assign all 10 Electrician records](assignment.png) to Morgan Bell | 9 | 9 | 21 |
| [Save five example status dates](issues.png) | 14 | 4 | 23 |
| [Compare the versions](conflicts.png) and [skip an uncertain choice](summary.png) | 14 | 4 | 23 |
| [Confirm both choices](resolved.png) | 18 | 0 | 24 |

- **Assignments.** Five records qualified for a draft and four were still within their wait. Eli Kim on row 45 still lacked an offer date. The [narrow layout](mobile.png) shows the five due rows at 390 pixels.
- **Dates.** We entered November 28, 22, 27, 29 and 23 respectively for source rows 3, 4, 20, 45 and 46. Rows 4 and 20 entered drafts. Row 3 reached exactly two days, so it stayed within the two-day wait.
- **Uncertainty.** After skipping, the [unresolved CSV](unresolved-records.csv) contained only rows 6, 24, 25 and 48. It gives the issue and next check for each row. A separate test verified that this download includes outstanding rows outside the current filters. We also [reopened a partially corrected working copy](pending-reopened.png) and verified that those same four rows still needed a decision.
- **Conflicts.** We chose row 6 for Rosa Lopez’s Plumber application and row 25 for Tara Reyes’s HVAC application. Only row 6 qualified. Rosa’s separate HVAC application stayed in Mike’s draft. Rows 48 and 24 became superseded.

![Resolution summary with 8 applications added to drafts, 8 still waiting and 2 superseded](resolved.png)

The [corrected CSV](sample-corrected.csv) retained 45 source records after omitting the two superseded versions. [Reopening it](reopened.png) produced 24 applications across three drafts, 16 waiting records, four closed records, one duplicate and no unresolved records. The [original sample](../../../sample.csv) is unchanged.

## Checks on unedited files

All three files used November 30, 2026. Every sample row matched the [expected outcome and priority](../../../tests/fixtures/sample-expected.json). Dana Wu’s draft included 12 applications and Mike Torres’s included four.

| File and screenshot | Nonempty records | In drafts | Held | Waiting | Closed | Extra copies |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Sample](sample.png) | 47 | 16 | 18 | 8 | 4 | 1 |
| [Clean](clean.png) | 8 | 5 | 0 | 2 | 1 | 0 |
| [Messy](messy.png) | 14 | 4 | 9 | 0 | 1 | 0 |

The [messy file](../../../tests/fixtures/messy.csv) also contains one empty record and two blank lines. [Other checks](fixes.png) shows malformed rows and fields that need verification. [Row 6](tagged.png) has both a tagged name and an unknown status. In separate test copies, [correcting only the status](status-only.png) left that application excluded. [Correcting both fields](corrected.png) put Dee in Mike’s draft only.

The [email editor](editor.png) shows a custom introduction for Mike. The [workflow tests](../../../tests/e2e/workflow.spec.ts) check the preview against applied wording and exercise plain and formatted clipboard output.

## Automated checks

| Check | Observed |
| --- | --- |
| TypeScript and build | Passed. The packaged HTML matched the build byte for byte. |
| Unit tests | 124 passed in New York and the same 124 passed in Auckland. |
| Offline Chromium | 42 passed, including [priorities and navigation](../../../tests/e2e/candidates.spec.ts) and [corrections, undo and downloads](../../../tests/e2e/corrections.spec.ts). |
| [Large files and spreadsheets](../../../tests/e2e/large.spec.ts) | 4 passed. For 10,000 rows, usable results appeared in 254 ms with two managers and 274 ms with 100 managers. |

The automated review with answers supplied took 1,001 ms. This measures browser interactions on one computer. **We have not timed an office manager finding or confirming the answers.** The [usability targets](../../../decisions.md#timing-and-repeatability) still need a human walkthrough.

In a separate [timed AI walkthrough](office-manager-timing.md), the tester saved a list of 18 unresolved records in 9.54 seconds and spent another 2 minutes 12 seconds applying fictional answers, checking drafts and saving the corrected file. The timing includes browser resets.

### Reproduce the checks

From the repository root with Node.js 24 and npm, run the commands below in order. The browser tests open a local copy of the packaged file with external requests blocked.

```sh
npm ci
npx playwright install chromium
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:large
```

The [log](tests.txt) identifies the working tree by its base commit and the exact HTML and CSV checksums. The captures use the same standalone build with fictional data.
