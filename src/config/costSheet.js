// The Budgeted Cost Sheet's fixed structure — the printed OM TRAX form's
// sections as since extended, (A)–(I), and their lines. Must match the
// backend's src/constants/costSheet.js (same keys, same order); the server
// re-checks every save, decides who may change what, and works out the stored
// totals itself.
//
// A `retired` line (Octroi Charges, the single Branch Cost amount) is no longer
// on the form: it shows only on a sheet that already holds something on it, so
// no recorded amount is lost.
//
// Which lines a sheet has follows who the job is allotted to: a job allotted
// to a Vendor has only the Outsource Vendor Cost and Insurance Premium; a
// Branch job (and a job saved before allocation existed) has every line. Lines
// that do not apply are not shown, counted, sent or printed.
import { isAdminLevel } from './departments';
import { isCoordinationUser } from './jobs';

export const COST_SECTIONS = [
  { key: 'A', title: 'Outsource Vendor Cost', measure: null, lines: [
    { key: 'outsourceVendorCost', label: 'Outsource Vendor Cost' },
  ] },
  { key: 'B', title: 'Insurance Premium', measure: null, lines: [
    { key: 'insurancePremium', label: 'Insurance Premium' },
  ] },
  // A heading over its four rows, with no amount of its own (`subtotal: false`)
  { key: 'C', title: 'Branch Cost', measure: null, subtotal: false, lines: [
    { key: 'branchCost', label: 'Branch Cost', retired: true },
    { key: 'packingMaterialCost', label: 'Packing Material Cost' },
    { key: 'localTransportationCost', label: 'Local Transportation Cost' },
    { key: 'shuttleCost', label: 'Shuttle Cost' },
    { key: 'domesticCost', label: 'Domestic Cost' },
  ] },
  { key: 'D', title: 'Transport Charges', measure: 'Vehicle Type', lines: [
    { key: 'materialDropping', label: 'Material Dropping / Pick-up / Retrieval Charges / Vendor' },
    { key: 'localTransport', label: 'Local Transport' },
    { key: 'domesticTransport', label: 'Domestic Transport (Full Load / Part Load)' },
    { key: 'carTransport', label: 'Car Transport' },
  ] },
  { key: 'E', title: 'Packing Material', measure: 'Quantity', lines: [
    { key: 'softPacking', label: 'Soft Packing Material' },
    { key: 'woodenCrates', label: 'Wooden Crates / Plywood Boxes' },
    { key: 'alliedMaterial', label: 'Allied Material' },
  ] },
  { key: 'F', title: 'Manpower Charges', measure: 'Nos.', lines: [
    { key: 'companyLabour', label: 'Company Labour / Packer' },
    { key: 'outsourceLabour', label: 'Outsource Labour / Packer' },
    { key: 'heavyLabour', label: 'Heavy Labour' },
  ] },
  { key: 'G', title: 'Handling Charges', measure: 'Day', lines: [
    { key: 'forkLift', label: 'Fork Lift Charges' },
    { key: 'crane', label: 'Crane Charges' },
  ] },
  { key: 'H', title: 'Destination Services', measure: null, lines: [
    { key: 'escort', label: 'Escort Charges' },
    { key: 'loadingUnloading', label: 'Loading / Unloading / Placement & Removal of Debris' },
    { key: 'destinationShuttle', label: 'Shuttle Cost' },
  ] },
  { key: 'I', title: 'Miscellaneous Charges', measure: null, lines: [
    { key: 'electricianPlumber', label: 'Electrician / Plumber Charges' },
    { key: 'octroi', label: 'Octroi Charges', retired: true },
    { key: 'storage', label: 'Storage Charges / Second Handling Charges' },
    { key: 'otherExpense', label: 'Other Expense' },
  ] },
];

// --- Allocation: who the job is allotted to -----------------------------------------

export const ALLOCATION_TYPES = [
  { value: 'branch', label: 'Branch' },
  { value: 'vendor', label: 'Vendor' },
];
export const VENDOR_LINE_KEYS = ['outsourceVendorCost', 'insurancePremium'];
export const lineApplies = (key, allocationType) => allocationType !== 'vendor' || VENDOR_LINE_KEYS.includes(key);
/** The job's allocation type ('branch' | 'vendor'), or null on an older job without one. */
export const allocationTypeOf = (job) => (['branch', 'vendor'].includes(job?.allocation?.type) ? job.allocation.type : null);
/** "Branch · Pune" / "Vendor · XYZ Packers", or '' when the job has none. */
export const allocationLabel = (allocation) => {
  const type = ALLOCATION_TYPES.find((t) => t.value === allocation?.type);
  if (!type) return '';
  const name = allocation.type === 'vendor' ? allocation.vendorName : allocation.branchName;
  return name ? `${type.label} · ${name}` : type.label;
};

