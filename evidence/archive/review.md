# Implementation review

Two independent reviewers inspected the initial build in commit `ce1248d` against the original project documents in `8a7a62a`. The findings below are grouped by review. Fixes and remaining checks are recorded alongside them.

## Standards

The reviewer found six gaps in the documented behavior and three maintainability issues.

1. **Application identity.** Internal spaces in email addresses were collapsed. Email keys now trim the ends and fold case only. A test distinguishes two quoted addresses with different internal spacing.
2. **Source fidelity.** The importer changed line endings in quoted values and treated a file containing only empty records as header-only. Record separators are now normalized outside quoted text. Empty records and blank lines have separate counts.
3. **Warnings on extra copies.** The classifier skipped field checks on duplicate rows. Extra copies now keep their field warnings and still have just one outcome.
4. **Conflicts across managers.** A filtered review could hide the row naming the other manager. The review now includes the related rows. Each manager's own count stays separate.
5. **Closed records.** Settings said Rejected records were always closed. The copy now explains the exception for conflicting records.
6. **Manual checks.** The automated paste and timing checks are recorded separately from the outstanding human walkthrough and desktop editor check.

The reviewer also flagged repeated date comparison logic, abbreviated slash-date variables and unnecessary date aliases. The engine now uses one normalized comparison date, the variables describe the month-first and day-first interpretations, and the app imports the date functions directly.

## Spec

The second reviewer reported five findings, two incorrect behaviors and three partial requirements.

- Distinct addresses could share a key, and manager filtering could hide part of a conflict. Both cases now have regression tests.
- Delimiter-only exports lost their counts, and a quoted empty field could count as a blank line. Both are now counted as empty records. A header with no records still gets an explanatory error.
- Duplicate rows with missing fields lost their individual warnings. A test checks two identical rejected applications with missing manager and date.
- The human timing and desktop-editor checks are still open.

The reviewer found no material scope expansion. The opening screen accepts a dropped CSV in addition to the file picker. Both use the same importer.

**Review totals.** Standards had six gaps and three maintainability observations. Spec had five findings. Both identified the risk of merging distinct applications and hiding conflicting ownership. The remaining verification gap on each axis is the manual walkthrough and paste check.
