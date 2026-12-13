# Discovered weekly follow-up

Turn a Discovered CSV into one copy-ready email for each hiring manager who has applications to check. The page works offline. You review and send the messages yourself.

## Try the sample

1. Extract the ZIP if needed. Double-click [Discovered-Follow-Up.html](Discovered-Follow-Up.html) and open it in a current desktop Chrome or Edge browser. No installation, sign-in or server is required.
2. Set **Reporting date** to **November 30, 2026**. Use the calendar picker if your computer shows dates in a different order. For a repeatable sample, use **Settings → Restore defaults → Apply changes** if you previously changed the settings. Reset removes your saved wording and waiting periods.
3. Choose [sample.csv](sample.csv). Look for **47 source records**, **2 emails ready**, **16 applications** and **18 excluded**. Dana Wu should have 12 applications and Mike Torres 4. The remaining 13 records are eight within the waiting period, four closed and one extra copy.
4. Select a manager and review the message. In your email app, start a message and check the recipient against the manager's name. Click **Copy subject** and paste it into the subject field. Then click **Copy body** and paste it into the message. Each copy replaces the clipboard. Repeat for the other manager. The sample is fictional, so use an unsent draft for practice.

If copying is blocked, the page selects the text. Press **Ctrl+C** (or **Command+C** on Mac), then paste it yourself. A copied label only confirms that the browser reported a successful copy. Nothing is sent automatically.

[See the sample inbox](evidence/review-inbox.png) · [See excluded records](evidence/review-excluded.png) · [See the narrow layout](evidence/review-narrow.png) · [See waiting periods](evidence/timing-settings.png)

## Each Monday

Include **all open applications** in Monday's export. A file limited to last week's new applicants may leave out everyone waiting longer than a week. The tool checks every record supplied and cannot recover omitted applications. Use today's reporting date for a current export or choose the date the snapshot represents. Open **Record breakdown** to check the latest valid status date against your expectations.

**You can copy the prepared emails immediately.** In **Managers**, search by name or use **Change manager** in a narrow window. **Remaining** shows drafts with at least one field left to copy. **Copied** shows drafts where both fields have been copied.

Each manager gets a draft based on their own qualifying applications.

- **1 to 25 applications** appear in the email, grouped by status.
- **26 or more applications** produce a short email with counts and actions. **Preview CSV** shows the first three rows. Choose **Download CSV** in the inbox or **View** and attach the downloaded file to that manager’s email yourself. **Copied** only tracks the subject and body.

The spreadsheet includes candidate name, job, status, days in status, configured wait, reason for review and next action. It omits email addresses, assessment scores and excluded records. Check the manager and reporting date in the filename before sending. If you change the date, file or waiting periods, download a fresh copy. Downloaded files stay on your device after you close the page.

In **Managers**, each name shows how many applications qualified and how many were excluded. Select a manager and expand the excluded count to see up to eight records and why they were held. **View in Candidates** opens the full filtered list. Excluded records stay out of the email and CSV.

## Check excluded records

On November 30 the sample has **18 excluded records**. Dana has two, Mike has six and ten have no hiring manager. The buttons above the inbox open two views of the same records.

- **Review 18 excluded** opens all 18, with records due for review first. Read **Issue** and **Next step** to see what to fix.
- **5 due without a manager** shows the five unassigned records due for review. Assign a manager in Discovered, then use **Replace file** with a fresh export.

The counts change with the file, waits and reporting date. Remove the **Due without a manager** filter to see all exclusions. Choose **All candidates** to return to the full list and its email checks. You can copy valid drafts while you work through exclusions.

| Issue | Next step |
| --- | --- |
| No hiring manager · Follow-up due | Assign a manager so they can check the application. |
| No hiring manager · Weekly review | Assign a manager to check progress. The configured wait still applies. |
| No hiring manager · Still waiting | Assign a manager before the next check is due. |
| Missing status date | Add the date the application entered its current status. |
| Conflicting records | Check which record is current and correct the source. |

Open **Filters → Issue** to see how many excluded records have each issue. The November 30 sample has 10 with no hiring manager, 5 with a missing status date and 4 with conflicting records. **All issues** counts 18 distinct records. Eli Kim's row 45 appears under both missing fields and counts once overall.

