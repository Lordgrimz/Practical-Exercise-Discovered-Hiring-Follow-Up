# Discovered weekly follow-up

Turn a Discovered CSV into one copy-ready email for each hiring manager who has applications to check. The page works offline. You review and send the messages yourself.

## Try the sample

1. Extract the ZIP if needed. Double-click [Discovered-Follow-Up.html](Discovered-Follow-Up.html) and open it in a current desktop Chrome or Edge browser. No installation, sign-in or server is required.
2. Set **Reporting date** to **November 30, 2026**. Use the calendar picker if your computer shows dates in a different order. For a repeatable sample, use **Template & timing → Reset to defaults** if you previously changed the settings. Reset removes your saved wording and waiting periods.
3. Choose [sample.csv](sample.csv). Look for **47 source records**, **15 in emails** and **18 held for review**. Dana Wu should have 11 applications and Mike Torres 4. The remaining 14 records are nine within the waiting period, four closed and one extra copy.
4. Select a manager and review the message. In your email app, start a message and check the recipient against the manager's name. Click **Copy subject** and paste it into the subject field. Then click **Copy body** and paste it into the message. Each copy replaces the clipboard. Repeat for the other manager. The sample is fictional, so use an unsent draft for practice.

If copying is blocked, the page selects the text. Press **Ctrl+C** (or **Command+C** on Mac), then paste it yourself. A copied label only confirms that the browser reported a successful copy. Nothing is sent automatically.

[See the sample inbox](evidence/sample.png) · [See the narrow layout](evidence/narrow.png)

## Each Monday

Export the applications you want checked, including older open applications if available. The tool checks every record in the file. It cannot find applications left out of the export. Use today's reporting date for a current export or choose the date the snapshot represents. Check the latest valid status date against your expectations.

**You can copy the prepared emails immediately.** Open **Records excluded from emails** below the inbox when you want to investigate. You can also open one manager's held records from their draft and switch back to all records. If two records disagree about the manager, both appear together for context. The manager's held count includes only rows naming that manager. A manager with no qualifying applications has no message to copy.

- **High** means the wait has passed but information such as the hiring manager is missing.
- **Medium** means the tool cannot decide safely. Check conflicting rows, dates, statuses and malformed records.
- **Low** means a record needs a correction but is still within its waiting period.

Use **All rows by outcome** to find a specific spreadsheet row. The header is row 1. Blank lines count toward row numbers. A quoted line break inside a field stays in the same record. The data quality summary counts blank lines and empty records separately. A warning can apply to a row already counted.

Correct the source in Discovered and use **Replace file** with a fresh export. Replacing the file clears the previous results and copy progress, even if the replacement fails. A bad header, unreadable file or broken quotation marks can prevent a safe import. Follow the correction shown on screen.

## How the list is decided

Status Date is assumed to be the day the application entered its recorded status. The page counts calendar days to the reporting date. An application qualifies only when the count **exceeds** the waiting period. A three-day wait first qualifies on day four. The email shows total days in status.

| Recorded status | Default wait | What to check |
| --- | ---: | --- |
| Assessment Completed | 3 days | Check for prior contact before calling. |
| Interview Requested | 3 days | Look for a booking before following up. |
| New candidate | 7 days | Review the application. |
| Send Assessment | 7 days | Verify whether the invitation went out. |
| Interview Scheduled | 7 days | Verify the appointment and record the outcome if due. |
| Offer Sent | 7 days | Verify any response and whether follow-up is due. |
| Rejected | Closed | Exclude from email. Conflicting open and closed records require review. |

The first three statuses appear under **Follow-up needed**. The last three active statuses appear under **Please verify**. Each section starts with the longest wait. The CSV cannot prove whether someone called, booked an appointment or missed a deadline.

Use **Template & timing** to change the six waits and shared subject prefix, greeting, introduction and sign-off. Choose **Apply settings** to update the report. The app fills in names, counts, dates and application details. Make any one-off edits in your email app. Changing the date clears copy progress. Changes to a message clear progress for the affected text.

## File requirements and privacy

Use a comma-separated UTF-8 CSV with these headings on the first row in any order. The included sample shows the format.

```text
Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date
```

- Prefer dates like `2026-11-25`. The tool also accepts `11/25/2026` (month first) and `25 Nov 2026`. Evidence of a day-first convention puts ambiguous dates on hold. Future dates and invalid dates cannot establish an age.
- Comparisons ignore letter case and trim outer spaces. Internal spaces in email addresses are preserved. Email and job together identify an application. Matching copies across the six fields count once. Disagreements are held together. Different jobs stay separate. A missing email or job prevents reliable matching. Assessment scores and extra columns do not affect the decision.
- Candidate addresses never serve as recipients. The export lacks manager addresses. Managers with the same normalized name share a list, so check the recipient and contents before sending.
- The app loads no remote resources. CSV contents, drafts, reporting date and copy progress stay in memory. Closing or refreshing clears the run. The original CSV, clipboard and messages you paste are outside the app's control.
- The browser can save **only the shared wording and six waits** for this file. Keep personal information out of the wording. Moving the HTML file, private browsing or browser restrictions can affect persistence. If saving fails, settings work in the current tab. **Reset to defaults** restores both groups and tries to remove the saved preferences.

## Why this format

A single HTML file works without a company login or a mail integration. Plain text works across email apps and lets the office manager verify the recipient before sending. The trade-off is a manual copy and paste for each subject and body.

## Project and verification

[Definition of done and decisions](decisions.md) · [Customer questions](customer-questions.md) · [Plan and expected rows](plan.md) · [Test evidence](evidence/README.md) · [Implementation review](evidence/review.md) · [Next steps and reuse](next-steps.md)

For developers, use Node.js 24 LTS and npm in this directory. Installation needs internet access. The finished HTML runs independently.

```sh
npm ci
npx playwright install chromium
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:large
```

The build copies the single-file output to the root and verifies identical bytes. Rebuild before running browser tests after a source change. The browser tests open an isolated copy with networking disabled. The native paste test uses Chromium's clipboard permissions and a separate plain-text field. The large test generates 10,000 fictional rows in memory.