export const COST_LINES = COST_SECTIONS.flatMap((s) => s.lines.map((l) => ({ ...l, retired: !!l.retired, section: s.key, measure: s.measure })));

const filled = (v) => v !== null && v !== undefined && String(v).trim() !== '';
/** Does a line (saved or in the form) hold anything? */
export const lineHasData = (l = {}) => filled(l.details) || filled(l.measure) || filled(l.cost) || filled(l.actualCost);

/**
 * The sections as they appear on one sheet of a job with this allocation:
 * the lines that apply, plus a retired line only when the saved sheet holds
 * something on it. Sections are lettered (A), (B)… and lines (a), (b)…
 * within their section; a one-line section is `single`.
 */
export const sectionsFor = (sheet, allocationType = null) => {
  const saved = new Map((sheet?.lines || []).map((l) => [l.key, l]));
  return COST_SECTIONS.map((s) => {
    const lines = s.lines
      .filter((l) => lineApplies(l.key, allocationType) && (!l.retired || lineHasData(saved.get(l.key))))
      .map((l, i) => ({ ...l, retired: !!l.retired, section: s.key, measure: s.measure, letter: String.fromCharCode(97 + i) }));
    return { ...s, lines: lines.map((l) => ({ ...l, single: lines.length === 1 })) };
  }).filter((s) => s.lines.length)
    .map((s, i) => ({ ...s, key: String.fromCharCode(65 + i), lines: s.lines.map((l) => ({ ...l, section: String.fromCharCode(65 + i) })) }));
};

/** The keys of the lines a sheet shows (and counts), from sectionsFor. */
export const visibleKeys = (sections) => new Set(sections.flatMap((s) => s.lines.map((l) => l.key)));

export const TEXT_LIMITS = {
  salesPerson: 150, operationPerson: 150, companyName: 150, volume: 60, quotationNumber: 60,
  originFloor: 200, destinationFloor: 200, outsourceVendorName: 150, revenueDetails: 1000,
  details: 200, measure: 60,
};
export const MAX_AMOUNT = 999999999.99;

