# Purchase Section and Proposed Warehouse Department: Analysis

**Date:** 4 November 2026
**Scope:** analysis only. No code, data, roles or permissions were changed to produce it.
**Sources:** the current frontend (`D:\CRM Frontend`) and backend (`D:\CRM Backend`) code.

Sections 1–9 describe what **exists today**. Sections 10–14 are **recommendations** for the future Warehouse Department; none of them is built.

## Summary

- **Stock lives on purchase records.** The Purchase section is one shared stock book. Each purchase entry is a batch of material at one location, and that same record carries its receipt, dispatches, returns and a running "available stock" figure.
- **Who does what.** Purchase staff record purchases. The Warehouse or Branch Manager whose branch matches the entry's location confirms receipt and records dispatches and returns.
- **Warehouse is a new view of the same data.** Most of what a Warehouse Department needs already exists in this data. It should become a separate department acting on the same records, not a copy of them.

---

## 1. Overview of the Purchase section (exists today)

The Purchase Department has six pages: **Dashboard, Purchases (entries), Analytics, Purchase Orders, Rate Comparison** and **Vendors**. The stock-related part is Dashboard, Purchases and Analytics. Purchase Orders, Rate Comparisons and Vendors/KYC don't touch stock.

### The purchase entry

The core record is stored in MongoDB as `PurchaseEntry` (backend `src/models/PurchaseEntry.js`). One entry holds:

| Group | Fields |
|---|---|
| Procurement | item name (free text), storage location (free text), supplier (free text), purchase date, quantity, unit, unit price, total amount, invoice number, remarks |
| Receipt | `receiptStatus` (`pending`, `received`, `not_received`), received by, received at, receipt note |
| Movements | `dispatches[]` (date, quantity, Job Number, destination, remark, by), `returns[]` (date, quantity, location, by) |
| History | `activity[]`, an audit trail with entries `purchased`, `received`, `not_received`, `dispatch`, `return` |
| Totals | `totalDispatched`, `totalReturned`, `availableStock`, recalculated on every save as **purchased − dispatched + returned** |
| Ownership | department, created by (name, username, branch), active flag (deletes are soft) |

### Supporting lists (autocomplete only)

- **`Item`:** the item master, merged with about 40 predefined items. This list also feeds the Purchase KYC form's material dropdown.
- **`Supplier`:** the supplier master. It is separate from the Vendor/KYC register.
- **`StorageLocation`:** the location master, merged with 9 predefined branches (Delhi HO, Chennai, Mumbai, Jaipur, Ahmedabad, Pune, Hyderabad, Kolkata, Gurugram).

Adding an entry automatically adds any new item, supplier or location name to these lists.

## 2. Features (exist today)

- **Add Purchase:** item, location, supplier, date, quantity, unit, price, invoice. The total is calculated if not given.
- **Purchases list:** search; filters (location, supplier, stock status, creator, date range on purchase, dispatch or return date); sorting; pagination (20 per page); mobile cards. Entries awaiting receipt are highlighted.
- **Record view:** full details, receipt status and activity history, plus Receive, Dispatch, Return, Edit and Delete for whoever is allowed.
- **Receive:** mark an entry Received or Not Received, with a note.
- **Dispatch:** quantity, a required Job Number, a destination and an optional remark. It can't exceed the available stock.
- **Return:** quantity and location. It can't exceed the quantity currently out (dispatched minus returned).
- **Dashboard:** totals (purchase value; purchased, dispatched, returned and available quantities), pending receipts, low-stock (5 or fewer) and out-of-stock counts, top items, and an export.
- **Analytics:** spend by product and supplier, available stock, inventory value, and the low-stock list.
- **Notifications:** receipt requests, received / not received, dispatch and return.

## 3. Stock workflow (exists today)

```
Purchase Entry (pending) ─► Receipt confirmed ─► counts as stock ─► Dispatch (Job #) ─► Return
        │                         │
        │                         └─ "Not Received" ─► never counts; no way back
        └─ notification to the managers of that location
```

