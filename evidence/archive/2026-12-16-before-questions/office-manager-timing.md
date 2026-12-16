# Office manager timing · November 30 sample

**One AI tester took 2 minutes 26 seconds from opening review to saving the corrected file.** The tester spent 9.54 seconds reviewing the CSV and saving the outstanding questions. All 18 records needed information from the team. After a fictional reply, the tester took 2 minutes 12 seconds to apply the answers, check the drafts and save the file.

This was one simulation on December 16, 2026 using the local app at `65d3d0e` and default settings. It cannot establish how quickly an office manager would work or how long the team would take to answer. No one sent mail or updated Discovered.

## Recorded times

| Task | Start UTC | End UTC | Elapsed | Outcome |
| --- | --- | --- | ---: | --- |
| Read instructions and open the app | 14:05:52.668 | 14:05:55.908 | 3.240 s | Ready to import |
| Load the sample | 14:05:55.908 | 14:05:57.801 | 1.893 s | 16 applications in two drafts |
| Check summary and try copying both drafts | 14:05:57.801 | 14:07:07.399 | 69.598 s | App confirmed all four copies. Paste unverified during this run. |
| Review the CSV and save outstanding questions | 14:07:07.400 | 14:07:16.940 | 9.540 s | 5 due now, 9 to verify, 4 still waiting |
| Open the fictional reply and assign managers | 14:07:21.327 | 14:08:18.198 | 56.871 s | Assigned all 10 Electrician rows |
| Restore the assignment and enter dates | 14:08:18.198 | 14:09:10.072 | 51.874 s | Saved five status dates |
| Resolve both conflicts | 14:09:10.072 | 14:09:22.476 | 12.404 s | Kept rows 6 and 25 |
| Check drafts and save the corrected file | 14:09:22.476 | 14:09:33.303 | 10.827 s | 24 applications in three drafts, none held |

The [original clock log](office-manager-timing.txt) covers **3 minutes 40.635 seconds** from reading to saving. The total includes a 4.387-second transition before opening the fictional reply, tool delays and browser resets. The browser was available and the package already extracted when timing began.

## What the results support

- **Review succeeded.** All 18 rows in the first download matched the expected candidate, job and priority. Each had a next check. The tester identified the five urgent assignments, asked for missing dates and flagged both conflicts without guessing.
- **Corrections succeeded.** The 45-row download matched the [corrected example](sample-corrected.csv) byte for byte. Eight applications entered drafts. Dana had 13, Mike had 6 and Morgan had 5. The two longest correction steps included automation timeouts and session recovery, so the timings cannot identify the slowest step for a person.
- **Copying remained unverified in the timed run.** The app showed copy confirmations after 71.491 seconds from opening the app. The tester could not retrieve the text and a browser reset cleared copy progress. This leaves the two-minute weekly target unproven. In a separate offline Chromium check, both subjects were visible and both subjects and bodies pasted into a second tab with the expected application counts.

For the next human trial, have the office manager paste each field into an unsent email and verify the recipient and contents. Time the wait for real answers separately. That will show whether the office spends more time preparing messages or finding missing facts.

## Checks set before the run

- **First use** starts with the instructions and ends when results appear. **Weekly preparation** starts with the app open and ends after copying both original subjects and bodies. These clocks overlap during import. The [project targets](../../../decisions.md#timing-and-repeatability) apply to separate tasks.
- **CSV alone** should yield a private list of 18 records, including five due now. Ten lack a manager, five lack a date and four describe two conflicting applications. Row 45 lacks both fields. Count it once.
- **With the fictional reply** the saved file should contain 45 records after removing two outdated versions. The drafts should cover 24 applications across Dana Wu (13), Mike Torres (6) and Morgan Bell (5). Sixteen applications should still be waiting, four closed and one a duplicate.

<details>
<summary>How to repeat the test and interpret the clock</summary>

### What does “clear the list” mean?

Three different finish lines matter. **Draft preparation** ends when the original messages are copied. **Triage** ends when the urgent cases and outstanding questions are recorded. **Resolution** ends when confirmed corrections are saved and the resulting drafts have been checked. Triage is the fairest test with only a CSV because the file cannot supply missing facts.

### What to measure, in order of importance

| Term | Meaning here | What to ask the tester to do |
| --- | --- | --- |
| [Task success][benchmark] | The result meets the agreed finish condition. | Save a usable outstanding list even if every row stays open. |
| [Accuracy][quality] | An entry matches a confirmed fact. | Identify the evidence for each correction. |
| [Task completion time][benchmark] | Elapsed time runs from the start of a task to its finish. | Log reading, copying, review and corrections separately. |
| [Completeness][quality] | All required records and fields are present. | Check for missing dates after assigning managers. |
| [Consistency][quality] | Entries about one application agree. | Compare conflicting stages and dates before choosing a version. |
| [Uniqueness][quality] | A single application should count once. | Preserve separate jobs for the same candidate. |
| [Validity][quality] | A value has an allowed format and range. | Check that each entered date falls on or before the reporting date. |
| [Dummy data][testing] | Fictional details stand in for information a real participant would have. | Open the fictional reply only after saving the unanswered questions. |

**What carries over from other fields.** Government data quality checks distinguish a complete record from an accurate one. They can flag a blank manager but cannot tell us who owns the job. Public service usability studies measure time and task success together. Their method helps define the clock here, but a single AI participant cannot establish a typical human completion time.

### Repeatable brief

Use the app, sample CSV, README and customer note from [the timed version](https://github.com/Lordgrimz/Practical-Exercise-Discovered-Hiring-Follow-Up/tree/65d3d0e). Keep the [fictional answers](README.md#walkthrough-with-fictional-answers) and expected results away from the tester until needed. Have a separate observer compare saved downloads with the [expected review rows](../../../tests/fixtures/sample-expected.json) and [corrected example](sample-corrected.csv). A zero counter alone cannot prove that the right applications reached the right drafts.

> Act as the office manager on November 30, 2026. Record UTC times from your first reading through opening the tool, loading the sample and copying the two original subjects and bodies. Send nothing. Time your review separately. Save what you need to ask the team and change only what you can verify. Then open the fictional reply, apply the answers, check the drafts and save a corrected copy. Record mistakes, interruptions and any guidance you needed. If two routes might work, try both after timing and recommend one based on what happened. Leave office policy decisions to the owner.

[benchmark]: https://www.gov.uk/service-manual/measuring-success/usability-benchmarking-a-website-or-whole-service
[quality]: https://www.gov.uk/government/publications/the-government-data-quality-framework/the-government-data-quality-framework
[testing]: https://www.gov.uk/service-manual/user-research/using-moderated-usability-testing

</details>
