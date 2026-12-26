import { COST_SECTIONS, COST_LINES, TEXT_LIMITS, costTotals, rupees } from '../../config/costSheet';
import { fmtDate } from '../../config/jobs';
import { inputCls, labelCls } from '../Warehouse/WarehouseUI';

const amountCls = `${inputCls} text-right tabular-nums`;
// Particulars · Details · (Vehicle Type / Quantity / Nos. / Day) · Cost · Actual Cost
const GRID = 'md:grid md:grid-cols-[minmax(0,2.3fr)_minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-2 md:items-center';

const Choice = ({ name, value, options, onChange, disabled, label }) => (
  <div>
    <p className={labelCls}>{label}</p>
    <div role="radiogroup" aria-label={label} className="flex gap-1.5">
      {options.map(([v, text]) => (
        <label key={v} className={`flex-1 text-center px-2 py-1.5 text-sm rounded-md border cursor-pointer select-none ${value === v ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'} ${disabled ? 'opacity-60 cursor-default' : ''}`}>
          <input type="radio" name={name} value={v} checked={value === v} disabled={disabled} className="sr-only"
            onChange={() => onChange(v)} onClick={() => value === v && onChange('')} />
          {text}
        </label>
      ))}
    </div>
  </div>
);

const Text = ({ id, label, value, onChange, max, disabled, placeholder }) => (
  <div>
    <label className={labelCls} htmlFor={id}>{label}</label>
    <input id={id} value={value} maxLength={max} disabled={disabled} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={inputCls} />
  </div>
);

const Fixed = ({ label, value, mono }) => (
  <div>
    <p className={labelCls}>{label}</p>
    <p className={`text-sm text-gray-800 py-1.5 px-2.5 bg-gray-50 border border-gray-200 rounded-md break-all ${mono ? 'font-mono' : ''}`}>{value || '—'}</p>
  </div>
);

const Amount = ({ id, label, value, onChange, disabled }) => (
  <div>
    <label className={`${labelCls} md:sr-only`} htmlFor={id}>{label}</label>
    <input id={id} type="number" inputMode="decimal" min="0" step="0.01" value={value} disabled={disabled}
      onChange={(e) => onChange(e.target.value)} className={amountCls} placeholder="0.00" />
  </div>
);

// One cost line: details, the section's extra column, Cost and Actual Cost
const LineFields = ({ def, line, set, disabled }) => (
  <>
    <div className="mt-1.5 md:mt-0">
      <label className={`${labelCls} md:sr-only`} htmlFor={`cs-${def.key}-details`}>Details</label>
      <input id={`cs-${def.key}-details`} value={line.details} maxLength={TEXT_LIMITS.details} disabled={disabled}
        onChange={(e) => set('details', e.target.value)} className={inputCls} placeholder="Vendor / details" />
    </div>
    <div className={`grid ${def.measure ? 'grid-cols-3' : 'grid-cols-2'} gap-2 mt-1.5 md:contents`}>
      {def.measure ? (
        <div>
          <label className={`${labelCls} md:sr-only`} htmlFor={`cs-${def.key}-measure`}>{def.measure}</label>
          <input id={`cs-${def.key}-measure`} value={line.measure} maxLength={TEXT_LIMITS.measure} disabled={disabled}
            inputMode={def.measure === 'Nos.' || def.measure === 'Day' ? 'decimal' : 'text'}
            onChange={(e) => set('measure', e.target.value)} className={inputCls} />
        </div>
      ) : <span className="hidden md:block" />}
      <Amount id={`cs-${def.key}-cost`} label="Cost" value={line.cost} onChange={(v) => set('cost', v)} disabled={disabled} />
      <Amount id={`cs-${def.key}-actual`} label="Actual Cost" value={line.actualCost} onChange={(v) => set('actualCost', v)} disabled={disabled} />
    </div>
  </>
);

/**
 * The Budgeted Cost Sheet, laid out like the printed form: job details, the
 * (A)–(H) cost table with Cost and Actual Cost for every line, the totals
 * (worked out as you type) and Revenue. Controlled: `form` / `setForm`.
 */