| Step | Who | What's saved | Effect on stock |
|---|---|---|---|
| 1. Create entry | Any Purchase-department user, Admin, Director | New `PurchaseEntry` with status `pending`, an activity line "purchased"; any new item, supplier or location names are added to the lists | `availableStock` is set to the quantity, but **pending entries are left out** of backend stock figures |
| 2. Receive / Not receive | The location manager whose **user `branch` matches** the entry's location (ignoring letter case), Admin, Director | Status, who and when, note, activity line | Received: the entry now counts as stock. Not Received: it never counts |
| 3. Dispatch | Same people, and only once received | A `dispatches[]` row with its Job Number, an activity line | Available stock goes down |
| 4. Return | Same people, and only once received | A `returns[]` row, an activity line | Available stock goes up, up to the quantity currently out |
| 5. Stock figures | API (`/inventory`, `/stats`) | Calculated on request from **received, active** entries, limited to the caller's location for location managers | Grouped **by item name**, summed across all locations |

### Existing safeguards

- No receipt by anyone other than the right location manager (or Admin/Director).
- No dispatch or return before receipt.
- No dispatch beyond the available stock.
- No return beyond the quantity out.
- A Job Number is required for every dispatch.
- An entry can only be received once.
- The totals are recalculated from the movement rows on every save.

## 4. Role and permission matrix (exists today)

| Action | Purchase Manager | Warehouse Manager | Branch Manager | Admin / Director | Other departments | Enforced in |
|---|---|---|---|---|---|---|
| Open the Purchase section | ✓ | ✓ | ✓ | ✓ (any department) | ✗ | Both. Backend checks the user's **department** (`allowDepartment('purchase')`); frontend checks the active department |
| View entries | All | **Own location only** | **Own location only** | All | ✗ | Backend (location filter; a single record outside it returns 403) |
| Create entries | ✓ | ✓ | ✓ | ✓ | ✗ | Backend: any Purchase-department user. Frontend: "Add Purchase" button |
| Add items, suppliers, locations | ✓ | ✓ | ✓ | ✓ | ✗ | Backend: any Purchase-department user |
| Receive / Not Received | ✗ | Own location | Own location | Any location | ✗ | Both (`canReceive`) |
| Dispatch / Return | ✗ | Own location, after receipt | Own location, after receipt | Any location, after receipt | ✗ | Both (`canManageStock`) |
| Stock figures and dashboard | All | Own location | Own location | All | ✗ | Backend |
| Edit an entry | Own entries | Own entries | Own entries | All | ✗ | Both (`canModifyEntry`) |
| Delete an entry (soft) | ✗ | ✗ | ✗ | ✓ | ✗ | Both (backend role check) |
| Notifications | Receipt, dispatch and return news on their own entries | Receipt requests for their location (see issue 1) | Same | ✓ | ✗ | Backend |

"Location" means the user's free-text `branch` field matched to the entry's free-text storage location. That match is the only thing assigning a manager to a location.

## 5. Frontend components and routes (exist today)

**Routes** in `src/App.jsx`, all guarded with `ProtectedRoute requiredDepartment="purchase"`:

| Route | Page |
|---|---|
| `/purchase/dashboard` | `PurchaseDashboard` |
| `/purchase/entries` | `PurchaseEntries` |
| `/purchase/analytics` | `PurchaseAnalytics` |
| `/purchase/orders` | Purchase Orders |
| `/purchase/rate-comparisons` | Rate Comparisons |
| `/purchase/vendors` | Vendors / KYC |

**Components** (`src/components/Purchase/`):

- `PurchaseTable.jsx`: the entries table.
- `PurchaseModal.jsx`: add and edit.
- `PurchaseDetailPanel.jsx`: record view and action gating.
- `ReceiveModal.jsx`: receive / not received.
- `PurchaseActionModal.jsx`: dispatch and return.
- `ExportModal.jsx`: export.

