// The Budgeted Cost Sheet's fixed structure — the printed OM TRAX form's
// sections (A)–(H) and their lines. Must match the backend's
// src/constants/costSheet.js (same keys, same order); the server re-checks
// every save and works out the stored totals itself.

export const COST_SECTIONS = [
  { key: 'A', title: 'Outsource Vendor Cost', measure: null, lines: [
    { key: 'outsourceVendorCost', label: 'Outsource Vendor Cost' },
  ] },
  { key: 'B', title: 'Insurance Premium', measure: null, lines: [
    { key: 'insurancePremium', label: 'Insurance Premium' },
  ] },
  { key: 'C', title: 'Transport Charges', measure: 'Vehicle Type', lines: [
    { key: 'materialDropping', label: 'Material Dropping / Pick-up / Retrieval Charges / Vendor' },
    { key: 'localTransport', label: 'Local Transport' },
    { key: 'domesticTransport', label: 'Domestic Transport (Full Load / Part Load)' },
    { key: 'carTransport', label: 'Car Transport' },
  ] },
  { key: 'D', title: 'Packing Material Cost', measure: 'Quantity', lines: [
    { key: 'softPacking', label: 'Soft Packing Material' },
    { key: 'woodenCrates', label: 'Wooden Crates / Plywood Boxes' },
    { key: 'alliedMaterial', label: 'Allied Material' },
  ] },
  { key: 'E', title: 'Manpower Charges', measure: 'Nos.', lines: [
    { key: 'companyLabour', label: 'Company Labour / Packer' },
    { key: 'outsourceLabour', label: 'Outsource Labour / Packer' },
    { key: 'heavyLabour', label: 'Heavy Labour' },
  ] },
  { key: 'F', title: 'Handling Charges', measure: 'Day', lines: [
    { key: 'forkLift', label: 'Fork Lift Charges' },
    { key: 'crane', label: 'Crane Charges' },
  ] },
  { key: 'G', title: 'Destination Services', measure: null, lines: [
    { key: 'escort', label: 'Escort Charges' },
    { key: 'loadingUnloading', label: 'Loading / Unloading / Placement & Removal of Debris' },
  ] },
  { key: 'H', title: 'Miscellaneous Charges', measure: null, lines: [
    { key: 'electricianPlumber', label: 'Electrician / Plumber Charges' },
    { key: 'octroi', label: 'Octroi Charges' },
    { key: 'storage', label: 'Storage Charges / Second Handling Charges' },
  ] },
];

export const COST_LINES = COST_SECTIONS.flatMap((s) => s.lines.map((l, i) => ({
  ...l, section: s.key, measure: s.measure, letter: String.fromCharCode(97 + i), single: s.lines.length === 1,
})));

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

/** Total Cost, Total Actual Cost and Total Savings (= Total Cost − Total Actual Cost). */
export const costTotals = (lines = []) => {
  const totalCost = round2(lines.reduce((s, l) => s + amountOf(l.cost), 0));
  const totalActualCost = round2(lines.reduce((s, l) => s + amountOf(l.actualCost), 0));
  return { totalCost, totalActualCost, totalSavings: round2(totalCost - totalActualCost) };
};

export const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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

/** What the form sends to the server. */
export const formToPayload = (form) => ({
  ...form,
  liftAvailable: form.liftAvailable || null,
  liftArrangement: form.liftArrangement || null,
  lines: form.lines.map((l) => ({ ...l })),
});

/** First problem in the form, checked as the server will (or '' when fine). */
export const costSheetProblem = (form) => {
  const label = Object.fromEntries(COST_LINES.map((l) => [l.key, l.label]));
  const checkAmount = (v, name) => {
    if (String(v ?? '').trim() === '') return '';
    const n = Number(String(v).replace(/,/g, ''));
    if (!Number.isFinite(n)) return `${name}: enter a number`;
    if (n < 0) return `${name} cannot be negative`;
    if (n > MAX_AMOUNT) return `${name} is too large`;
    return '';
  };
  for (const l of form.lines) {
    const p = checkAmount(l.cost, `${label[l.key]}: Cost`) || checkAmount(l.actualCost, `${label[l.key]}: Actual Cost`);
    if (p) return p;
  }
  return checkAmount(form.revenueAmount, 'Revenue');
};
