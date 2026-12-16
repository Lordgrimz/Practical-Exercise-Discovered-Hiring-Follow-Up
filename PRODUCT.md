# Discovered weekly follow-up

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

The [implementation plan](plan.md) specifies a prebuilt offline HTML file for desktop Chrome or Edge. React, TypeScript, Vite and Papa Parse are development dependencies. The office manager opens the file directly.

## Users

Every Monday an office manager at a home services company reviews a Discovered CSV and emails each hiring manager about applications that need attention.

## Product Purpose

Replace manual spreadsheet sorting and email preparation. The office manager can correct verified details, set aside unresolved questions and copy each manager's subject and body. The two-minute draft preparation target excludes investigating exceptions. Time to verify missing information remains unmeasured.

## Operating Context

The office manager chooses a reporting date, reviews a weekly export and picks recipients in a separate email client. The CSV supplies candidate addresses only.

## Capabilities and Constraints

The standalone file opens with a choice of the built-in sample or a local CSV. Managers shows read-only drafts. Candidates explains every source row. Needs review separates assignments, manager questions and the complete list of open records. Confirmed answers update the drafts. No manager assignment carries over to a new weekly export. The office manager can undo changes, download outstanding questions or save a corrected working copy. The original CSV and Discovered stay unchanged.

The shared email editor previews the manager, application count and reporting date in context. Save only six waiting periods and the unfilled shared wording when local storage is available. Keep run data in memory. Never transmit the export.

[Future work](next-steps.md#future-work-under-consideration) tracks local history and automated manager emails. The current workflow ends with manual review and copying.

## Evidence on Hand

The [brief](instructions.txt), [decisions](decisions.md), [glossary](GLOSSARY.md) and [sample CSV](sample.csv) define the task. With the [revised waiting periods](follow-up-research.md), the November 30 example has 47 source records, 16 applications due for follow-up and 18 open records. Two drafts include six questions covering eight of those records. The other ten need a manager. The [verified walkthrough](evidence/latest/README.md) shows five due now, nine needing verification and four still waiting.

## Product Principles

- Count follow-ups separately from questions. Ask the named manager only when the application and its owner are clear.
- Explain every outcome and show the source of uncertainty.
- Show what to fix and which unassigned applications need review now. Keep unaffected messages available to copy.
- Treat copying and sending as distinct events.

## Accessibility & Inclusion

Support keyboard use, plain-language issue labels, announced errors, selectable message text and narrow browser windows.
