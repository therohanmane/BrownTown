# Enquiry dashboard — guide for INBrownTown staff

The dashboard shows every business enquiry sent through the website's contact form.
Only people whose email address has been approved can open it.

## Signing in
1. Open the admin address you were given (it ends in `/admin/`).
2. Cloudflare shows a sign-in page. Enter **your approved email address**.
3. You receive a one-time code by email (or sign in with the method set up for you). Enter it.
4. The dashboard opens. To leave, use **Sign out** (top right).

If you see "forbidden", your email is not on the approved list — ask PaviqLabs to add it.
Never share your code or forward the sign-in email.

## The overview
The cards at the top count **active** enquiries by status:

| Status | Meaning |
|---|---|
| **New** | Just arrived; nobody has replied yet |
| **Contacted** | You have called / messaged the person |
| **In progress** | Discussion or work is under way |
| **Closed** | Finished (work done, or not going ahead) |

## Finding an enquiry
- **Search** looks in name, business, phone, email and message.
- **Status** and **Active / Archived** filters, plus a **From / To** date range. Press **Apply**.
- The newest enquiries are at the top. **Load more** shows older ones.

## Working on an enquiry
Click a name to open it. You can:
- change the **status** (saved immediately);
- write **internal notes** (only staff see these) and press **Save**;
- see the **reference** number — it is the same one the visitor saw after sending the form, so you can find their enquiry if they quote it;
- see whether the **notification email** was sent. If it says *failed*, press **Retry email notification**. The enquiry itself is always kept, even if email fails.

## Archiving and deleting
- **Archive** hides finished enquiries from the active list. They can be found with the *Archived* filter and un-archived.
- **Delete permanently** is only possible for archived enquiries and asks for confirmation. Deleted enquiries **cannot be recovered** after the 7-day backup window.
- Follow the retention period agreed with PaviqLabs (`CLIENT-APPROVALS.md`). Delete enquiries a person asks you to delete.

## Exporting (CSV)
**Export CSV** downloads the enquiries matching the current filters as a spreadsheet file (opens in Excel / Google Sheets).
The file contains personal data: keep it private, don't email it around, and delete it when you no longer need it.

## Good practice
- Reply to new enquiries promptly and update the status as you go, so colleagues know what is done.
- Treat everything in the dashboard as confidential.
- Spam occasionally gets through: archive it, then delete.
- Problems? Contact PaviqLabs with the enquiry **reference** (never send screenshots of personal data on public channels).