The counts reflect your search, job, manager, status and **Due without a manager** filters across all pages. Selecting one issue leaves the counts for the other options visible. If records disagree about the manager, both appear together for context. Each manager's count includes only rows naming that manager.

## Review candidates

In **Candidates**, select an action above the table to see the matching applications. Select it again to return to the full list within your search, job, manager and status filters.

- Check the call history for candidates who completed an assessment.
- Check the calendar for candidates invited to interview.
- Review applications that have spent more than seven days in the same status.

These counts cover applications included in this week's emails. An application can appear in more than one action. The export cannot confirm whether a call or booking happened.

Sort by time in status to see the longest waits first. In the November 30 sample, Ivan Santos has spent four days in Assessment Completed for Office Assistant. That puts him two days past the two-day wait.

Search by name, job, manager or row number (for example, `#45`). Open **Filters** to narrow the table by outcome, job, manager, status or issue. Expand **Details** to see the reason and next step. Choose a manager's name to open their draft. Clear the filters to return to all rows.

The header is row 1. Blank lines count toward row numbers. A quoted line break inside a field stays in the same record. The data quality summary counts blank lines and empty records separately. A warning can apply to a row already counted.

Correct the source in Discovered and use **Replace file** with a fresh export. Replacing the file clears the previous results and copy progress, even if the replacement fails. A bad header, unreadable file or broken quotation marks can prevent a safe import. Follow the correction shown on screen.

## How the list is decided

The page counts calendar days from **Status Date** to the reporting date. It assumes the application entered its current status on that date. The same day counts as zero. An active application qualifies when its age **exceeds its configured wait or exceeds seven days**. It appears only once.

A two-day wait first qualifies on day three. For example, Lena Smith completed her assessment on Friday, November 27. She appears on Monday, November 30. A Saturday completion would still be within the wait. These checks help you spot applications to review. You can contact candidates sooner.

| Recorded status | Default wait | What to check |
| --- | ---: | --- |
| Assessment Completed | 2 days | Check for prior contact before calling. |
| Interview Requested | 2 days | Look for a booking before following up. |
| New candidate | 2 days | Review the application. |
| Send Assessment | 7 days | Verify whether the invitation went out. |
| Interview Scheduled | 7 days | Verify the appointment and record the outcome if due. |
| Offer Sent | 7 days | Verify any response and whether follow-up is due. |
| Rejected | Closed | Exclude from email. Conflicting open and closed records require review. |

By default, the first three statuses appear under **Follow-up needed** and the last three active statuses under **Please verify**. Each group shows its wait and suggested action, with the oldest applications first. The export cannot prove whether someone called, booked an appointment or missed a deadline.

**Longer waits still get a weekly check.** If you set a ten-day wait, an application on day eight appears under **Please verify**. Check progress and respect any agreed dates. The usual action applies from day eleven.

Previously saved waits still apply. To adopt the new waits while keeping your email wording, set **New candidate**, **Assessment Completed** and **Interview Requested** to two days in **Settings**.

## Customize the email

1. Open **Settings → Email wording**. Edit the subject, greeting, introduction or sign-off. The same template applies to every manager.
2. Place the cursor where a detail belongs and click its variable. Keep all three variables in the subject. For example, `{Date} · {Manager} · {Applications}` becomes **November 30, 2026 · Dana Wu · 12 applications** for the sample.
3. Use **Preview manager** to check each draft with your proposed waiting periods. If no drafts qualify, **Fictional example** shows how the wording looks. The app supplies each manager's application details, actions and any attachment instructions.
4. Choose **Apply changes** to update the drafts and waiting periods together. **Cancel**, **Escape** or clicking outside Settings discards unapplied edits. Clicking outside the full email preview closes it.

Previously saved subject and greeting prefixes automatically become full templates. Use variables for personal details. Anything you type into the shared wording can be saved and repeated in every message. Add one-off notes after pasting into your email app. Changing the reporting date clears copy progress. Editing a message clears progress for the affected text.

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

[Decisions](decisions.md) · [Research behind the waits](follow-up-research.md) · [Customer questions](customer-questions.md) · [Original plan](plan.md) · [Expected sample rows](tests/fixtures/sample-expected.json) · [Test evidence](evidence/README.md) · [Implementation review](evidence/review.md) · [Future work and reuse](next-steps.md)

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