const CostSheetForm = ({ form, setForm, job = {}, sheetDate = null, disabled = false }) => {
  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const setLine = (key, k, v) => setForm((p) => ({ ...p, lines: p.lines.map((l) => (l.key === key ? { ...l, [k]: v } : l)) }));
  const lineOf = (key) => form.lines.find((l) => l.key === key);
  const totals = costTotals(form.lines);
  const t = (id, label, max, placeholder) => (
    <Text id={`cs-${id}`} label={label} value={form[id]} max={max ?? TEXT_LIMITS[id]} disabled={disabled} placeholder={placeholder} onChange={(v) => setField(id, v)} />
  );

  return (
    <div className="space-y-4">
      {/* Job details */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Fixed label="Date" value={sheetDate ? fmtDate(sheetDate) : 'Today (server date)'} />
        <Fixed label="Job No." value={job.jobNumber || 'From the Job Number above'} mono={!!job.jobNumber} />
        <Fixed label="Customer Name" value={job.clientName || 'From the Client Name above'} />
        {t('salesPerson', 'Name of the Sales Person')}
        {t('operationPerson', 'Name of the Operation Person')}
        {t('companyName', 'Company Name')}
        {t('volume', 'Volume', undefined, 'e.g. 1200 cft')}
        {t('quotationNumber', 'Quotation No.')}
        {t('originFloor', 'Origin with Floor', undefined, 'e.g. Delhi, 3rd floor')}
        {t('destinationFloor', 'Destination with Floor', undefined, 'e.g. Pune, ground floor')}
        <Choice name="cs-lift" label="Lift Availability" value={form.liftAvailable} disabled={disabled}
          options={[['yes', 'Yes'], ['no', 'No']]} onChange={(v) => setField('liftAvailable', v)} />
        <Choice name="cs-lift-by" label="Lift — OMT / Outsource" value={form.liftArrangement} disabled={disabled}
          options={[['omt', 'OMT'], ['outsource', 'Outsource']]} onChange={(v) => setField('liftArrangement', v)} />
        <div className="sm:col-span-2 lg:col-span-3">{t('outsourceVendorName', 'Outsource Vendor Name')}</div>
      </section>

      {/* Cost particulars */}
      <section aria-label="Cost particulars" className="border border-gray-200 rounded-lg overflow-hidden">
        <div className={`hidden ${GRID} bg-gray-50 border-b border-gray-200 px-3 py-2 text-[11px] font-semibold text-gray-600 uppercase`}>
          <span>Particulars</span><span>Details</span><span /><span className="text-right">Cost</span><span className="text-right">Actual Cost</span>
        </div>
        <div className="divide-y divide-gray-100">
          {COST_SECTIONS.map((s) => {
            const single = s.lines.length === 1;
            const head = (
              <p className="text-sm font-semibold text-gray-800">({s.key}) {s.title}</p>
            );
            if (single) {
              const def = COST_LINES.find((l) => l.key === s.lines[0].key);
              return (
                <div key={s.key} className={`px-3 py-2 bg-rose-50/30 ${GRID}`}>
                  {head}
                  <LineFields def={def} line={lineOf(def.key)} set={(k, v) => setLine(def.key, k, v)} disabled={disabled} />
                </div>
              );
            }
            return (
              <div key={s.key}>
                <div className={`px-3 py-2 bg-rose-50/30 ${GRID}`}>
                  {head}
                  <span className="hidden md:block" />
                  <span className="hidden md:block text-[11px] font-semibold text-gray-600">{s.measure || ''}</span>
                </div>
                {s.lines.map((l) => {
                  const def = COST_LINES.find((x) => x.key === l.key);
                  return (
                    <div key={l.key} className={`px-3 py-2 ${GRID}`}>
                      <p className="text-sm text-gray-700 md:pl-3">({def.letter}) {def.label}</p>
                      <LineFields def={def} line={lineOf(l.key)} set={(k, v) => setLine(l.key, k, v)} disabled={disabled} />
                    </div>
                  );
                })}
              </div>
            );
          })}
          <div className={`px-3 py-2 bg-gray-50 ${GRID} flex justify-between font-semibold text-sm text-gray-800`}>
            <span>TOTAL</span><span className="hidden md:block" /><span className="hidden md:block" />
            <span className="md:text-right tabular-nums" data-testid="cs-total-cost">{rupees(totals.totalCost)}</span>
            <span className="md:text-right tabular-nums hidden md:block">{rupees(totals.totalActualCost)}</span>
          </div>
        </div>
      </section>

      {/* Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-2" aria-label="Totals">
        <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2">
          <p className="text-[11px] text-blue-800">Total Cost</p>
          <p className="text-lg font-bold text-blue-900 tabular-nums" id="cs-sum-cost">{rupees(totals.totalCost)}</p>
        </div>
        <div className="rounded-lg bg-amber-50 border border-amber-100 px-3 py-2">
          <p className="text-[11px] text-amber-800">Total Actual Cost</p>
          <p className="text-lg font-bold text-amber-900 tabular-nums" id="cs-sum-actual">{rupees(totals.totalActualCost)}</p>
        </div>
        <div className={`rounded-lg border px-3 py-2 ${totals.totalSavings < 0 ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'}`}>
          <p className={`text-[11px] ${totals.totalSavings < 0 ? 'text-red-800' : 'text-green-800'}`}>Total Savings Amount <span className="text-gray-500">(Cost − Actual)</span></p>
          <p className={`text-lg font-bold tabular-nums ${totals.totalSavings < 0 ? 'text-red-700' : 'text-green-800'}`} id="cs-sum-savings">{rupees(totals.totalSavings)}</p>
        </div>
      </section>

      {/* Revenue */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={labelCls} htmlFor="cs-revenueAmount">Revenue (₹)</label>
          <input id="cs-revenueAmount" type="number" inputMode="decimal" min="0" step="0.01" value={form.revenueAmount} disabled={disabled}
            onChange={(e) => setField('revenueAmount', e.target.value)} className={amountCls} placeholder="0.00" />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="cs-revenueDetails">Revenue details</label>
          <textarea id="cs-revenueDetails" rows={2} value={form.revenueDetails} maxLength={TEXT_LIMITS.revenueDetails} disabled={disabled}
            onChange={(e) => setField('revenueDetails', e.target.value)} className={`${inputCls} resize-y`} placeholder="Billing, quotation value, notes" />
        </div>
      </section>
    </div>
  );
};

export default CostSheetForm;
