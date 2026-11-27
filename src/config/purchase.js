// Purchase module frontend constants (mirrors backend master data as a fallback;
// the /purchase/items endpoint also returns the authoritative lists).

export const UNITS = ['Piece', 'Box', 'Kg', 'Gram', 'Litre', 'Metre', 'Roll', 'Packet', 'Set', 'Dozen', 'Bundle', 'Pair'];

// Predefined branches / warehouses. Used everywhere a Branch or Location is
// selected (storage location AND dispatch destination). Users may add new ones,
// which are saved to the master and appear in future suggestions — no code change.
export const STORAGE_LOCATIONS = [
  'Delhi HO',
  'Chennai',
  'Mumbai',
  'Jaipur',
  'Ahmedabad',
  'Pune',
  'Hyderabad',
  'Kolkata',
  'Gurugram',
];

// Units that read the same in singular and plural (mass / measure)
const NO_PLURAL = ['kg', 'gram', 'litre', 'liter'];

const pluralize = (unit, qty) => {
  if (!unit) return '';
  if (Number(qty) === 1 || NO_PLURAL.includes(unit.toLowerCase())) return unit;
  if (/(?:s|x|ch|sh)$/i.test(unit)) return `${unit}es`; // Box -> Boxes
  return `${unit}s`;                                    // Piece -> Pieces, Roll -> Rolls
};

// "1,500 Kg", "200 Pieces", "50 Boxes" — quantity merged with its unit
export const formatQuantity = (qty, unit) => {
  const n = Number(qty || 0);
  const value = n.toLocaleString('en-IN');
  return unit ? `${value} ${pluralize(unit, n)}` : value;
};

// Username of the user who created a record (falls back to name for older rows)
export const createdByLabel = (entry) =>
  entry?.createdByUsername || entry?.createdBy?.username || entry?.createdByName || '—';

// Creator's full name and branch/location (populated createdBy is the fallback)
export const creatorName = (entry) =>
  entry?.createdByName || entry?.createdBy?.name || '—';

export const creatorBranch = (entry) =>
  entry?.createdByBranch || entry?.createdBy?.branch || '';

// Roles that belong to the Purchase department
export const PURCHASE_ROLES = ['purchase_manager'];

export const isPurchaseManager = (user) => user?.role === 'purchase_manager';
export const isPurchaseStaff = (user) => PURCHASE_ROLES.includes(user?.role);
export const isCrmAdmin = (user) => ['admin', 'director'].includes(user?.role);
// Purchase staff can create entries; only the CRM Admin can delete.
export const canManagePurchase = (user) => isPurchaseStaff(user) || isCrmAdmin(user);

// Write access to a specific record (mirrors the backend rule):
//  - CRM Admin can modify anything
//  - other Purchase staff may only modify records they personally created.
export const canModifyEntry = (user, entry) => {
  if (isCrmAdmin(user)) return true;
  if (!isPurchaseStaff(user)) return false;
  const owner = entry?.createdBy?._id || entry?.createdBy;
  const me = user?._id || user?.id;
  return !!owner && !!me && String(owner) === String(me);
};

// Once the Warehouse has acted on a purchase, its material, quantity, unit and
// location are fixed (mirrors warehouseHasActed in the backend).
export const warehouseHasActed = (entry) =>
  (entry?.quantityReceived || 0) > 0 ||
  ['received', 'partially_received', 'not_received'].includes(entry?.receiptStatus);

// Deleting is refused once stock has been received against the purchase
export const canDeleteEntry = (entry) => !warehouseHasActed(entry) || entry?.receiptStatus === 'not_received';

export const roleTitle = (role) =>
  ({
    admin: 'CRM Admin',
    director: 'Director',
    purchase_manager: 'Purchase Manager',
    branch_manager: 'Branch Manager',
    warehouse_manager: 'Warehouse Manager',
  }[role] || role);

// ---- Warehouse receipt status (read-only in Purchase) ----

export const RECEIPT_STATUSES = ['pending', 'partially_received', 'received', 'not_received'];

export const receiptStatusMeta = (status) =>
  ({
    received: { label: 'Received', badge: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
    partially_received: { label: 'Partly Received', badge: 'bg-sky-100 text-sky-700', dot: 'bg-sky-500' },
    not_received: { label: 'Not Received', badge: 'bg-red-100 text-red-700', dot: 'bg-red-500' },
    pending: { label: 'Awaiting Receipt', badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' },
  }[status] || { label: 'Awaiting Receipt', badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' });

// How much of a purchase the Warehouse has confirmed, e.g. "60 / 100"
export const receivedLabel = (entry) => {
  const got = entry?.quantityReceived;
  if (got === undefined || got === null) return entry?.receiptStatus === 'received' ? `${entry.quantityPurchased ?? 0}` : '0';
  return `${Number(got).toLocaleString('en-IN')}`;
};
