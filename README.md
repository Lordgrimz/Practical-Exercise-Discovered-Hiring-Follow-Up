# Discovered weekly follow-up

Turn a Discovered CSV into one copy-ready email for each hiring manager who has applications to check. The page works offline. You review and send the messages yourself.

## Try the sample

1. Extract the ZIP if needed. Double-click [Discovered-Follow-Up.html](Discovered-Follow-Up.html) and open it in a current desktop Chrome or Edge browser. No installation, sign-in or server is required.
2. Set **Reporting date** to **November 30, 2026**. Use the calendar picker if your computer shows dates in a different order. For a repeatable sample, use **Settings → Restore defaults → Apply changes** if you previously changed the settings. Reset removes your saved wording and waiting periods.
3. Choose [sample.csv](sample.csv). Look for **47 source records**, **2 emails ready**, **15 applications** and **18 excluded**. Dana Wu should have 11 applications and Mike Torres 4. The remaining 14 records are nine within the waiting period, four closed and one extra copy.
4. Select a manager and review the message. In your email app, start a message and check the recipient against the manager's name. Click **Copy subject** and paste it into the subject field. Then click **Copy body** and paste it into the message. Each copy replaces the clipboard. Repeat for the other manager. The sample is fictional, so use an unsent draft for practice.

If copying is blocked, the page selects the text. Press **Ctrl+C** (or **Command+C** on Mac), then paste it yourself. A copied label only confirms that the browser reported a successful copy. Nothing is sent automatically.

[See the sample inbox](evidence/sample.png) · [See the narrow layout](evidence/narrow.png)

## Each Monday

Export the applications you want checked, including older open applications if available. The tool checks every record in the file. It cannot find applications left out of the export. Use today's reporting date for a current export or choose the date the snapshot represents. Open **Record breakdown** to check the latest valid status date against your expectations.

**You can copy the prepared emails immediately.** In **Managers**, search by name or use **Change manager** in a narrow window. **Remaining** shows drafts with at least one field left to copy. **Copied** shows drafts where both fields have been copied.

Each manager gets a draft based on their own qualifying applications.

- **1 to 25 applications** appear in the email, grouped by status.
- **26 or more applications** produce a short email with counts and actions. **Preview CSV** shows the first three rows. Choose **Download CSV** in the inbox or **View** and attach the downloaded file to that manager’s email yourself. **Copied** only tracks the subject and body.

The spreadsheet includes candidate name, job, status, days in status and next action. It omits email addresses, assessment scores and excluded records. Check the manager and reporting date in the filename before sending. If you change the date, file or waiting periods, download a fresh copy. Downloaded files stay on your device after you close the page.

In **Managers**, each name shows how many applications qualified and how many were excluded. Select a manager and expand the excluded count to see up to eight records and why they were held. **View in Candidates** opens the full filtered list. Excluded records stay out of the email and CSV.

In the sample, Dana has two exclusions and Mike has six. The other ten have no manager. Choose **18 excluded** above the inbox to see them all, or **5 overdue without a manager** for the most urgent ones. If two records disagree about the manager, both appear together in Candidates for context. Each manager's count includes only rows naming that manager.

- **High** means the wait has passed but information such as the hiring manager is missing.
- **Medium** means the tool cannot decide safely. Check conflicting rows, dates, statuses and malformed records.
- **Low** means a record needs a correction but is still within its waiting period.

## Review candidates

In **Candidates**, select an action above the table to see the matching applications. Select it again to return to the full list within your search, job, manager and status filters.

- Check the call history for candidates who completed an assessment.
- Check the calendar for candidates invited to interview.
- Review applications that have spent more than seven days in the same status.

These counts cover applications included in this week's emails. An application can appear in more than one action. The export cannot confirm whether a call or booking happened.

Sort by time in status to see the longest waits first. The table also shows how far each qualifying application is past its configured wait. For example, Ivan Santos has spent four days in Assessment Completed in the November 30 sample. That puts him one day past the three-day wait.

Search by name, job, manager or row number (for example, `#45`). Open **Filters** to narrow the table by outcome, job, manager, status or priority. Expand **Details** to see the reason and next step. Choose a manager's name to open their draft. Clear the filters to return to all rows.

The header is row 1. Blank lines count toward row numbers. A quoted line break inside a field stays in the same record. The data quality summary counts blank lines and empty records separately. A warning can apply to a row already counted.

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

The first three statuses appear under **Follow-up needed**. The last three active statuses appear under **Please verify**. Each section groups applications by status, with the longest wait first within each group. The suggested action appears once above the names, jobs and days in that status. The CSV cannot prove whether someone called, booked an appointment or missed a deadline.

Use **Settings** to change the six waits and shared subject prefix, greeting, introduction and sign-off. Choose **Apply changes** to update the report. The app fills in names, counts, dates and application details. Make any one-off edits in your email app. Changing the date clears copy progress. Changes to a message clear progress for the affected text.

## File requirements and privacy

Use a comma-separated UTF-8 CSV with these headings on the first row in any order. The included sample shows the format.

```text
Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date
```

- Prefer dates like `2026-11-25`. The tool also accepts `11/25/2026` (month first) and `25 Nov 2026`. Evidence of a day-first convention puts ambiguous dates on hold. Future dates and invalid dates cannot establish an age.
- Comparisons ignore letter case and trim outer spaces. Internal spaces in email addresses are preserved. Email and job together identify an application. Matching copies across the six fields count once. Disagreements are held together. Different jobs stay separate. A missing email or job prevents reliable matching. Assessment scores and extra columns do not affect the decision.
- Candidate addresses never serve as recipients. The export lacks manager addresses. Managers with the same normalized name share a list, so check the recipient and contents before sending.
- The app loads no remote resources. CSV contents, drafts, reporting date and copy progress stay in memory. Closing or refreshing clears the run. The original CSV, clipboard and messages you paste are outside the app's control.
- The browser can save **only the shared wording and six waits** for this file. Keep personal information out of the wording. Moving the HTML file, private browsing or browser restrictions can affect persistence. If saving fails, settings work in the current tab. **Restore defaults** stages both groups. **Cancel** discards the changes. **Apply changes** confirms the reset and tries to remove the saved preferences.

## Why this format

A single HTML file works without a company login or a mail integration. Use **View** to read the full draft. **Copy body** provides headings, lists and bold candidate names for email editors that accept formatted text. Plain-text editors receive the same information in grouped lists. Check the recipient and pasted message in your email app before sending.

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

The build copies the single-file output to the root and verifies identical bytes. Rebuild before running browser tests after a source change. The browser tests open an isolated copy with networking disabled. The native paste test uses separate plain-text and rich-text fields. Large-file tests check the 25 to 26 transition and the downloaded spreadsheets with 10,000 fictional rows across two managers and 100 managers.