// Same rounding as the server, so the form, the saved sheet and the PDF agree
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const amountOf = (v) => {
  if (v === null || v === undefined || String(v).trim() === '') return 0;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/**
 * Total Estimated Cost, Total Actual Cost and Total Savings
 * (= Total Estimated Cost − Total Actual Cost). A line's `cost` is its
 * Estimated Cost; the names match what the server stores.
 */
export const costTotals = (lines = []) => {
  const totalCost = round2(lines.reduce((s, l) => s + amountOf(l.cost), 0));
  const totalActualCost = round2(lines.reduce((s, l) => s + amountOf(l.actualCost), 0));
  return { totalCost, totalActualCost, totalSavings: round2(totalCost - totalActualCost) };
};

export const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// --- Stages and who may do what ------------------------------------------------

// Where the sheet stands. Sheets saved before the stages existed have none
// and are still with Co-ordination.
export const stageOf = (sheet) => (['estimate', 'actual', 'completed'].includes(sheet?.stage) ? sheet.stage : 'estimate');
export const STAGE_META = {
  estimate: { label: 'With Co-ordination', hint: 'Estimated Cost being entered', badge: 'bg-blue-100 text-blue-800' },
  actual: { label: 'With Operations', hint: 'Actual Cost being entered', badge: 'bg-amber-100 text-amber-800' },
  completed: { label: 'Completed', hint: 'Estimated and Actual Cost submitted', badge: 'bg-green-100 text-green-800' },
};

/**
 * Rights for a sheet not saved yet (the New Job form). The server sends the
 * rights with every saved sheet and checks every save itself.
 */
export const newSheetAccess = (user) => {
  const admin = isAdminLevel(user);
  const coordination = isCoordinationUser(user);
  return {
    stage: 'estimate', view: admin || coordination, viewRevenue: admin,
    editEstimate: admin || coordination, editActual: admin, editRevenue: admin,
    create: admin || coordination, submitEstimate: admin || coordination, submitActual: false,
  };
};
export const canEditAny = (access) => !!(access?.editEstimate || access?.editActual || access?.editRevenue);

// --- Form state ---------------------------------------------------------------------

const str = (v) => (v === null || v === undefined ? '' : String(v));

/**
 * Form state from a saved sheet (or a blank one). Origin / Destination with
 * Floor start from the job's origin and destination until someone types.
 */
export const sheetToForm = (sheet, job = {}) => {
  const byKey = new Map((sheet?.lines || []).map((l) => [l.key, l]));
  return {
    salesPerson: str(sheet?.salesPerson),
    operationPerson: str(sheet?.operationPerson),
    companyName: str(sheet?.companyName),
    volume: str(sheet?.volume),
    quotationNumber: str(sheet?.quotationNumber),
    originFloor: sheet ? str(sheet.originFloor) : str(job.origin),
    destinationFloor: sheet ? str(sheet.destinationFloor) : str(job.destination),
    liftAvailable: sheet?.liftAvailable || '',
    liftArrangement: sheet?.liftArrangement || '',
    outsourceVendorName: str(sheet?.outsourceVendorName),
    revenueAmount: str(sheet?.revenueAmount),
    revenueDetails: str(sheet?.revenueDetails),
    lines: COST_LINES.map((def) => {
      const l = byKey.get(def.key) || {};
      return { key: def.key, details: str(l.details), measure: str(l.measure), cost: str(l.cost), actualCost: str(l.actualCost) };
    }),
  };
};

const INFO_FIELDS = ['salesPerson', 'operationPerson', 'companyName', 'volume', 'quotationNumber',
  'originFloor', 'destinationFloor', 'outsourceVendorName'];

/**
 * What the form sends: only the parts this user may change (the server
 * refuses a change to anything else, and keeps what is left out).
 */
export const formToPayload = (form, access, allocationType = null) => {
  const out = {};
  if (access.editEstimate) {
    for (const f of INFO_FIELDS) out[f] = form[f];
    out.liftAvailable = form.liftAvailable || null;
    out.liftArrangement = form.liftArrangement || null;
  }
  if (access.editRevenue) {
    out.revenueAmount = form.revenueAmount;
    out.revenueDetails = form.revenueDetails;
  }
  if (access.editEstimate || access.editActual) {
    out.lines = form.lines.filter((l) => lineApplies(l.key, allocationType)).map((l) => ({
      key: l.key,
      ...(access.editEstimate ? { details: l.details, measure: l.measure, cost: l.cost } : {}),
      ...(access.editActual ? { actualCost: l.actualCost } : {}),
    }));
  }
  return out;
};

/** First problem in what this user may change, checked as the server will (or ''). */
export const costSheetProblem = (form, access, allocationType = null) => {
  const label = Object.fromEntries(COST_LINES.map((l) => [l.key, l.label]));
  const checkAmount = (v, name) => {
    if (String(v ?? '').trim() === '') return '';
    const n = Number(String(v).replace(/,/g, ''));
    if (!Number.isFinite(n)) return `${name}: enter a number`;
    if (n < 0) return `${name} cannot be negative`;
    if (n > MAX_AMOUNT) return `${name} is too large`;
    return '';
  };
  for (const l of form.lines.filter((x) => lineApplies(x.key, allocationType))) {
    const p = (access.editEstimate ? checkAmount(l.cost, `${label[l.key]}: Estimated Cost`) : '')
      || (access.editActual ? checkAmount(l.actualCost, `${label[l.key]}: Actual Cost`) : '');
    if (p) return p;
  }
  return access.editRevenue ? checkAmount(form.revenueAmount, 'Revenue') : '';
};

/** Why a stage cannot be submitted yet (or ''), checked as the server will. */
export const submitProblem = (form, stage, allocationType = null) => {
  const lines = form.lines.filter((l) => lineApplies(l.key, allocationType));
  if (stage === 'estimate' && !lines.some((l) => filled(l.cost))) return 'Enter at least one Estimated Cost before submitting to Operations';
  if (stage === 'actual' && !lines.some((l) => filled(l.actualCost))) return 'Enter at least one Actual Cost before submitting';
  return '';
};
