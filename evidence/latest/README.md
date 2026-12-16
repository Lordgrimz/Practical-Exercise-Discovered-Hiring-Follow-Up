# Manager questions and weekly follow-up · December 16, 2026

[Offline app](../../Discovered-Follow-Up.html) · [Office manager instructions](../../README.md) · [Test log and checksums](tests.txt) · [Earlier versions](../archive/README.md)

The November 30 sample produces **16 follow-ups and 6 questions in two drafts**. The office manager can start with the ten applications that need a manager. The app prepares questions for the other eight open records. It sends nothing and keeps all 18 records in review until someone confirms the details.

![Mike’s draft with four follow-ups and four questions](sample.png)

## Who needs to answer?

| Owner | Follow-ups | Questions | What to check |
| --- | ---: | ---: | --- |
| Dana Wu | 12 | 2 | When Pia Lee’s interview was requested and when Quinn Santos entered Send Assessment |
| Mike Torres | 4 | 4 | Two interview dates and the conflicting versions of Rosa Lopez’s Plumber and Tara Reyes’s HVAC applications |
| Office manager | — | — | [Assign the ten Electrician records](review.png) only after confirming ownership. [Five are due now](mobile.png). |

One question can cover two conflicting rows. The [six questions](manager-questions.png) cover rows 3, 4, 6, 20, 24, 25, 46 and 48. The [expected classifications](../../tests/fixtures/sample-expected.json) account for every source row.

Use **Enter replies** to open [Mike’s four questions](mike-replies.png) or see the [same view at 390 pixels](mobile-replies.png). Each conflict starts with no choice selected. If both versions represent separate applications, leave them open. [All open rows](summary.png) and the unresolved download still include every outstanding version.

## Walkthrough with fictional answers

Choose **Use sample CSV** on the [opening screen](start.png). These answers are examples for testing. The original export cannot establish them.

| Step | Follow-ups | Questions | Unassigned | Open rows |
| --- | ---: | ---: | ---: | ---: |
| [Original sample](sample.png) | 16 | 6 | 10 | 18 |
| [Assign Morgan Bell](assignment.png) to all ten Electrician applications | 21 | 7 | 0 | 9 |
| [Enter the five dates](issues.png) | 23 | 2 | 0 | 4 |
| [Skip an uncertain choice](summary.png) | 23 | 2 | 0 | 4 |
| [Confirm the two current versions](resolved.png) | 24 | 0 | 0 | 0 |

1. **Assignments.** Five applications enter [Morgan’s draft](assigned.png). Four stay within their wait. Eli Kim on row 45 still needs an offer date, so Morgan gets one new question.
2. **Dates.** Enter November 28, 22, 27, 29 and 23, 2026 for rows 3, 4, 20, 45 and 46 respectively. Only rows 4 and 20 enter follow-up. Row 3 is exactly two days old and still waiting.
3. **Conflicts.** The [two questions](conflicts.png) cover four rows. The [private unresolved CSV](unresolved-records.csv) lists all four. [Reopening a partially corrected copy](pending-reopened.png) restores both questions. After confirmation, keep row 6 for Rosa and row 25 for Tara. Only Rosa’s Plumber application qualifies. Her separate HVAC application stays in Mike’s draft.
4. **Reopen.** The [corrected CSV](sample-corrected.csv) omits superseded rows 48 and 24. It matched the earlier reference file byte for byte. [Reopening it](reopened.png) gives 24 follow-ups across Dana (13), Mike (6) and Morgan (5), 16 waiting, four closed, one duplicate and no open rows. The [original CSV](../../sample.csv) is unchanged.

## Other checks

| File | Nonempty records | Follow-ups | Questions | Open rows | Waiting | Closed | Extra copies |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Sample](sample.png) | 47 | 16 | 6 | 18 | 8 | 4 | 1 |
| [Clean](clean.png) | 8 | 5 | 0 | 0 | 2 | 1 | 0 |
| [Messy](messy.png) | 14 | 4 | 0 | 9 | 0 | 1 | 0 |

Questions describe open rows and do not add to the source total.

- **Privacy.** Conflicting managers, disputed identities, invalid dates and tagged fields stay out of manager questions. [Other checks](fixes.png) shows malformed records. [Row 6](tagged.png) has an invalid name and an unknown status. [Correcting the status alone](status-only.png) still excludes it. [Correcting both](corrected.png) puts Dee in Mike’s draft only.
- **Drafts.** A manager can have [questions alone](questions-only.png). The [email editor](editor.png) previews the same counts and wording as the clipboard. Changing an answer flags affected copies. Only qualifying applications count toward the 25-application attachment limit. Questions stay in the email.
- **Review.** [Candidate filters](candidates.png) can open a specific review. The [browser tests](../../tests/e2e/questions.spec.ts) cover manager selection, future dates, replies inside and beyond a wait, conflict decisions and the last question on a second page.

## Automated verification

| Check | Observed |
| --- | --- |
| TypeScript and build | Passed. The packaged HTML matched the build byte for byte. |
| Unit tests | 143 passed in New York and the same 143 passed in Auckland. |
| Offline Chromium | 49 browser tests passed. |
| Large files and spreadsheets | 4 passed. 10,000 rows became usable in 250 ms with two managers and 275 ms with 100 managers. |

In a separate offline Chromium check, both managers’ subjects and bodies pasted into a second tab. Each subject matched its preview, and each body contained the expected question and follow-up counts. All three review views fit browser widths of 320, 390, 728 and 1280 pixels without horizontal page overflow.

The [log](tests.txt) includes the commands, exit codes and checksums. Automated review with answers supplied took 1,201 ms. This measures browser interactions. The [earlier timed AI walkthrough](../archive/2026-12-16-before-questions/office-manager-timing.md) used the preceding version. **Human review time and the wait for real replies remain unmeasured.**

### Reproduce the checks

From the repository root with Node.js 24 and npm, run the commands below. Browser tests open a local copy of the packaged HTML with external requests blocked.

```sh
npm ci
npx playwright install chromium
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:large
```
