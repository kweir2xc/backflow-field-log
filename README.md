# Kyle's Backflow Field Log

An installable, mobile-first, offline-capable PWA for business time, jobs, revenue and mileage. No server, account, analytics, or subscription is required by the app itself. Live timer durations are computed from timestamps; the browser does not need to run continuously in the background.

## Publish to GitHub Pages

1. Sign into GitHub and make a **new public repository** named `backflow-field-log` (GitHub Free supports Pages for public repos). This repository contains only the app code and icons, not your business records.
2. Extract this ZIP. Upload the files in its root to the repository's root (not a nested folder and not the ZIP itself). Include index.html, app.js, style.css, manifest.webmanifest, sw.js, both PNG icons, and .nojekyll if available. Commit to main.
3. In the repository, go to Settings → Pages → Build and deployment → Source: Deploy from a branch. Select main and / (root), then Save.
4. Wait for the site address in Pages settings. It will normally be `https://YOUR-USERNAME.github.io/backflow-field-log/`. Open the actual address on your Android phone in Chrome while connected to the internet. Use the app's Install app button if available, or Chrome's ⋮ → Install app / Add to Home screen.
5. Launch from the home screen; test that a timer continues after locking the screen for a minute, then stop it. Verify that reopening works offline after the service worker has cached all assets.

Official instructions: https://docs.github.com/en/pages/quickstart and https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Everyday workflow

- Select Today. Tap Driving — business before leaving; when safely parked, switch directly to Testing, Waiting on appointment or Repairs as appropriate. At home, use the dedicated office categories. Tap Stop for untracked time or use Lunch / break to explicitly track breaks.
- Personal driving and personal time are tracked but excluded from total business work hours. Personal mileage is **entered manually**, not measured by GPS. The app cannot determine which miles are deductible.
- Corrections: stop the timer, choose Transfer, Add, or Subtract, select activity/categories, and enter minutes. Transfers preserve total tracked time and cannot subtract more than recorded.
- Jobs & revenue: save one record per unique job/invoice. Enter the number of tests and the total charged. The daily billed total increases with each job; it is **not** the same as cash received. Optionally record the first payment's date, method, amount and reference. If a job was already recorded, edit it instead of entering another. A unique job number is generated if omitted; use your own invoice number when available. Later or split payments are entered in Excel's Additional Payments sheet.
- Mileage: record business/nonbusiness miles directly, OR enter start/end odometer and personal miles. Only one method and one vehicle per day. Enter route/business purpose and press Save. Personal-only days are preserved in the detailed export; they are omitted from the tax daily-work export to avoid overstating workdays.
- Review / export: view the time breakdown, select the relevant date(s), stop any running timer, and download the CSVs. Transfer these files privately to your computer (USB, private cloud drive, or email to yourself).

## Excel integration

Designed for **Kyles_Backflow_2027_Accounting_and_Tax_Tracker_v2.xlsx**, using the actual column headings. The files do not modify the workbook automatically; paste into its editable cells. Exporting again doesn't identify which records you already entered, so update existing dates/invoice numbers rather than appending duplicates.

### Daily Time & Mileage
Open tax-daily-inputs-*.csv in Excel. Starting after the header, copy the following three blocks into the same destination rows in Daily Time & Mileage:

| CSV columns | Workbook destination | Contents |
|---|---|---|
| A:F | B:G | Date, vehicle, odometer or direct total miles, personal/nonbusiness miles |
| G:L | I:N | Driving, testing, repair, submission, email/scheduling and admin minutes |
| M | T | Route/business purpose/notes |

Do not paste into H, O:S or U, which contain workbook calculations/checks. Direct miles are combined business + nonbusiness miles, so the workbook subtracts nonbusiness miles once. Odometer mode leaves direct trip miles blank. Minutes (not decimal hours) are exported. Waiting, Syncta and general admin map to Admin / other. Email, scheduling and calls map to Email / scheduling. Personal activities/breaks do not enter business time. Detailed category totals remain available in the detailed activity CSV and in the app.

### Job Log
Open tax-job-log-*.csv in Excel. Copy A:R (without headers) into B:S of Job Log. Date, customer, address, test count, submitted status, total charge, unique invoice number and first payment data align with the actual workbook. Blank optional columns can be filled separately. Do not overwrite automatic balance/status cells to the right. The workbook automatically totals tests, jobs and billed charges by service date; there is no separate daily revenue entry in Daily Time & Mileage. Later/split payments must be recorded in Additional Payments. Keep the invoice number consistent.

**Only export 2027 dates into the 2027 workbook.** All-dates exports can include other years. Review the workbook's Checks sheet after imports. If adding information to an existing date/invoice, update its existing row instead of pasting a duplicate.

### Detailed activity CSV
Contains all 13 time categories, work and personal/break totals, tests, jobs, billed charges, recorded first payments, all mileage totals and route notes. This is a separate analysis/history file, not a paste block for the 2027 tax workbook.

## Privacy, backup and updates
Business data stays in browser localStorage on that device and origin; the GitHub repository and Pages host serve app code only. Do not upload CSVs, JSON backups, tax files, or customer information into GitHub. No automatic sync, login, GPS, bank connection, or cloud storage is included. Download JSON backups regularly; even installed web apps can lose data when website storage is cleared or a device is replaced. Restore replaces all app data after confirmation. Old standalone HTML records do not automatically transfer to the hosted app. Keep the URL unchanged to preserve the browser storage origin. If an active timer crosses midnight, durations are split by local calendar day. Do not leave an active timer running unintentionally. This app uses one tab at a time; if another tab edits records, reload before continuing.

For subsequent revisions, replace the source files at the same repository URL and increment the cache version in sw.js. Close all app tabs and reopen while online after deployment.

