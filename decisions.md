# Discovered weekly candidate follow-up

**December 13, 2026 · Pre-build decisions.** We chose Option A, a standalone HTML file that prepares one copy-ready email per hiring manager.

**December 14, 2026 · Timing revision.** The [research and Monday examples](follow-up-research.md) explain why we changed the original three-day and seven-day assumptions. Gap 1 and the sample expectations below reflect this revision. The [original plan](plan.md) preserves the pre-build baseline.

**December 16, 2026 · Review revision.** Feedback highlighted 18 excluded records and no instructions for resolving them. We kept the eligibility rules, added a dedicated review page and documented the steps for correcting data without access to Discovered. The [verified walkthrough](evidence/latest/README.md) follows the sample from import through correction, export and reopening.

**December 16, 2026 · Manager questions.** We changed the earlier decision to keep all questions out of drafts. The office manager still has to establish ownership, but can now ask the named manager about a missing date or conflicting versions without writing a separate message. This changes the email contents and review workflow. The waiting periods and definition of a stuck application remain the same. See the [previous version](evidence/archive/2026-12-16-before-questions/README.md).

The [exercise instructions](instructions.txt) and [sample export](sample.csv) are unchanged copies of the [original brief](https://docs.google.com/document/d/1gD-sDbaTihce_jH2g2Te5iVoVLyqhkF3r50EL3lOPVw/edit) and [sample spreadsheet](https://docs.google.com/spreadsheets/d/1Dcgg6pNNukLatrwkD9ekg5Cna5KqsZMnXOROBf4lqFY/edit).

See the [glossary](GLOSSARY.md) for the distinction between an application, a follow-up, and a record that needs review.

## Decision checklist

Round 1 settled the core rules. Round 2 settled the edge cases. Round 3 settled the office manager's workflow. Round 4 defined completion, verification, and the questions we would ask the customer.

- [x] **Gap 1 · Definition of stuck** — Start with two-day and seven-day waits. Always review active applications after a week.
- [x] **Gap 2 · Date calculations** — Count calendar days in status through a visible reporting date.
- [x] **Gap 3 · Data cleaning** — Hold rows with blank candidate emails for review and process the remaining rows.
- [x] **Gap 4 · Deduplication** — Normalize before matching by candidate email and job. Keep separate jobs and hold conflicts.
- [x] **Gap 5 · Exception handling** — Name each issue and show the next step. List records due for review first. Report missing fields on closed applications separately.
- [x] **Gap 6 · Email generation** — Use one configurable shared template and read-only manager previews. Group by action, oldest first within each section. Track successful copies for the current session.
- [x] **Gap 7 · Definition of done** — Verify counts, email contents, edge cases, browser workflow, and the 10,000-row performance target.

## Working assumptions and their effect on the emails

The [questions I would ask the customer](customer-questions.md) check how the office manager interprets the existing export. The first version can proceed with the assumptions below. A customer answer could change a rule, the wording of a recommendation, or the instructions for running the report.

The tool uses the supplied CSV alone. It prepares emails **to hiring managers**. The manager decides what to do next. The tool does not contact candidates, check calendars, look up calls, or calculate individual offer deadlines.

| Question | Working assumption for this version | What a different answer would change |
| --- | --- | --- |
| 1 · Export coverage | Evaluate every supplied row without another date filter. Status dates span November 10–30, but coverage is unknown. Label results “Based on this CSV.” | If the file covers only new applicants, explain that older applications may be absent. The tool cannot recover omitted rows. |
| 2 · Status Date | Treat it as the day the application entered its current status. | If routine edits reset the date, label the number as days since the recorded update and explain that time in status cannot be established. |
| 3 · Waiting periods | By default, flag completed assessments, interview requests and new applications on day 3. Check the remaining active statuses on day 8. | Change each status separately. A longer wait still allows a weekly check on day 8. |
| 4 · Status meaning | Verify whether an assessment invitation went out before recommending another send. | If Send Assessment reliably means a pending task, recommend sending it. If dispatch is automatic, recommend checking for completion. |
| 5 · Expected waits | After the configured waiting period (seven days by default), put scheduled interviews and offers under Please verify. Never infer that an interview was missed or an offer expired. | A different Monday reporting rule could change when these entries appear or what the manager is asked to check. |
| 6 · Conflicting rows | Hold conflicting records together for review and keep different jobs separate. | A reliable rule for identifying the current row could resolve some conflicts and change which applications enter a draft. |
| 7 · Missing managers | Show active unassigned applications in Needs review. Never infer a manager from the job title. | An established routing procedure could change the instruction shown to the office manager. |

## What we chose and why

Every Monday, the office manager at a 60-person home services company spends about two hours finding stalled applications and emailing hiring managers. We want her to spend that time reviewing exceptions and sending prepared messages instead of sorting rows and writing each list by hand.

**Option A produces one copy-ready email per hiring manager with qualifying applications or questions.** The office manager opens a prebuilt HTML file in her browser, imports the CSV, checks any warnings, then reviews each manager's subject and body. She copies them into her usual email client, selects the recipient, and sends. Each follow-up names the candidate and job, explains the flag, gives the elapsed days and suggests a next action. Questions identify what needs confirmation without claiming a follow-up is due.

The app processes the file locally without a server, account, installation, or external requests. Keep the text selectable in case the [browser blocks the Copy button](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText). The app cannot verify delivery. A copied message must never be marked as sent.

The sample has 47 rows before cleanup or classification. Dana Wu has 20, Mike Torres has 17, and 10 have no manager. The only email column belongs to **candidates**. Never use it to address a manager's email. For the two named managers in this example, manual addressing is a reasonable trade-off for compatibility with an unknown email setup.

| Alternative considered | Why we deferred it | When to reconsider |
| --- | --- | --- |
| B. Open a prefilled email with [mailto](https://www.rfc-editor.org/rfc/rfc6068.html#section-2) | It depends on the default email app and works best for short messages. | The customer confirms their mail setup and typical message length. |
| C. Download an email file (.eml) | [Opening the file](https://support.microsoft.com/en-us/outlook/mail/open-eml-msg-and-oft-files-in-new-outlook-and-outlook-on-the-web) does not guarantee an editable draft. | The customer's mail client reliably opens the file for editing. |
| D. Attach a PDF report | The sender must match each file to the right recipient and the reader must open it. | Managers routinely get long lists or need printable reports. |

The main weakness of A is that a sender can paste the wrong list or skip a manager. Keep the manager's name and candidate count visible beside the copy controls and use a named greeting. Leave unnecessary contact details and scores out of the message. Clipboard history may retain copied text. Revisit the workflow if the customer has many managers or restricts clipboard use.

## Round 3 · Office manager workflow

**Design B · Manager Inbox.** The office manager starts with the built-in sample or a local CSV. **Managers** shows drafts and the review shortcut. **Candidates** explains source rows. **Needs review** groups excluded records by priority and issue. At full width the manager list sits beside the selected draft. On narrow screens a manager picker opens the selected draft. Both layouts preserve the selection and copy progress.

### Saved preferences

Save only the shared email template wording before any applicant or manager details are inserted and the six active-status waiting periods in browser `localStorage`. Restore these preferences when the office manager reopens the tool in the same browser where storage is available. Prompt the user to keep personal information out of reusable wording. **Reset to defaults** restores the built-in template and thresholds and clears only this app's saved preferences.

Keep imported CSV data, applicant and manager details, the reporting date, review results, generated emails, and copy progress in memory only. Reloading or closing the page clears the run. The original CSV, clipboard, and email client remain under the office manager's control.

Browser storage for a local HTML file can be unavailable or vary by file location. If reading or writing fails, keep the tool usable in memory and tell the office manager that changes may not persist. Fall back to built-in defaults for invalid saved preferences.

## Gap 1 · Definition of stuck

An active application needs attention when **days in status exceed the configured wait or exceed seven calendar days**. The customer explicitly asked to see anything sitting in one status for more than a week. The earlier two-day checks are working assumptions. A Friday assessment reaches Monday's list at three days instead of ten.

The office manager can set a whole, nonnegative wait for each of the six active statuses. If the status wait has passed, use the action below. If only the weekly rule applies, use **Please verify** and check progress without prompting early outreach. For example, an application aged eight days with a ten-day wait gets a weekly check. On day eleven the regular action applies. Include the application only once, even when both rules apply. An undisputed Rejected application stays closed.

Keep the two action groups. Age alone cannot establish a missed call, booking or deadline. Fourteen of the sixteen applications in the sample emails are older than seven days, so a critical label at that age would do little to prioritize work.

Applying or resetting thresholds recalculates classifications, issue labels, counts and drafts without requiring another import. Clear copy progress for changed messages. Missing data or conflicts can still prevent an application from entering an email.

| Recorded status | Default wait (days) | First day flagged by default | Type | Suggested action |
| --- | ---: | ---: | --- | --- |
| Assessment Completed | 2 | 3 | Follow-up | Check whether anyone has made contact. If needed, call to discuss next steps. |
| Interview Requested | 2 | 3 | Follow-up | Check for a booking. If none exists, resend the invitation or call. |
| New candidate | 2 | 3 | Follow-up | Review the application and record the next step. |
| Send Assessment | 7 | 8 | Verification | Check whether the invitation went out. Send it only if still pending. |
| Interview Scheduled | 7 | 8 | Verification | Check the interview date. If it has passed, record the outcome. |
| Offer Sent | 7 | 8 | Verification | Check whether a response has come in and whether follow-up is due. |
| Rejected | — | Never | Closed | Exclude from follow-up. |

The status and date show recorded progress only. A missing later status cannot establish that nobody called. Use verification wording where the next step depends on information outside the CSV.

## Gap 2 · Date calculations

Default the reporting date to the office manager's local date and allow changes for historical exports. **Use sample CSV** sets the date to November 30, 2026. Show the latest valid status date separately as a reference. Include the selected reporting date in each email.

Count calendar days from the status date to the reporting date, ignoring time of day. Same day counts as zero. On November 30, Lena Smith's November 27 assessment is three days old and Ivan Santos's November 26 Office Assistant assessment is four days old. Both qualify. Raising Assessment Completed to seven days removes both entries without changing their recorded ages.

## Gap 3 · Data cleaning

Record data quality issues for every row. The holds below apply to open or unresolved applications. An unambiguously rejected application stays closed even if fields are missing.

- Match headers by name regardless of order, spacing, or capitalization. Strip a leading byte order mark. Report extra columns and ignore them. Assessment Score is optional and has no bearing on eligibility or email content.
- Require Candidate Name, Email, Job Title, Hiring Manager, Status, and Status Date headers to prepare manager lists. Explain missing or ambiguous required headers. An empty or header-only file produces a clear message and no drafts.
- Preserve the source values and row numbers. Trim surrounding whitespace, normalize repeated spaces in names and titles, and match known statuses case-insensitively. Never invent missing facts.
- Parse `YYYY-MM-DD`, `M/D/YYYY`, and `D Mon YYYY` explicitly. The sample's `11/25/2026` supports month-first slash dates. Report the formats found. Hold impossible, missing, or future dates without assigning an age.
- Hold records with missing candidate names, jobs, managers, or unknown or blank statuses. Let unaffected records proceed.

**Missing candidate email · Option A.** All 47 sample rows have an email. For future exports, hold an active row with a blank email for review and leave it out of manager drafts. Explain that duplicate checking needs the candidate email because the export has no application ID and two people can share a name and job. Never fall back to matching by name. If the entire Email column is missing, explain which column to include when exporting again.

This is our matching rule for the supplied CSV format. The tool reads the existing export. Collecting addresses, editing the source CSV, and changing what Discovered requires from applicants are outside scope. The candidate email stays out of the manager's message.

## Gap 4 · Deduplication

Normalize before comparing records. Use trimmed, lowercased candidate email plus normalized job title to find possible matches. Preserve different jobs. When application details match after normalization, count the application once and cite every source row. For example, “Hana Lee” and “HANA LEE” with dates “2026-11-12” and “12 Nov 2026” count once if all other details match. Preserve the original spelling for display.

If matching records disagree on substantive details, show them together for review and withhold the disputed application. This includes conflicting open and rejected statuses. The conflict must be resolved before the application can safely be treated as closed.

### Why a later date can be misleading

Source row numbers include the header as row 1. The following records come from the [sample export](sample.csv).

| Candidate and job | Earlier record | Later record | Consequence on November 30 |
| --- | --- | --- | --- |
| Rosa Lopez, Plumber | Row 6 · Interview Scheduled, Nov 17 | Row 48 · New candidate, Nov 28 | The first suggests checking an interview after 13 days. The second is only 2 days old. Choosing the latest silently removes the check. |
| Tara Reyes, HVAC Technician | Row 25 · Offer Sent, Nov 24 | Row 24 · New candidate, Nov 30 | An offer appears before a new application. Neither the date nor row order explains why. |

Rosa's HVAC Technician application on row 7 remains eligible for Mike's list independently. Hana Lee's rows 5 and 47 are identical, so only one counts. Lena Lee's three jobs remain separate.

## Gap 5 · Exception handling

**Closed applications.** An undisputed Rejected row with a missing manager or date counts as closed. List missing fields in the data quality summary only. The office manager has no hiring action to take on that row.

**Option B · Issue with timing context.** Tell the office manager what is wrong and what to do next. Use the same short issue labels in the manager preview and Candidates. Keep valid drafts available while the office manager resolves exclusions.

**December 14 update · Unexpected formatting in the export.** Hold an active application when the candidate name, hiring manager, job title or email contains an HTML tag. Name the affected field in **Issue**. A tagged manager name cannot identify a recipient. Keep the original text available for review and keep the record out of email drafts and manager spreadsheets. Removing tags automatically could change a name or merge unrelated records.

For example, row 6 of the [messy export](tests/fixtures/messy.csv) has both **Invalid candidate name** and **Unknown status**. Fixing the status alone still leaves the name `<b>Dee</b>`. Leave it excluded and verify both fields with the person who supplied the file. Normal punctuation such as the apostrophe in O’Neil or the ampersand in A&B is fine.

The other filters are **Invalid hiring manager**, **Invalid job title** and **Invalid email**. If the manager’s name is valid, the application still counts toward that manager’s excluded total. An invalid manager remains visible for review and cannot receive a draft. The check looks for literal markup. It leaves encoded text such as `&lt;b&gt;` unchanged and does not verify whether an email address can receive mail.

| Issue shown | Next step | November 30 sample |
| --- | --- | ---: |
| No hiring manager · Follow-up due | Assign a manager | 5 |
| Missing status date | Add the date | 4 |
| No hiring manager · Missing status date | Add both details | 1 |
| Conflicting records | Resolve the conflict | 4 |
| No hiring manager · Still waiting | Assign a manager before review is due | 4 |

Show records due for review first, then records with uncertain timing, then those still waiting. Keep conflicting rows together. A missing or invalid date, unknown status or unresolved conflict prevents a reliable timing label. Use **Weekly review** for a check triggered only by the one-week rule.

On the sample, **Review 10 unassigned** opens the assignments with the five urgent cases first. **Manager questions** groups six questions by recipient. **Enter replies** opens the selected manager's questions. **All open rows** keeps all 18 records available, including cases the app cannot safely share. The office manager can still use the original group editors here. Counts change after a confirmed correction or undo.

**Candidates** keeps Search and Follow-up type visible. The dropdown covers call history, interview bookings and waits over seven days in draft emails. The counts overlap. More filters holds hiring manager, job title, hiring stage and draft status. Selecting **Needs review** as a draft status opens **Group fixes** with the current search, manager, job and stage. The original Candidates view stays available when returning. Choosing a record's next step opens review for that record.

Show every issue for a row but count that row once. Eli Kim's Electrician application on row 45 lacks both a manager and a date. Ten unassigned rows plus five undated rows therefore represent 14 distinct rows. Four additional conflicting rows bring the review total to 18.

The priority filters use the same classifications as the review order. **Due now** covers the five high-priority rows, **Verify details** the nine medium-priority rows and **Still waiting** the four low-priority rows. The filters narrow the records available for group fixes. They do not change draft eligibility.

Measure progress against the original file using the current reporting date and waits. Count a row as resolved only when it leaves review. Track additions to follow-up separately because a corrected row can be waiting, closed or superseded. Drafting or copying a question leaves the record open. **Review summary** and **Download unresolved CSV** cover the entire run, including rows outside the active filters. The unresolved export lists each outstanding row once with its issues and checks. It is a private checklist. The corrected export is the working copy to reopen.

### Group fixes

Link each manager's held count to the relevant rows. Keep unassigned records in the global review table. Let the office manager make confirmed changes to this run without needing access to Discovered.

- Group missing assignments by job and apply an existing or new manager name only to selected records. Never infer an owner or prepare an unassigned email.
- Accept missing, invalid and future date corrections together. The status date must be a real calendar day on or before the reporting date. Leave unknown dates unresolved.
- If a correction removes the last clear example of day-first dates, keep previously ambiguous slash dates excluded. The working CSV marks those values with “Unverified date” so opening the copy cannot silently turn them into month-first dates.
- Compare every distinct version of the same application. Choose one confirmed record or skip the decision. Keep unchosen versions visible as superseded and out of drafts. A chosen record still has to pass all other checks.
- Keep unknown statuses, malformed records and other unsupported issues visible for review. Preserve their original values.

Recalculate eligibility after each correction or undo. On November 30, a November 28 interview request is exactly two days old and still waiting. A November 27 request qualifies for follow-up. When an email changes after copying, prompt the user to copy it again. Preserve copy progress for unaffected drafts.

Keep edits in memory with the run. **Download corrected CSV** saves a separate working file with extra columns and unresolved rows. Omit superseded versions so the same conflict stays resolved when the file is reopened. Keep the original file intact for reference. The working file contains private data across all managers and is separate from the individual email attachments.

## Gap 6 · Email generation

Prepare one draft for each manager with follow-ups or questions. The subject names the manager, gives the reporting date and counts applications and questions separately. Omit empty sections.

1. **Please confirm** asks for the day an active status began when the date alone is missing. A conflict becomes one neutral question only when all versions agree on identity, job and manager, and each has a recognized active stage and reliable date. List both versions or all alternatives without selecting one. A restart or a separate application is possible. Disputed ownership, uncertain identity, rejected versions, invalid dates and malformed records stay private.
2. **Follow-up needed** and **Please verify** contain only qualifying applications. Group by status and action, oldest first within each group. Show the wait, elapsed days, reason and next step. Explain a weekly check separately when the configured wait has yet to pass.
3. For more than 25 qualifying applications, summarize the groups and include their details in a manager-specific CSV. Questions stay in the message. Neither questions nor their source rows count toward the attachment threshold.

A manager with questions alone gets a copyable draft. If a manager has neither questions nor qualifying applications, show an in-app confirmation and generate no email. The office manager chooses the recipient and records verified replies manually. No assignment is saved for future imports.

### Customizing and copying emails

Start with a working default template. In **Settings → Email wording**, let the office manager edit one shared subject, greeting, introduction and sign-off. Provide buttons to insert `{Manager}`, `{Applications}` and `{Date}` at the cursor. Keep all three in the subject so a manager can identify the list and reporting period before opening the message. The `{Applications}` field shows the nonzero application and question counts with the correct singular or plural nouns.

Show a live preview for the selected manager before applying changes. With no eligible drafts, label the example clearly. Treat wording as plain text and generate the formatted and plain-text versions from the same facts. Keep candidate details, actions, waits and spreadsheet instructions under the app's control. This lets the office manager change the tone without accidentally removing a required step.

Save the unfilled template only. Preserve existing custom wording and waits when upgrading from subject and greeting prefixes. A preview selection must never change routing or copy progress. Apply wording changes across managers without changing classifications or source records.

Each manager's subject and body are read-only and selectable. The office manager adds personal notes after pasting into her email client. This keeps a single source for shared wording and avoids having to reconcile individual edits when the template changes.

Provide **Copy subject** and **Copy body** for the text shown. Show **Body copied** only after a successful body copy. A subject copy or failed clipboard write cannot mark a body as copied. Clear the indicator for any body changed by a template update. Keep manual selection available if the browser blocks copying.

Importing a replacement CSV clears previous results, drafts, and copy progress. Changing the reporting date recalculates results and resets copy progress. Never carry candidate text from an earlier run into a new one.

### Example excerpt for the November 30 sample run

> **Subject** — Follow-up — Dana Wu · 12 applications · 2 questions · November 30, 2026
>
> Hi Dana Wu,
>
> Please confirm (2)
>
> - Pia Lee · Customer Service Rep — What date did we request the interview?
> - Quinn Santos · Office Assistant — When did this move to “Send Assessment”?
>
> Follow-up needed (3)
>
> Assessment Completed · Configured wait 2 days
>
> Check for prior contact. Call if needed.
>
> - Omar Patel · Office Assistant · 11 days in status
> - Ivan Santos · Office Assistant · 4 days in status
> - Lena Smith · Customer Service Rep · 3 days in status
>
> Please verify (9)
>
> Interview Scheduled · Configured wait 7 days
>
> Check the interview date. Record the outcome if it has passed.
>
> - Kai Lopez · Office Assistant · 20 days in status

## Gap 7 · Definition of done

### Original criteria

The office manager can independently import the weekly Discovered export and copy one accurate, ready-to-send email per hiring manager with qualifying applications, without sorting the spreadsheet by hand. Each entry identifies the candidate and job, explains why attention is needed, shows days in status, and suggests a next action. Every source row has one explained outcome, and the office manager can see which records need clarification. The tool runs locally from the README in under ten minutes and demonstrates correct handling of messy exports and files of 10,000 or more rows.

### Additional criteria for manager questions

Each question must name the right application, give the manager a concrete check and preserve every disputed version until confirmed. Safe questions can appear without a known age. An answer triggers the normal eligibility checks, and the interface warns when a copied draft changes.

### Timing and repeatability

| Check | Target | How to measure |
| --- | --- | --- |
| First-time setup | Under 10 minutes, required by the brief | Start with the supplied package and README. Stop when the local tool runs and displays sample results. |
| Weekly sample workflow | Under 2 minutes, our usability target | With the tool open, time importing the sample, setting November 30, reviewing the summary, and copying both managers' subjects and bodies. Exclude investigating exceptions and sending mail. |
| Large export | Under 5 seconds for 10,000 rows, our performance target | Measure from file selection to usable results. Record the machine, browser, row count, and elapsed time. |

The same file, reporting date, thresholds, and template must produce the same results. Report measured timings separately from targets. The sample walkthrough cannot establish the customer's actual weekly time savings.

### Expected sample outcomes for November 30, 2026

Use the revised defaults. Row 34 is the only addition to the original follow-up lists. Dana also gets two date questions. Mike gets two date questions and two conflict questions. These six questions cover eight of the 18 open rows, so adding questions to the totals below would double-count records.

| Outcome | Source rows |
| --- | ---: |
| Qualifying for Dana Wu (3 follow-up, 9 verification) | 12 |
| Qualifying for Mike Torres (3 follow-up, 1 verification) | 4 |
| Below threshold | 8 |
| Closed | 4 |
| Held for review (5 due, 9 with uncertain timing, 4 still waiting) | 18 |
| Extra copy of an exact duplicate | 1 |
| **Total** | **47** |

### Verification plan

Preserve `sample.csv`. Prepare synthetic inputs named `clean.csv`, `messy.csv`, `duplicates.csv`, `boundaries.csv`, `columns.csv`, `empty.csv`, and `no-stuck.csv`. Generate `large.csv` during testing. Use no real applicant data.

Compare automated results with independently calculated expectations. Use focused browser tests and a walkthrough of the supplied HTML file for the user-facing checks.

| Area | Passing result |
| --- | --- |
| Business rules | Check days 2, 3, 7 and 8. Test a wait above seven days before and after it expires. Verify weekly checks, issue labels, drafts and copy progress. Include each application once. Rejected stays excluded. |
| Dates | Supported formats give the same age. Missing, impossible, and future dates yield no invented age. |
| Cleaning | Handle whitespace, capitalization, missing fields, reordered and extra columns, missing headers, and empty or header-only input with clear feedback. |
| Deduplication | Count equivalent rows once, preserve separate jobs, and hold conflicts. |
| Exceptions | Verify the review shortcut, direct navigation, individual record and manager links, issue filters, multiple issues per row and review order. Closed records with missing fields appear in the quality summary only. Valid drafts remain available. |
| Corrections | Check assignments limited to selected rows, partial dates, conflict decisions, undo, refreshed drafts and copy reminders. Reopen the corrected CSV and verify that skipped conflicts remain unresolved and superseded versions stay out. Check that the unresolved CSV covers all outstanding questions even with filters active. |
| Emails | Verify the exact questions and qualifying applications, order, actions, question-only drafts, attachments and confirmed replies. No cross-manager entries or empty emails. |
| Template | Insert a variable at the cursor, switch managers, verify the name, count and date, then compare the preview with the applied draft. Check the example without a CSV, cancellation, a saved prefix and the one-application case. |
| Data integrity | Reconcile every source row once, even when it has multiple warnings. |
| Performance | Test 10,000 or more rows. Verify responsiveness and complete copied lists through the last entry. Record elapsed time against the target. |
| Browser workflow | Import, review, configure, and copy. Check read-only selectable previews, exact copied text, manual fallback, and copy progress after failed writes, body changes, date changes, and replacement imports. |
| Privacy and preferences | Inspect saved values and verify only shared wording and thresholds persist. Reload and confirm the run is cleared. Test reset, invalid settings, and unavailable storage. Verify no external transmission. |

### Submission evidence

Retain automated test output, an expected-versus-actual sample comparison, large-file timings, screenshots of clean and messy runs, a browser walkthrough in the required 5–10 minute setup video, and raw unedited agent logs. Include the README, this pre-build definition of done, the [customer questions](customer-questions.md), the half-page next-steps and reuse note, and the written setup answers required by the [brief](instructions.txt).
