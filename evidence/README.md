# Verification

## Latest results · December 14, 2026

The [standalone tool](../Discovered-Follow-Up.html) passed all checks at commit `43e9e38`. The rebuilt HTML matched the file in the repository byte for byte. [Full test output and file checksum](latest-tests.txt)

- **107 unit tests** passed in each time zone, New York and Auckland. Type checking also passed.
- **27 offline browser tests** passed, including email previews, copying, issue counts and closing dialogs without saving.
- **3 large-file tests** passed. With 10,000 rows, the first draft was available in 343 ms for two managers and 329 ms for 100 managers.

These are automated checks on one computer. They do not measure how long someone takes to review or send the emails.

### What the office manager sees

We opened the tool offline in Chromium and used **November 30, 2026** as the reporting date for all three fictional files. Each row below links to the actual results.

| Export | Source rows | In emails | Excluded for review | Waiting | Closed | Extra copies |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Supplied sample](latest-sample.png) | 47 | 16 | 18 | 8 | 4 | 1 |
| [Clean export](latest-clean.png) | 8 | 5 | 0 | 2 | 1 | 0 |
| [Messy export](latest-messy.png) | 14 | 4 | 9 | 0 | 1 | 0 |

The [sample](../sample.csv) produced two drafts. Dana Wu had 12 applications and Mike Torres had four. The [expected rows](../tests/fixtures/sample-expected.json) identify which applications belong to each manager.

![Sample inbox showing two emails ready, 18 excluded records and five due without a manager](latest-sample.png)

### Checking the email before saving

The screenshot shows a custom introduction previewed for Mike Torres. The tests switched managers, changed a waiting period and compared the preview with the applied draft. They also checked the fictional preview before import and verified that clicking outside Settings discards unsaved edits.

![Email wording and variable buttons next to Mike Torres’s four-application preview](latest-editor.png)

### Checking excluded applications

- [Missing status dates](latest-issues.png) shows five matches. One also lacks a manager. That row counts once in the 18 excluded records, even though it appears under both issues.
- [Narrow screen](latest-mobile.png) shows the five applications due for review without a manager at a width of 390 pixels.
- [Problems in the messy export](latest-fixes.png) shows the nine excluded records and suggested fixes. The tool still prepared emails for four applications. It reported one empty record and two blank lines separately.

[View earlier test runs and screenshots](archive.md)
