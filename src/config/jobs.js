// Job Profiles and MIR sheets — frontend helpers. The backend (department.js,
// mirService) is the enforcement point; these only shape the UI.
import { isAdminLevel } from './departments';

export const JOB_VIEW_DEPARTMENTS = ['coordination', 'purchase', 'warehouse', 'finance'];
export const isCoordinationUser = (user) =>
  user?.department === 'coordination' && ['coordination_manager', 'coordination_executive'].includes(user?.role);
export const canCreateJobs = (user) => isAdminLevel(user) || isCoordinationUser(user);
// MIR sheets are raised by the Warehouse (for its own location) and administrators
export const canCreateMir = (user) => isAdminLevel(user)
  || (user?.department === 'warehouse' && ['warehouse_manager', 'branch_manager'].includes(user?.role));
export const JOB_EDIT_DAYS = 7;

// Job Numbers are typed by Co-ordination. Same rules as the server (mirService
// readJobNumber): letters and digits, with - / _ . and single spaces between.
export const JOB_NUMBER_MAX = 50;
const JOB_NUMBER_RX = /^[A-Za-z0-9](?:[A-Za-z0-9\-/_. ]*[A-Za-z0-9])?$/;
export const cleanJobNumber = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
export const jobNumberProblem = (v) => {
  const n = cleanJobNumber(v);
  if (!n) return 'Job Number is required';
  if (n.length > JOB_NUMBER_MAX) return `Job Number must be ${JOB_NUMBER_MAX} characters or fewer`;
  if (!JOB_NUMBER_RX.test(n)) return 'Job Number may use letters, numbers, spaces and - / _ . and must start and end with a letter or number';
  return '';
};

export const mirStatusMeta = (status) => ({
  pending: { label: 'Pending', badge: 'bg-amber-100 text-amber-800' },
  partially_dispatched: { label: 'Partly Dispatched', badge: 'bg-sky-100 text-sky-800' },
  dispatched: { label: 'Dispatched', badge: 'bg-green-100 text-green-800' },
  partially_confirmed: { label: 'Partly Confirmed', badge: 'bg-sky-100 text-sky-800' },
  confirmed: { label: 'Confirmed', badge: 'bg-green-100 text-green-800' },
}[status] || { label: status || '—', badge: 'bg-gray-100 text-gray-700' });

export const mirTypeMeta = (type) => (type === 'return'
  ? { label: 'Return MIR', badge: 'bg-violet-100 text-violet-800' }
  : { label: 'Dispatch MIR', badge: 'bg-blue-100 text-blue-800' });

export const OPEN_STATUSES = ['pending', 'partially_dispatched', 'partially_confirmed'];

export const num = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });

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

// One id per opened form, so a double-click or retry cannot record it twice
export const newRequestId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

export const apiError = (err, fallback) => err?.response?.data?.message || fallback;
