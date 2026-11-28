# OmTrax CRM — Complete Overview

*Business-level guide to what the CRM does, who uses it, and how work moves between departments. Prepared from the application's code (frontend and backend) on 27 November 2026.*

**Reading the status marks:** ✅ implemented and in use · ⚠️ exists but limited, or needs verification · ❌ not available.

---

## 1. CRM Introduction and Purpose

OmTrax CRM is the company's internal web and Android application for:

- **Sales (Relocation):** capturing leads, following them up, and recording won business.
- **HR Management:** handling recruitment requirements that come from sales leads.
- **Purchase:** recording purchases, comparing vendor rates, and raising Purchase Orders.
- **Warehouse:** receiving purchased material, holding stock by location, dispatching it to jobs, and taking returns.
- **Vendor KYC:** collecting vendor details and documents through a secure online form, verified by Finance.
- **Director:** approving rate comparisons, overseeing Purchase Orders, and managing all user accounts.

Each staff member belongs to one **department** and has one **role**. The department decides which screens they see; the role decides what they may do there. Admin and Director can enter every department.

---

## 2. Technology Overview

| Area | What is used |
|---|---|
| Frontend | React web app (Vite, Tailwind). Also packaged as an Android app (Capacitor, app id `com.omtrax.crm`). |
| Backend | Node.js / Express REST API at `crm.omtraxcrm.in/api` |
| Database | MongoDB (single server; no multi-document transactions, so stock updates use guarded single-record updates) |
| Document storage | Cloudinary: vendor KYC documents, opened through short-lived private links |
| Login | Username and password; the session is a signed token valid for 7 days |
| Files produced | Excel (Sales export, Purchase report), PDF (Purchase Order, Rate Comparison) |
| Public page | Vendor KYC form at `omtraxcrm.in/kyc/<link>`; the vendor needs no CRM login |

---

## 3. Complete Department Overview

| Department | Purpose | Main screens |
|---|---|---|
| **Relocation** (Sales) | Leads, follow-ups, won business | New Entry, My Entries / All Sales, Business, HR Leads, Assign Leads (Admin), Analytics |
| **HR Management** | Recruitment requirements from sales leads | Dashboard, Requirements / My Tasks, Analytics (Admin) |
| **Purchase** | Purchases, vendors, rate comparisons, Purchase Orders | Dashboard, Purchases, Rate Comparison, Purchase Orders, Vendors, Analytics |
| **Warehouse** | All stock: receiving, inventory, dispatch, returns | Dashboard, Incoming, Stock, Dispatches, Returns, History |
| **Finance** | Verifies vendor KYC; assigns Vendor Codes | Dashboard, Vendors |
| **Operations** | Service vendors and their KYC | Dashboard, Vendors |
| **Director** | Approvals, PO oversight, user accounts | Dashboard, Rate Comparisons, Purchase Orders, Users |

- **Admin** is a role, not a department. Admins pick a department after logging in and can switch at any time.
- The Director section is visible only to Admin and Director.
- ⚠️ The department picker describes Operations as "Operations tasks & vendor KYC". Only vendor and KYC screens exist today; there is no separate operations task module.

---

## 4. User Roles and Permissions

| Role | Department | Access level |
|---|---|---|
| **Admin** | Any | Full authority everywhere: all data, delete records, user management, KYC decisions, Vendor Codes, director approvals |
| **Director** | Any | Same authority as Admin (the system treats both as administrators) |
| Salesperson | Relocation | Own leads, follow-ups, business and HR leads only |
| Manager | Relocation | Sees all leads in the department; can delete sales entries; sees salesperson performance |
| Recruiter | HR | Only requirements assigned to them ("My Tasks"); updates progress |
| HR Team Leader | HR | Creates and assigns requirements to recruiters; sees the ones they assigned |
| Purchase Manager | Purchase | Purchase entries, vendors, Purchase KYC links, rate comparisons, Purchase Orders |
| Warehouse Manager / Branch Manager | Warehouse | Stock for **their own storage location only** (the location set on their user account) |
| Finance Manager / Accounts Executive | Finance | Sees all vendors; approves, rejects or sends back KYC; assigns Vendor Codes; can issue KYC links |
| Operations Manager / Executive | Operations | Operations vendors and Operations KYC links |
| Business sub-account (`business_sub`) | Relocation | Temporary restricted account. Can only view and add Business entries for one linked salesperson; created by a script, not from the UI. |

**Key rules**

