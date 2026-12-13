# Why the Monday report uses two and seven days

**December 14, 2026** · [Customer request](instructions.txt) · [Decision and actions by status](decisions.md#gap-1--definition-of-stuck)

The office manager needs a list of applications worth checking. An unchanged status tells us how long the application has been in that stage, assuming Status Date records entry. The export cannot tell us whether a manager called, a candidate booked or an offer deadline passed.

## What changed

| Status | Previous wait | Current wait | First eligible day | Why |
| --- | ---: | ---: | ---: | --- |
| Assessment Completed | 3 | 2 | 3 | The customer wants a contact check. Friday completions now appear on Monday. |
| Interview Requested | 3 | 2 | 3 | Check for a booking while there is still time to fix an invitation or offer other times. |
| New candidate | 7 | 2 | 3 | A first review after 8–14 days risks losing candidates to faster employers. |
| Send Assessment | 7 | 7 | 8 | Verify whether an invitation went out. Assignment and notification can be separate. |
| Interview Scheduled | 7 | 7 | 8 | Check the appointment date. A future interview can explain a long wait. |
| Offer Sent | 7 | 7 | 8 | Check the reply and agreed deadline. The employer may owe the next signature. |
| Rejected | Excluded | Excluded | Never | An undisputed rejection closes the application. |

**Seven days comes from the customer. Two days is a working assumption.** No study reviewed established the best day to call after an assessment or resend an invitation. The two-day wait determines when the office manager checks progress. Managers can respond sooner.

## Why Monday matters

Count calendar dates with the status date as day zero. The first qualifying Monday depends on which day the status began. These figures assume the application stays open in the same status and remains in each export.

| Wait | Mon | Tue | Wed | Thu | Fri | Sat | Sun |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 7 days | 14 | 13 | 12 | 11 | 10 | 9 | 8 |
| 3 days | 7 | 6 | 5 | 4 | 10 | 9 | 8 |
| 2 days | 7 | 6 | 5 | 4 | **3** | 9 | 8 |

Dropping from three days to two brings Friday activity forward by one Monday. A two-business-day wait would still skip Friday activity on a normal Monday–Friday schedule. Calendar days also preserve the customer's literal week without assuming a holiday or shift calendar. The trade-off is that a Friday application may reach the list before a full working day has passed. Saturday and Sunday entries can still wait eight or nine days. A weekly export cannot guarantee a prompt response between reports.

## Evidence behind the choices

- **First contact.** CareerPlug's [June 23, 2026 analysis](https://www.careerplug.com/blog/2026-franchise-report-how-to-find-best-candidates/) covered 6.2 million applicants at over 46,000 service franchise locations in 2025. Its [October 6 home and commercial services breakdown](https://www.careerplug.com/blog/home-commercial-services-hiring-benchmarks-2026/) reported 4.35 days to first contact on average, 3.0 for eventual hires and 23 days from application to hire. Employers may prioritize promising applicants. These figures support earlier review of new applications only.
- **Frontline hiring speed.** Fountain's [October 29, 2026 report](https://resources.fountain.com/reports/louder-than-words-frontline-workforce-report-2026) covers 12.5 million US frontline applications and 1,014 surveyed workers. The [October 27 summary](https://www.fountain.com/news/fountain-report-frontline-hiring-millions-apply-few-hired) reports a typical 10–11 days from application to hire. A 14-day first check could exceed an entire hiring cycle. The industries differ from this customer's.
- **Booking versus attending.** [Ashby, October 22, 2024](https://www.ashbyhq.com/talent-trends-report/reports/recruiting-coordination) studied over 2.8 million interviewed candidates and 5.1 million interview events. Within one day of requesting availability, 72% of single interviews were booked with a direct link and 54% without. About 65% completed their first interview within a week. These figures describe candidates who reached interview and cannot tell us whether a particular invitation is unanswered.
- **Withdrawal.** In [Cronofy's June 19, 2024 survey](https://www.cronofy.com/reports/candidate-expectations-report-2024) of 12,000 candidates in seven countries, 42% reported leaving a process because scheduling took too long. This self-reported experience supports checking scheduling friction. It gives no deadline for this customer.
- **Offers.** [Ashby, June 6, 2024](https://www.ashbyhq.com/talent-trends-report/reports/2023-trends-report-offer-acceptance-rates) studied 230,000 offer-stage applications. Accepted offers averaged roughly 2–2.8 days in stage and declined offers about six. In a different market, [NACE, October 2, 2026](https://www.naceweb.org/talent-acquisition/trends-and-predictions/employers-make-fewer-offers-but-they-come-earlier-in-the-recruiting-cycle) surveyed 217 employers and reported an average 11 days for students to decide. Check the actual terms before following up.
- **What the platform can do.** Discovered documents [assessment assignment without notification](https://knowledge-base.discovered.ai/en/article/assessments-automation), [automated reminders](https://knowledge-base.discovered.ai/en/article/use-candidate-sequences) and [pending countersignatures](https://knowledge-base.discovered.ai/en/article/managing-candidate-offer-letters). These are product capabilities. Only the office manager can confirm which are in use.

## Check against the November 30 sample

In [sample.csv](sample.csv), Lena Smith's November 27 assessment (row 34) is the only addition. Dana Wu goes from 11 to 12 applications. Mike Torres stays at four. Follow-ups rise from five to six, verifications stay at ten and the same 18 rows need correction. A one-day wait for the three follow-up statuses would also add Saturday's Carla Patel, Pia Kim and Marco Reyes.

Fourteen of the 16 included applications are older than a week, including all ten verifications. Calling all 14 critical would give the manager little help deciding what to do first. Keep the two action groups. Use a weekly verification when a custom wait exceeds seven days and has yet to pass. Include each application once.

## What still needs customer confirmation

[Questions 1, 2 and 4](customer-questions.md) already cover older open applications, what Status Date measures and whether Send Assessment is a pending task. If the export drops older applicants, the weekly check cannot recover them. If the status means the team must send the invitation, consider moving it to the two-day group. For question 3, use Lena's Friday example to ask whether the office manager would include her this Monday.