**Data and rules:**

- `src/context/PurchaseContext.jsx` and `purchaseAPI` in `src/services/api.js` handle the data.
- `src/config/purchase.js` mirrors the backend permission rules and the predefined lists.
- The navigation is in `src/components/Layout/Header.jsx`.
- Filtering, sorting and pagination happen in the browser, on up to 1,000 entries.

## 6. Backend APIs (exist today)

All under `/api/purchase`, gated by `protect` + `allowDepartment('purchase')` (backend `src/routes/purchaseRoutes.js`):

| Endpoint | Controller | Notes |
|---|---|---|
| `GET/POST /items`, `/suppliers`, `/locations` | `itemController`, `supplierController`, `storageLocationController` | Lists merged with the predefined values |
| `GET/POST /entries`, `GET/PUT/DELETE /entries/:id` | `purchaseController` | DELETE is Admin/Director only |
| `POST /entries/:id/receive`, `/dispatch`, `/return` | `purchaseController` | Rules live in `src/services/purchaseService.js` |
| `GET /inventory`, `GET /stats` | `purchaseController` | `buildInventorySummary` |
| Notifications | `notificationController` | Shared by all departments |

## 7. MongoDB collections (exist today)

- **Stock and masters:** `purchaseentries`, `items`, `suppliers`, `storagelocations`.
- **Notifications:** `notifications`.
- **Users:** `users` provides `branch` (the location assignment) and `department`.
- **Purchase Orders are not linked to stock.** `purchaseorders` is deliberately separate from entries.

## 8. How stock is calculated (exists today)

- **Per entry:** `availableStock = quantityPurchased − sum of dispatches + sum of returns`, saved on each update.
- **Stock and dashboard:** totals across *received*, active entries, grouped by item name, with the list of locations attached.
- **Low stock:** 5 or fewer units, whatever the unit.

## 9. Current issues and limitations

1. **Notifications reach the wrong people.**
   - Messages to the entry's creator (received, dispatch, return) don't set a role, so they default to "all". Every Purchase-department user and the Director sees them.
   - Receipt requests are addressed to one manager but also carry their role, so every Warehouse or Branch Manager sees every location's requests.
   - Read status is one flag per notification, so the first person to open it marks it read for everyone.
2. **Simultaneous dispatches can overdraw stock.** The check-then-save has no concurrency guard. Two dispatches at the same moment can both pass the check, and the stored totals can then disagree with the dispatch rows. *(Found by reading the code; not reproduced.)*
3. **Editing after receipt isn't controlled.** The creator can:
   - lower the quantity below what's already dispatched, making stock negative;
   - change the location after receipt, moving stock without any receipt and switching which manager controls it.

   Neither change is recorded in the activity history (the `updated` activity type is never used).
4. **"Not Received" is final.** There's no re-delivery, re-open or partial receipt.
5. **Identity is free text.**
   - Items are grouped by exact name, so "Box" and "box " count separately. The `item` link field exists but is never set.
   - Locations and manager assignment are plain strings, so a typo in a user's `branch` silently removes their access.
6. **No transfers between locations.** A dispatch to another branch is treated as stock leaving; the receiving branch never gains it.
7. **Stock is tracked per batch.** Each dispatch must name a specific purchase entry. The API has no per-location, per-item balance; the summary only lists which locations an item is at.
8. **Totals disagree between pages.** Analytics' "available stock" and "inventory value" include pending and not-received entries; the Dashboard counts received ones only. The table's "Avail." column also shows the full quantity for pending entries.
9. **Returns float free.** They aren't tied to a particular dispatch or Job Number, and the return location is free text.
10. **The 1,000-entry limit.** The list is fetched once with a 1,000-entry limit and filtered in the browser.
11. **Nothing connects the purchase workflow end to end.** There is no "Purchase Order → delivery" link, and suppliers aren't linked to the KYC-verified vendor register.
12. **Soft delete removes stock silently.** Deleting an entry that has stock drops it from every total with no stock movement recorded.
13. **Low-stock threshold is fixed** at 5 units for every item and unit.