- Users are created, edited, deactivated and have their passwords reset by **Admin or Director** only (Director → Users). There is no self sign-up or "forgot password".
- A Warehouse user must have a storage location assigned, or they see nothing.
- Purchase sees only Purchase KYC and Operations sees only Operations KYC. Finance, Admin and Director see both.
- Only Finance, Admin and Director can approve or reject a KYC. Only Admin and Director can approve a rate comparison.
- Older HR roles (Senior Recruiter, HR Executive, HR Manager, HR Head) are kept so old accounts still work, but are no longer offered.

---

## 5. Department-wise Features and Responsibilities

### Relocation (Sales) ✅
- **New Entry:** company, contact person, number, email, designation, location, remark, next follow-up date.
  - Requirement types: HHG Relocation, Office Relocation, Car Movements, Data Center Movements, IT Assets Movements, Lab Movements, Furniture Movements, Demo Relocation, Real Estate, HR & Recruitment.
  - Lead status: Hot, Warm, Cold, Active, Closed.
- **My Entries / All Sales:** search and filter leads, add follow-ups (each with a remark, status and next date), see follow-up history.
- **Reminders:** today's and overdue follow-ups appear in the notification bell.
- **Business Action (₹):** turns a lead into a **Business** entry (client, job number, estimate amount, remarks). For an "HR & Recruitment" lead it creates an HR requirement instead.
- **Admin extras:** Assign Leads (reassign leads between salespeople), All Sales export to Excel, Business Overview, Analytics.

### HR Management ✅
- Requirements arrive from Sales "HR & Recruitment" leads, or are created directly by an Admin or Team Leader.
- The Team Leader assigns each requirement to a recruiter; the recruiter is notified.
- The recruiter records CV submission date, number of CVs, and client feedback (Hold, Short Listed, Rejected, Feedback Pending).
- The originating salesperson can follow progress, read-only, under **HR Leads**.

### Purchase ✅
- **Purchases:** record each purchase: item, supplier, storage location (where the Warehouse will receive it), quantity, unit, unit price, GST %, invoice number and remarks. Totals and GST are calculated.
  - Purchase sees the Warehouse's receipt status read-only: Awaiting / Partly Received / Received / Not Received.
  - Once the Warehouse has acted on a purchase, its item, quantity, unit and location can't be edited, and it can't be deleted.
- **Rate Comparison:** compare at least 2 vendor quotations for one or more items (rate, tax, delivery time, payment terms), recommend a vendor, and send it to the Director. PDF download.
- **Purchase Orders:** raise a PO (vendor, items, GST, discount %, point-wise terms with suggestions from earlier POs). It can be raised from a Director-approved comparison, which locks the vendor. POs are downloaded as PDF and printed on letterhead; ⚠️ the CRM does not send them.
- **Vendors:** the vendor register; creating Purchase KYC links.
- **Dashboard / Analytics:** purchase value, items, suppliers, warehouse receipt status, top items, spend by product and supplier, Excel report.

### Warehouse ✅
- **Incoming:** every saved purchase entry appears here for its location automatically, with no re-entry.
  - Confirm what physically arrived. Part deliveries are supported, and a delivery can be closed short with a reason or marked Not Received.
  - Stock increases only on confirmation.
- **Stock:** quantity per material, location and unit.
- **Dispatches:** send stock out against a Job Number and destination; never more than available.
- **Returns:** bring dispatched material back, linked to its dispatch.
- **Adjustments:** correct stock with a mandatory reason.
- **History:** every movement with who, when, and stock before and after; history is never edited.
- **Dashboard:** available, incoming and outgoing stock, received, dispatched and returned totals, location-wise and material-wise summaries, recent movements, low-stock alert (5 or fewer).

### Finance ✅
- Sees every vendor (Purchase and Operations), grouped as Pending KYC, Submitted, Under Review, Sent Back, Approved, Rejected, and No KYC Link. The dashboard cards are clickable.
- Opens a submission, starts review, views documents, then **approves**, **rejects** (remarks required) or **sends back for correction** (choosing what to fix).
- Assigns and changes **Vendor Codes**: unique per vendor, with change history. Only Finance, Admin and Director see codes.

### Operations ✅
- Operations vendor register; generates **Operations KYC** links (service vendors: transport, packing, labour and similar).
- Generates correction links when Finance sends an Operations KYC back.
- Dashboard with KYC counts.

### Director ✅
- Dashboard of comparisons waiting for approval; approve, reject or send back (remarks required unless approving).
- Views all Purchase Orders.
- **Users:** the single place to create and manage all user accounts and roles.

---

## 6. Important Business Workflows

