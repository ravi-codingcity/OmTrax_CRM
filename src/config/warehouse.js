// Warehouse Department frontend helpers. The backend (warehouseService) is the
// enforcement point; these only shape the UI.
import { isAdminLevel } from './departments';

export { formatQuantity } from './purchase';
export { receiptStatusMeta } from './purchase';

export const WAREHOUSE_ROLES = ['warehouse_manager', 'branch_manager'];

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

export const isWarehouseStaff = (user) => user?.department === 'warehouse' && WAREHOUSE_ROLES.includes(user?.role);

// Warehouse users act on the storage location named in their Branch; Admin and
// Director act on every location.
export const canActAtLocation = (user, locationName) => {
  if (!user || !norm(locationName)) return false;
  if (isAdminLevel(user)) return true;
  return isWarehouseStaff(user) && !!norm(user.branch) && norm(user.branch) === norm(locationName);
};

// Stock level colour-coding for one stock line
export const stockStatus = (available) => {
  if (available <= 0) return { label: 'Out of Stock', text: 'text-red-600', badge: 'bg-red-100 text-red-700' };
  if (available <= 5) return { label: 'Low Stock', text: 'text-amber-600', badge: 'bg-amber-100 text-amber-700' };
  return { label: 'In Stock', text: 'text-green-600', badge: 'bg-green-100 text-green-700' };
};

export const MOVEMENT_TYPES = [
  { value: 'receipt', label: 'Receipt' },
  { value: 'dispatch', label: 'Dispatch' },
  { value: 'return', label: 'Return' },
  { value: 'adjustment', label: 'Adjustment' },
];

export const movementMeta = (m) => {
  if (m?.type === 'adjustment') {
    return m.direction === 'in'
      ? { label: 'Adjustment +', badge: 'bg-violet-100 text-violet-700', sign: '+', qty: 'text-violet-700' }
      : { label: 'Adjustment −', badge: 'bg-violet-100 text-violet-700', sign: '−', qty: 'text-violet-700' };
  }
  return ({
    receipt: { label: 'Receipt', badge: 'bg-green-100 text-green-700', sign: '+', qty: 'text-green-700' },
    dispatch: { label: 'Dispatch', badge: 'bg-blue-100 text-blue-700', sign: '−', qty: 'text-blue-700' },
    return: { label: 'Return', badge: 'bg-amber-100 text-amber-700', sign: '+', qty: 'text-amber-700' },
  }[m?.type] || { label: m?.type || '—', badge: 'bg-gray-100 text-gray-700', sign: '', qty: 'text-gray-700' });
};

// Quantities in the Warehouse are kept to 3 decimals
export const qty = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });

export const fmtDate = (d) => {
  if (!d) return '—';
  const x = new Date(d);
  return isNaN(x.getTime()) ? '—' : `${String(x.getDate()).padStart(2, '0')}-${String(x.getMonth() + 1).padStart(2, '0')}-${x.getFullYear()}`;
};

export const fmtDateTime = (d) => {
  if (!d) return '—';
  const x = new Date(d);
  return isNaN(x.getTime()) ? '—' : x.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const todayInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// One id per opened form, so a double-click or a retried request cannot
// record the same receipt / dispatch / return twice (the backend refuses a
// repeated id).
export const newRequestId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

export const apiError = (err, fallback) =>
  err?.response?.data?.message || err?.response?.data?.errors?.[0]?.msg || fallback;
