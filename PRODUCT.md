# Discovered weekly follow-up

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

The [implementation plan](plan.md) specifies a prebuilt offline HTML file for desktop Chrome or Edge. React, TypeScript, Vite and Papa Parse are development dependencies. The office manager opens the file directly.

## Users

Every Monday an office manager at a home services company reviews a Discovered CSV and emails each hiring manager about applications that need attention.

## Product Purpose

Replace manual spreadsheet sorting and email preparation. The office manager can review exceptions and copy each manager's subject and body. The two-minute sample workflow is a target to test.

## Operating Context

The office manager chooses a reporting date, reviews a weekly export and picks recipients in a separate email client. The CSV supplies candidate addresses only.

## Capabilities and Constraints

One page handles import, timing rules, visible exceptions, manager-specific read-only drafts and source row explanations. Save only six waiting periods and the unfilled shared wording when local storage is available. Keep run data in memory. Never transmit the export.

## Evidence on Hand

The [brief](instructions.txt), [approved decisions](decisions.md), [glossary](GLOSSARY.md) and [sample CSV](sample.csv) define the task. The November 30 example has 47 source records, 15 applications in two messages and 18 held records, including five over threshold without a manager.

## Product Principles

- Distinguish work a manager can act on from records the office manager must clarify.
- Explain every outcome and show the source of uncertainty.
- Keep urgent issues visible while allowing unaffected messages to be copied.
- Treat copying and sending as distinct events.

## Accessibility & Inclusion

Support keyboard use, text labels for priorities, announced errors, selectable message text and narrow browser windows.