### A. Vendor KYC (Purchase or Operations)
1. A Purchase or Operations user (or Finance, Admin or Director) enters the vendor's name and clicks **Generate KYC link**.
2. They share the link by copy, email or WhatsApp. It is unique to that vendor and **valid for 60 days from generation**.
3. The vendor opens the link and fills in their details:
   - company, contact, GST (or URP), PAN, address, bank details, service locations;
   - materials supplied (Purchase form) or services offered (Operations form);
   - the required documents: PAN card, GST certificate, cancelled cheque, CIN/Aadhaar, plus the form-specific templates.
4. On submit, documents go to Cloudinary and the details are saved. The vendor sees "submitted" only after the save succeeds, and the link then locks.
5. Finance is notified. The vendor appears as **Submitted** in Finance and in the owning department.

### B. Finance verification
1. Finance opens the submission and clicks **Start Review** (status becomes Under Review).
2. **Approve:** the vendor is verified, and Finance can assign a Vendor Code.
3. **Reject:** remarks are required. Approve and reject decisions notify Purchase and Admin. ⚠️ This happens for Operations KYCs too, so Operations isn't notified of those decisions.
4. **Send back:** Finance picks what is wrong, the status becomes Correction Required, and the department that owns the KYC is notified.
   1. The owning department generates a **Correction KYC Link** showing only those items.
   2. The vendor resubmits, and the KYC returns to Finance.
5. Generating a new full link for an approved vendor resets the approval and needs explicit confirmation.

### C. Rate Comparison → Director approval → Purchase Order
1. Purchase creates a comparison: items, at least 2 vendor quotations, and the recommended vendor.
2. **Send to Director:** the Director is notified.
3. The Director **approves**, **rejects** or **sends back**. A sent-back comparison can be edited and resubmitted.
4. Purchase raises a **Purchase Order** from the approved comparison; the vendor is fixed to the approved one, and each comparison can produce only one PO.
5. The PO is downloaded as a PDF, printed and sent outside the CRM. Its status goes Draft → Generated → Completed or Cancelled.

### D. Purchase → Warehouse → Stock
1. Purchase saves a purchase entry with its storage location.
2. It appears in that location's Warehouse **Incoming** list, and that location's Warehouse users are notified.
3. Warehouse confirms the quantity received (full or part), and stock increases. Purchase sees the status update.
4. **Dispatch** to a job (Job Number required) reduces stock; a **Return** against that dispatch increases it.
5. Mistakes are fixed by an **Adjustment** with a reason; the history is never edited.

### E. Sales lead → Business / HR
1. A salesperson adds a lead and follows it up; reminders show due and overdue follow-ups.
2. When won, **Business Action** records it as Business (job number, estimate).
3. For an "HR & Recruitment" lead, Business Action creates an HR requirement. The Team Leader assigns a recruiter, the recruiter updates progress, and the salesperson tracks it.

### F. User management
1. Admin or Director opens **Director → Users** and creates a user: name, username, email, password, department, role, branch or location.
2. They can edit, deactivate, delete or reset the password. The last remaining administrator can't be removed or demoted.

---

## 7. Department-to-Department Process Flow

```
Sales (Relocation) ──"HR & Recruitment" lead──► HR Management (Team Leader → Recruiter)
       │
       └──won lead──► Business entries

Purchase ──KYC link──► Vendor ──submits──► Finance (approve / reject / send back) ──► Purchase
Operations ──KYC link──► Vendor ──submits──► Finance ──────────────────────────────► Operations

Purchase ──Rate Comparison──► Director (approve / reject / send back) ──► Purchase ──► Purchase Order (PDF)

Purchase ──Purchase Entry──► Warehouse (receive → stock → dispatch / return) ──receipt status──► Purchase
```

---

## 8. Dashboards, Reports, and Key Information

| Dashboard | Shows |
|---|---|
| Admin (Relocation) | Lead counts and statuses, follow-ups, recent activity, salesperson performance |
| Salesperson | Own entries, follow-ups due, own analytics |
| HR | Requirement counts and progress; HR Analytics (Admin only) |
| Purchase | Purchase value, entries, items, suppliers, warehouse receipt status, top items, Vendor KYC summary; Excel report |
| Warehouse | Available, incoming and outgoing stock, received, dispatched, returned, pending deliveries, location-wise and material-wise stock, recent movements, low stock |
| Finance | Vendor totals by KYC stage (clickable), expired links, recent submissions and decisions |
| Operations | Operations vendor and KYC counts |
| Director | Comparisons awaiting approval, recent decisions, Purchase Orders |

