# Verification · December 14, 2026

## Checking names before including them in emails

The [messy export](../../../tests/fixtures/messy.csv) contains two deliberate errors on row 6. We checked the original CSV, then changed one field at a time in a temporary copy.

| What we imported | What happened |
| --- | --- |
| [Original row](fixes.png) | The review list shows **Invalid candidate name** and **Unknown status** together. The application counts once. |
| [Only the status corrected](status-only.png) | With **New candidate** as the status, the name still needs correction. Mike’s email leaves out this application. |
| [Both fields corrected](corrected.png) | With **Dee** as the name, the application appears in Mike’s draft. |

The review list preserves `<b>Dee</b>` as plain text so the office manager can find the error. The original status also appears as text.

Four Playwright tests run against the offline HTML. The [workflow tests](../../../tests/e2e/workflow.spec.ts) check the candidate name, email, job title and hiring manager filters, then cover both correction steps above. They check the plain and formatted versions of the copied email. The [download test](../../../tests/e2e/large.spec.ts) imports 26 valid applications plus one with a tagged name. It checks that the summary counts only 26 and that the downloaded CSV contains exactly those 26 names.

![Row 6 held for an invalid candidate name after correcting the status](status-only.png)

## Test results

[Full test output and standalone file checksum](tests.txt)

- **112 unit tests** passed in each time zone, New York and Auckland. Type checking also passed.
- **30 offline browser tests** passed, including email previews, copying, issue counts and closing dialogs without saving.
- **4 spreadsheet and large-file tests** passed. With 10,000 rows, the first draft was available in 281 ms for two managers and 398 ms for 100 managers.

These are automated checks on one computer. They do not measure how long someone takes to review or send the emails.

### What the office manager sees

We opened the tool offline in Chromium and used **November 30, 2026** as the reporting date for all three fictional files. Each row below links to the actual results.

| Export | Source rows | In emails | Excluded for review | Waiting | Closed | Extra copies |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Supplied sample](sample.png) | 47 | 16 | 18 | 8 | 4 | 1 |
| [Clean export](clean.png) | 8 | 5 | 0 | 2 | 1 | 0 |
| [Messy export](messy.png) | 14 | 4 | 9 | 0 | 1 | 0 |

The [sample](../../../sample.csv) produced two drafts. Dana Wu had 12 applications and Mike Torres had four. The [expected rows](../../../tests/fixtures/sample-expected.json) identify which applications belong to each manager.

![Sample inbox showing two emails ready, 18 excluded records and five due without a manager](sample.png)

### Checking the email before saving

The screenshot shows a custom introduction previewed for Mike Torres. The tests switched managers, changed a waiting period and compared the preview with the applied draft. They also checked the fictional preview before import and verified that clicking outside Settings discards unsaved edits.

![Email wording and variable buttons next to Mike Torres’s four-application preview](editor.png)

### Checking excluded applications

- [Missing status dates](issues.png) shows five matches. One also lacks a manager. That row counts once in the 18 excluded records, even though it appears under both issues.
- [Narrow screen](mobile.png) shows the five applications due for review without a manager at a width of 390 pixels.
- [Problems in the messy export](fixes.png) shows the nine excluded records and suggested fixes. The tool still prepared emails for four applications. It reported one empty record and two blank lines separately.

[Evidence index](../../README.md) · [Earlier test runs and screenshots](../README.md)
