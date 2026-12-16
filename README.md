# Weekly hiring follow-up

Turn your Discovered spreadsheet into an email draft for each manager with applications to check. The tool works offline. **You send the emails.**

## Your Monday routine

1. **Open the tool.** Double-click `Discovered-Follow-Up.html` to open it in Chrome or Edge. [First time? Start here.](#first-time-setup)
2. **Load your spreadsheet.** Set **Reporting date** to the day you exported the file. Select **Choose your CSV** and open your Discovered export.
3. **Check excluded records.** Open **Needs review** and start with **Due now**. [Fix what you can confirm](#how-to-fix-excluded-records). If you’re waiting for answers, you can still send the drafts that are ready.
4. **Save your changes.** Select **Download corrected CSV** before refreshing, closing the page or replacing the file. Your original file and Discovered stay unchanged.
5. **Send each draft.** In **Managers**, select a manager. Use **Copy subject** and paste it into a new email. Then use **Copy body** and paste the message. Attach a file only when prompted.

**Check the recipient before sending.** Use the manager’s address from your address book. The addresses in the export belong to candidates. If you see **Draft changed · Copy again**, replace the earlier text before sending.

## Which file should I use?

| Choose | When to use it | Who gets it |
| --- | --- | --- |
| **Download corrected CSV** | Save your edits. Reopen this copy to continue later. | Keep private |
| **Download unresolved CSV** | Check what you still need to ask the team. This includes records hidden by filters. | Keep private |
| **Download CSV** in a manager’s draft | Attach the list when that manager has more than 25 applications. | Only that manager |

## First-time setup

[Download the ZIP file](https://github.com/Lordgrimz/Practical-Exercise-Discovered-Hiring-Follow-Up/archive/refs/heads/main.zip) if you don’t have it yet. On Windows, right-click it and choose **Extract All**. On a Mac, double-click it. Open `Discovered-Follow-Up.html` in the extracted folder. No installation or sign-in is needed.

To practice, select **Use sample CSV**. The tool sets the date to November 30, 2026. With the default settings, you’ll see two drafts covering 16 applications. Select **Review 18 excluded** to try the steps below. Reopen the tool when you’re ready to use your own file.

## How to fix excluded records

In **Needs review**, start with **Due now**, then check **Verify details**. Records under **Still waiting** don’t need follow-up yet.

Under **Group fixes**, choose the problem you see.

- **Missing manager** — Select only applications you know belong to the same person. Choose a manager or enter a new name. Check the preview before assigning.
- **Status dates** — Enter the day the status began. For **Interview Requested**, use the day you requested the interview. Leave uncertain dates blank and save the dates you know.
- **Conflicts** — Compare the records for the same person and job. Select **Keep row** for the current one, then **Save choice**. Unsure? Select **Skip for now**.
- **Other checks** — Follow the instructions beside the record. Ask whoever supplied the file about anything you can’t fix here.

Use **Undo last change** to reverse a mistake. Open **Review summary** to see how many records you fixed and how many entered drafts.

**Why didn’t a fixed record appear in the email?** It may still be too early. With a two-day wait, a Friday interview request goes into Monday’s draft. A Saturday request is still waiting.

Looking for one person? Search in **Candidates** and select the next step beside their name. To review everyone matching your search, choose **More filters → Draft status → Needs review**.

[See the sample walkthrough and test results](evidence/latest/README.md)