- **Exports:** Sales entries to Excel (Admin and Director); Purchase report to Excel; Purchase Order and Rate Comparison PDFs.
- **Refreshing:** the Vendor pages and the Finance, Operations and Purchase dashboards refresh automatically every minute, and when a user returns to the tab.

---

## 9. External Integrations and Notifications

- **Cloudinary:** stores KYC documents. Staff open them through private links that expire after a few minutes. Large submissions are uploaded in small pieces to suit the hosting.
- **Sharing:** KYC and correction links are shared by copy, email (`mailto`) or WhatsApp from the CRM. The CRM itself sends **no emails or SMS**.
- **In-app notifications (bell)** cover:
  - follow-up reminders;
  - new leads and business entries;
  - HR assignments and updates;
  - KYC link shared, submitted, approved, rejected, and sent back;
  - rate comparison submitted, approved, rejected, and sent back;
  - PO created;
  - incoming purchases for the Warehouse, and receipt updates for Purchase.

  Notifications are shown per department.
- ❌ No accounting, payment, GST-portal or courier integrations.

---

## 10. Important Business Rules and System Validations

- **KYC links:** valid 60 days from generation; locked once submitted. A Correction link opens only the items asked for.
- **KYC form:** GST must be valid or "URP". PAN, IFSC, email and 10-digit phone formats are checked. Files must be JPG, PDF or Excel, up to 1 MB each, at most 16; Word files are allowed only for the template documents.
- **KYC decisions:** reject and send-back need remarks. Purchase cannot approve its own vendors.
- **Vendor Code:** unique across all vendors; every change is recorded with a reason.
- **Rate Comparison:** at least 2 quotations before sending to the Director; editable only in Draft or Sent Back; non-approval decisions need remarks.
- **Purchase Order:** at least one item and a valid vendor. If linked to a comparison, it must be Director-approved, for the approved vendor, and the comparison's first PO.
- **Purchase entry:** storage location required. Item, quantity, unit and location are locked once the Warehouse acts; can't be deleted once stock is received.
- **Warehouse:**
  - can't receive more than was purchased, or receive the same delivery twice;
  - can't dispatch more than is available;
  - can't return more than is still out on that dispatch;
  - every adjustment needs a reason;
  - users act only on their own location;
  - simultaneous actions can't push stock below zero.
- **Deleting:** Sales entries can be deleted by Admin, Director and Manager. Business entries, HR requirements, vendors, POs, comparisons and purchase entries can be deleted by Admin and Director only. Most deletes are "soft", so the data is kept.
- **Logins:** a deactivated account can't log in; login attempts are rate-limited.

---

## 11. Overall CRM Process Summary

1. **Sales** finds and follows up clients. Won work becomes **Business**; recruitment requests go to **HR**, who assign recruiters and report progress.
2. **Purchase** registers vendors and sends them a **KYC link**. **Operations** does the same for service vendors.
3. Vendors submit their KYC online. **Finance** verifies it, approves, rejects or sends it back, and assigns a **Vendor Code**.
4. For buying, **Purchase** compares quotations. The **Director** approves, and Purchase raises a **Purchase Order**.
5. Purchased material is recorded as a **Purchase Entry**. The **Warehouse** for that location confirms receipt, holds the stock, dispatches it to jobs and records returns, with a full movement history.
6. **Admin and Director** oversee everything, approve what needs approval, and manage every user account and role.

---

### Items requiring verification or not available

- ⚠️ **Deployment status:** the 60-day KYC link rule, the Warehouse stock migration (`scripts/migrateWarehouse.js --apply`) and the automatic page refresh were added recently. Confirm they are live on the server; until the migration runs, stock received before the Warehouse existed won't show in Warehouse stock.
- ⚠️ **Branches:** the backend can store branches (Admin and Director), but no screen manages them.
- ⚠️ **Vendor eligibility:** Purchase Orders and rate comparisons can use any active vendor; KYC approval isn't enforced, and comparisons only mark approved vendors with a ✓.
- ⚠️ **Operations "tasks":** the department picker mentions them, but only vendor and KYC features exist.
- ⚠️ **Operations notifications:** Operations isn't notified when its vendors' KYCs are submitted, approved or rejected; only when one is sent back. It has to check its Vendors page.
- ⚠️ **Warehouse accounts:** existing Warehouse or Branch Manager accounts created under Purchase must be moved to the Warehouse department in Users before they can use the Warehouse screens.
- ❌ **Not available:** automatic email or SMS sending, sending POs from the CRM, self-service password reset, external accounting integration.