---

## 10. Recommended Warehouse Department responsibilities (future)

- Confirming receipt of incoming purchases, adding partial receipt and re-delivery later.
- Stock by location and by item: available, incoming (pending receipt) and outgoing.
- Dispatch against a Job Number, and returns.
- Later: transfers between locations and stock adjustments (damage, loss, count corrections).
- A movement history (who moved what, where, when).
- Pending-receipt and incoming-stock alerts.
- Warehouse dashboards.

## 11. What stays in Purchase (future)

- Recording purchases (item, supplier, price, invoice, quantity, destination location).
- Purchase Orders, Rate Comparisons, Vendors/KYC.
- Item and supplier masters.
- Spend and supplier analytics.
- A read-only view of receipt status and stock.

## 12. What moves to Warehouse (future)

| Stays in Purchase | Moves to Warehouse | Shared (one copy) |
|---|---|---|
| Recording purchases | Confirming receipt | Purchase entries (one record per purchase, never copied) |
| Purchase Orders, Rate Comparisons, Vendors/KYC | Dispatch (Job #), returns, later transfers and adjustments | Item master, location master |
| Spend and supplier analytics | Stock by location and item | Notifications collection |
| Read-only view of receipt status and stock | Movement history and warehouse dashboards | Users (with a new `warehouse` department) |
| | Pending-receipt and incoming-stock alerts | |

## 13. Integration architecture (recommended)

- **One source of truth.** Purchase creates the purchase entry, which *is* the incoming-stock record. Warehouse acts on that same record (receive, dispatch, return) through its own API and screens. Nothing is copied, so stock can't be duplicated, and the Purchase pages keep working on the same data.
- **Stage it:**
  1. Add the `warehouse` department and decide the roles.
  2. Build the Warehouse screens and API over the existing records, gated by the Warehouse department and location.
  3. Move the Receive, Dispatch and Return actions from the Purchase screens to Warehouse; Purchase keeps a read-only view.
  4. Then add a stock-movement history collection (in, out, return, transfer, adjustment) with per-location balances updated in a single safe write. Fill it once from the existing entries' receipts, dispatches and returns.
- **Fix as part of it:** issues 1–3 and 8 above; link entries to Item and Location records; assign managers to a location record rather than a branch string.

## 14. Risks and required changes to existing permissions

- **Department lists are hard-coded in several places.** Each needs `warehouse` added:
  - **Backend user departments:** `DEPARTMENTS` in `src/utils/department.js`.
  - **Model enums:** `PurchaseEntry`, `Item`, `Supplier` and `StorageLocation` allow only `relocation`, `hr` and `purchase`. `Notification` doesn't include `warehouse`.
  - **Frontend:** `src/config/departments.js` and the department switcher (`DepartmentContext`).
- **Warehouse and Branch Managers currently belong to Purchase.** If they move to Warehouse:
  - they lose `/api/purchase` access, since the check is by department;
  - they gain or lose these through the "is a Purchase user" check (`isPurchaseUser`): viewing the vendor register and Purchase KYC, viewing Purchase Orders, and **creating Rate Comparisons**, which they can do today;
  - their existing user records need their department changed;
  - a decision is needed on whether Branch Manager belongs to Warehouse.
- **Purchase staff would lose actions.** Moving Receive, Dispatch and Return out of Purchase takes those actions from Warehouse and Branch Managers' current screens. Admin and Director keep everything through their cross-department access.
- **Notification targeting:** today's role-wide delivery would extend to the new department unless issue 1 is fixed first.
- **Purchase Manager rights:** today they can create entries for any location but can't receive them. That separation should be kept.
