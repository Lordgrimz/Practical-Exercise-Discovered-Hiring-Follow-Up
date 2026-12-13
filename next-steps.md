# What I would build next

I would watch the office manager work through a Monday export, time the work through the last prepared email and ask which checks were useful or missed. I would compare flagged assessments and interviews with actual contact and booking records before adjusting waits.

Ten sample Electrician applications lack a hiring manager. Five are due for review. I would confirm who owns them, fix assignments at the source and check that Monday's export includes older open applications.

## Future work under consideration

- [ ] **Weekly history with SQLite.** If managers need to see repeat flags, first try comparing two CSVs in memory. Before saving history locally, confirm a stable application ID, who can access the data and when to delete it. Test whether [SQLite storage](https://sqlite.org/wasm/doc/trunk/persistence.md) works with the offline file.
- [ ] **Automated manager emails.** Start with reviewed drafts in the company's email system. The CSV has candidate addresses only. Verify manager addresses separately and check each attachment. Before enabling automatic sends, agree on approval, duplicate prevention and how to report failed deliveries. Today's tool sends nothing.

## Reuse across 200 customers

Reuse the CSV checks, application matching, day counts, exclusion explanations, template editor and offline tests. Validate each customer's headings, status meanings, waits, actions and wording against a fictional export with agreed results.
