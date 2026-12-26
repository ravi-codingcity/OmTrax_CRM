import { TEXT_LIMITS, costTotals, rupees, sectionsFor, visibleKeys, STAGE_META, allocationTypeOf, allocationLabel } from '../../config/costSheet';
import { fmtDate, fmtDateTime } from '../../config/jobs';
import { inputCls, labelCls } from '../Warehouse/WarehouseUI';

// Estimated Cost is Co-ordination's column (blue), Actual Cost is Operations'
// (amber) — the same colours on the column headers, the cells and the totals.
const EST = { head: 'bg-blue-50 text-blue-900', cell: 'md:bg-blue-50/50', label: 'text-blue-800', dot: 'bg-blue-500', ring: 'focus:!ring-blue-500 focus:!border-blue-500' };
const ACT = { head: 'bg-amber-50 text-amber-900', cell: 'md:bg-amber-50/50', label: 'text-amber-800', dot: 'bg-amber-500', ring: 'focus:!ring-amber-500 focus:!border-amber-500' };

// Particulars · Details · (Vehicle Type / Quantity / Nos. / Day) · Estimated Cost · Actual Cost
const GRID = 'md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,1.05fr)_minmax(0,1.05fr)] md:items-stretch';
const CELL = 'md:px-2 md:py-1.5 md:flex md:flex-col md:justify-center';

const LockIcon = ({ className = 'w-3 h-3' }) => (
  <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path fillRule="evenodd" d="M10 2a4 4 0 00-4 4v2H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-1V6a4 4 0 00-4-4zm2 6V6a2 2 0 10-4 0v2h4z" clipRule="evenodd" />
  </svg>
);

/** A "Read-only" / "Submitted" marker for a part the user cannot change. */
export const ReadOnlyTag = ({ children = 'Read-only' }) => (
  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gray-600">
    <LockIcon /> {children}
  </span>
);

const Card = ({ title, step, aside, children, label }) => (
  <section aria-label={label || title} className="bg-white border border-gray-200 rounded-xl">
    <header className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b border-gray-100">
      <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
        {step && <span className="w-5 h-5 rounded-full bg-rose-600 text-white text-[11px] font-bold inline-flex items-center justify-center">{step}</span>}
        {title}
      </h3>
      {aside}
    </header>
    <div className="p-3 sm:p-4">{children}</div>
  </section>
);

// A value shown, not edited (from the job, or read-only for this user)
const Shown = ({ id, label, value, mono, wide }) => (
  <div className={wide ? 'sm:col-span-2 lg:col-span-3' : ''}>
    <p className={labelCls}>{label}</p>
    <p id={id} data-readonly="true" className={`text-sm min-h-[34px] py-1.5 px-2.5 rounded-md bg-gray-50 border border-gray-100 break-words ${value ? 'text-gray-800' : 'text-gray-400'} ${mono ? 'font-mono break-all' : ''}`}>
      {value || '—'}
    </p>
  </div>
);

const Text = ({ id, label, value, onChange, max, placeholder, wide }) => (
  <div className={wide ? 'sm:col-span-2 lg:col-span-3' : ''}>
    <label className={labelCls} htmlFor={id}>{label}</label>
    <input id={id} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={inputCls} />
  </div>
);

const Choice = ({ name, value, options, onChange, label }) => (
  <div>
    <p className={labelCls}>{label}</p>
    <div role="radiogroup" aria-label={label} className="flex gap-1.5">
      {options.map(([v, text]) => (
        <label key={v} className={`flex-1 text-center px-2 py-1.5 text-sm rounded-md border cursor-pointer select-none ${value === v ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
          <input type="radio" name={name} value={v} checked={value === v} className="sr-only"
            onChange={() => onChange(v)} onClick={() => value === v && onChange('')} />
          {text}
        </label>
      ))}
    </div>
  </div>
);

const shownAmount = (v) => (String(v ?? '').trim() === '' ? '' : rupees(v));

// An amount: an input with a ₹ prefix, or (read-only) the figure itself
const Amount = ({ id, label, value, onChange, editable, tone }) => (
  <div>
    <label className={`${labelCls} ${tone.label} md:sr-only`} htmlFor={editable ? id : undefined}>{label}</label>
    {editable ? (
      <div className="relative">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">₹</span>
        <input id={id} type="number" inputMode="decimal" min="0" step="0.01" value={value}
          onChange={(e) => onChange(e.target.value)} className={`${inputCls} ${tone.ring} pl-6 text-right tabular-nums bg-white`} placeholder="0.00" />
      </div>
    ) : (
      <p id={id} data-readonly="true" className={`text-sm text-right tabular-nums py-1.5 px-2.5 min-h-[34px] ${shownAmount(value) ? 'text-gray-800' : 'text-gray-400'}`}>
        {shownAmount(value) || '—'}
      </p>
    )}
  </div>
);

// One cost line's cells: details, the section's extra column, Estimated and Actual Cost
const LineCells = ({ def, line, set, access }) => {
  const estimate = !!access.editEstimate;
  const textCell = (prop, label, placeholder) => (estimate ? (
    <>
      <label className={`${labelCls} md:sr-only`} htmlFor={`cs-${def.key}-${prop}`}>{label}</label>
      <input id={`cs-${def.key}-${prop}`} value={line[prop]} maxLength={TEXT_LIMITS[prop]} placeholder={placeholder}
        inputMode={prop === 'measure' && (def.measure === 'Nos.' || def.measure === 'Day') ? 'decimal' : 'text'}
        onChange={(e) => set(prop, e.target.value)} className={inputCls} />
    </>
  ) : (
    <>
      <p className={`${labelCls} md:sr-only`}>{label}</p>
      <p id={`cs-${def.key}-${prop}`} data-readonly="true" className={`text-sm py-1 break-words ${line[prop] ? 'text-gray-700' : 'text-gray-400'}`}>{line[prop] || '—'}</p>
    </>
  ));
  return (
    <>
      <div className={`mt-2 md:mt-0 ${CELL}`}>{textCell('details', 'Details', 'Vendor / details')}</div>
      <div className={`${def.measure ? 'mt-2' : 'hidden'} md:mt-0 md:block ${CELL}`}>
        {def.measure ? textCell('measure', def.measure) : null}
      </div>
      <div className="grid grid-cols-2 gap-2 mt-2 md:mt-0 md:contents">
        <div className={`${CELL} ${EST.cell} rounded-md md:rounded-none bg-blue-50/60 p-1.5 md:p-0`}>
          <Amount id={`cs-${def.key}-cost`} label="Estimated Cost" value={line.cost} onChange={(v) => set('cost', v)} editable={estimate} tone={EST} />
        </div>
        <div className={`${CELL} ${ACT.cell} rounded-md md:rounded-none bg-amber-50/60 p-1.5 md:p-0`}>
          <Amount id={`cs-${def.key}-actual`} label="Actual Cost" value={line.actualCost} onChange={(v) => set('actualCost', v)} editable={!!access.editActual} tone={ACT} />
        </div>
      </div>
    </>
  );
};

const ColumnTag = ({ tone, name, who, editable }) => (
  <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium ${tone.head}`}>
    <span className={`w-2 h-2 rounded-full ${tone.dot}`} />
    {name} <span className="font-normal opacity-75">· {who}</span>
    {!editable && <LockIcon />}
  </span>
);

const submittedNote = (name, at) => `Submitted${name ? ` by ${name}` : ''}${at ? ` · ${fmtDateTime(at)}` : ''}`;

/**
 * Where the sheet stands: Estimated Cost (Co-ordination) → Actual Cost
 * (Operations) → Completed, with who submitted each and when.
 */
export const StageTracker = ({ sheet }) => {
  const stage = sheet?.stage || 'estimate';
  const steps = [
    {
      key: 'estimate', title: 'Estimated Cost', who: 'Co-ordination', done: stage !== 'estimate',
      note: stage !== 'estimate' ? submittedNote(sheet?.estimateSubmittedByName, sheet?.estimateSubmittedAt) : 'In progress',
    },
    {
      key: 'actual', title: 'Actual Cost', who: 'Operations', done: stage === 'completed',
      note: stage === 'completed' ? submittedNote(sheet?.actualSubmittedByName, sheet?.actualSubmittedAt)
        : stage === 'actual' ? 'In progress' : 'Waiting for Co-ordination',
    },
    { key: 'completed', title: 'Completed', who: 'view only', done: stage === 'completed', note: stage === 'completed' ? STAGE_META.completed.hint : 'Not yet' },
  ];
  return (
    <ol aria-label="Cost sheet progress" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      {steps.map((s, i) => {
        const current = s.key === stage && !s.done;
        return (
          <li key={s.key} aria-current={current ? 'step' : undefined}
            className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 ${s.done ? 'border-green-200 bg-green-50' : current ? 'border-rose-300 bg-rose-50' : 'border-gray-200 bg-white'}`}>
            <span className={`mt-0.5 w-5 h-5 flex-shrink-0 rounded-full text-[11px] font-bold inline-flex items-center justify-center ${s.done ? 'bg-green-600 text-white' : current ? 'bg-rose-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
              {s.done ? '✓' : i + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-gray-800">{s.title} <span className="font-normal text-gray-500">· {s.who}</span></span>
              <span className="block text-[11px] text-gray-600 break-words">{s.note}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
};

/**
 * The Budgeted Cost Sheet, laid out like the printed form: the job, the move
 * details, the cost table with an Estimated Cost (Co-ordination) and an
 * Actual Cost (Operations) on every line, the totals (worked out as you type)
 * and — for those allowed to see it — Revenue.
 *
 * The lines follow `job.allocation`: a job allotted to a Vendor has only the
 * Outsource Vendor Cost and Insurance Premium, a Branch job every line. Lines
 * that do not apply are not shown and not counted in the totals.
 *
 * Controlled (`form` / `setForm`). `access` is what this user may do (from
 * the server): each part is an input only where they may change it, and
 * read-only text otherwise. `sheet` is the saved sheet (null when new).
 */
const CostSheetForm = ({ form, setForm, job = {}, sheet = null, access }) => {
  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const setLine = (key, k, v) => setForm((p) => ({ ...p, lines: p.lines.map((l) => (l.key === key ? { ...l, [k]: v } : l)) }));
  const lineOf = (key) => form.lines.find((l) => l.key === key);
  const allocationType = allocationTypeOf(job);
  const sections = sectionsFor(sheet, allocationType);
  const visible = visibleKeys(sections);
  const totals = costTotals(form.lines.filter((l) => visible.has(l.key)));
  const sub = (s) => costTotals(s.lines.map((l) => lineOf(l.key)));
  const estimate = !!access.editEstimate;
  const submitted = sheet && (sheet.stage === 'actual' || sheet.stage === 'completed');

  const info = (id, label, { placeholder, wide } = {}) => (estimate
    ? <Text id={`cs-${id}`} label={label} value={form[id]} max={TEXT_LIMITS[id]} placeholder={placeholder} wide={wide} onChange={(v) => setField(id, v)} />
    : <Shown id={`cs-${id}`} label={label} value={form[id]} wide={wide} />);
  const choice = (id, label, options) => (estimate
    ? <Choice name={`cs-${id}`} label={label} value={form[id]} options={options} onChange={(v) => setField(id, v)} />
    : <Shown id={`cs-${id}`} label={label} value={(options.find(([v]) => v === form[id]) || [])[1]} />);

  return (
    <div className="space-y-4">
      {/* 1 — from the Job Profile */}
      <Card step="1" title="Job Profile" aside={<span className="text-[11px] text-gray-500">From the Job Profile</span>}>
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <Shown label="Date" value={sheet?.sheetDate ? fmtDate(sheet.sheetDate) : 'Today (server date)'} />
          <Shown label="Job No." value={job.jobNumber} mono />
          <div className="col-span-2 lg:col-span-1"><Shown label="Customer Name" value={job.clientName} /></div>
          <Shown label="Origin" value={job.origin} />
          <Shown label="Destination" value={job.destination} />
          <div className="col-span-2 lg:col-span-1"><Shown id="cs-allocation" label="Allotted To" value={allocationLabel(job.allocation)} /></div>
        </div>
      </Card>

      {/* 2 — move details (Co-ordination, with the Estimated Cost) */}
      <Card step="2" title="Move Details" aside={!estimate && <ReadOnlyTag>{submitted ? 'Submitted · read-only' : 'Read-only'}</ReadOnlyTag>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {info('salesPerson', 'Name of the Sales Person')}
          {info('operationPerson', 'Name of the Operation Person')}
          {info('companyName', 'Company Name')}
          {info('volume', 'Volume', { placeholder: 'e.g. 1200 cft' })}
          {info('quotationNumber', 'Quotation No.')}
          {info('outsourceVendorName', 'Outsource Vendor Name')}
          {info('originFloor', 'Origin with Floor', { placeholder: 'e.g. Delhi, 3rd floor' })}
          {info('destinationFloor', 'Destination with Floor', { placeholder: 'e.g. Pune, ground floor' })}
          <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-1">
            {choice('liftAvailable', 'Lift Availability', [['yes', 'Yes'], ['no', 'No']])}
            {choice('liftArrangement', 'Lift — OMT / Outsource', [['omt', 'OMT'], ['outsource', 'Outsource']])}
          </div>
        </div>
      </Card>

      {/* 3 — the cost table */}
      <Card step="3" title="Cost Particulars" label="Cost particulars" aside={(
        <div className="flex flex-wrap gap-1.5">
          <ColumnTag tone={EST} name="Estimated Cost" who="Co-ordination" editable={estimate} />
          <ColumnTag tone={ACT} name="Actual Cost" who="Operations" editable={!!access.editActual} />
        </div>
      )}>
        {allocationType === 'vendor' && (
          <p className="mb-6 text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-md px-2.5 py-1.5" data-testid="cs-vendor-note">
            This job is allotted to a Vendor — only the Outsource Vendor Cost and Insurance Premium apply.
          </p>
        )}
        <div className="-m-3 sm:-m-4">
          <div className={`hidden ${GRID} border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wide`}>
            <span className="px-3 py-2 text-gray-600 bg-gray-50">Particulars</span>
            <span className="px-2 py-2 text-gray-600 bg-gray-50">Details</span>
            <span className="px-2 py-2 text-gray-600 bg-gray-50" />
            <span className={`px-2 py-2 text-right ${EST.head}`}>Estimated Cost (₹)</span>
            <span className={`px-2 py-2 text-right ${ACT.head}`}>Actual Cost (₹)</span>
          </div>
          <div className="divide-y divide-gray-200">
            {sections.map((s) => {
              const title = <p className="text-sm font-semibold text-gray-800">({s.key}) {s.title}</p>;
              if (s.lines.length === 1) {
                const def = s.lines[0];
                return (
                  <div key={s.key} className={`px-3 py-3 md:p-0 ${GRID}`}>
                    <div className={`md:px-3 ${CELL}`}>{title}</div>
                    <LineCells def={def} line={lineOf(def.key)} set={(k, v) => setLine(def.key, k, v)} access={access} />
                  </div>
                );
              }
              // A heading only (Branch Cost) carries no amount of its own
              const st = s.subtotal === false ? null : sub(s);
              return (
                <div key={s.key} data-section={s.title}>
                  <div className={`px-3 py-2 md:p-0 bg-gray-50/80 flex items-center justify-between gap-2 ${GRID}`}>
                    <div className={`md:px-3 ${CELL}`}>{title}</div>
                    <span className="hidden md:block" />
                    <span className={`hidden md:flex text-[11px] font-semibold text-gray-600 ${CELL}`}>{s.measure || ''}</span>
                    {st ? (
                      <>
                        <span className={`text-[11px] tabular-nums text-blue-800 md:text-right ${CELL} ${EST.cell}`}>
                          <span className="md:hidden">Est. </span>{rupees(st.totalCost)}
                        </span>
                        <span className={`hidden md:flex text-[11px] tabular-nums text-amber-800 md:text-right ${CELL} ${ACT.cell}`}>{rupees(st.totalActualCost)}</span>
                      </>
                    ) : (
                      <>
                        <span className={`hidden md:block ${EST.cell}`} />
                        <span className={`hidden md:block ${ACT.cell}`} />
                      </>
                    )}
                  </div>
                  <div className="divide-y divide-gray-100">
                    {s.lines.map((def) => (
                      <div key={def.key} className={`px-3 py-3 md:p-0 ${GRID}`}>
                        <div className={`md:pl-6 md:pr-3 ${CELL}`}>
                          <p className="text-sm text-gray-700">({def.letter}) {def.label}</p>
                          {def.retired && <p className="text-[10px] text-amber-700">No longer on the form — kept because this sheet already has it; clear it to remove</p>}
                        </div>
                        <LineCells def={def} line={lineOf(def.key)} set={(k, v) => setLine(def.key, k, v)} access={access} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className={`px-3 py-2.5 md:p-0 bg-gray-100 font-semibold text-sm text-gray-900 ${GRID}`}>
              <span className={`md:px-3 ${CELL}`}>TOTAL</span>
              <span className="hidden md:block" /><span className="hidden md:block" />
              <span className={`flex justify-between md:block md:text-right tabular-nums text-blue-900 ${CELL} md:bg-blue-50`}>
                <span className="md:hidden font-normal text-xs">Estimated</span><span data-testid="cs-total-cost">{rupees(totals.totalCost)}</span>
              </span>
              <span className={`flex justify-between md:block md:text-right tabular-nums text-amber-900 ${CELL} md:bg-amber-50`}>
                <span className="md:hidden font-normal text-xs">Actual</span><span data-testid="cs-total-actual">{rupees(totals.totalActualCost)}</span>
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* 4 — the totals */}
      <section aria-label="Totals" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2.5">
          <p className="text-[11px] font-medium text-blue-800">Total Estimated Cost</p>
          <p className="text-xl font-bold text-blue-900 tabular-nums break-all" id="cs-sum-cost">{rupees(totals.totalCost)}</p>
        </div>
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5">
          <p className="text-[11px] font-medium text-amber-800">Total Actual Cost</p>
          <p className="text-xl font-bold text-amber-900 tabular-nums break-all" id="cs-sum-actual">{rupees(totals.totalActualCost)}</p>
        </div>
        <div className={`rounded-xl border px-3 py-2.5 ${totals.totalSavings < 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
          <p className={`text-[11px] font-medium ${totals.totalSavings < 0 ? 'text-red-800' : 'text-green-800'}`}>
            Total Savings Amount <span className="font-normal text-gray-500">(Estimated − Actual)</span>
          </p>
          <p className={`text-xl font-bold tabular-nums break-all ${totals.totalSavings < 0 ? 'text-red-700' : 'text-green-800'}`} id="cs-sum-savings">{rupees(totals.totalSavings)}</p>
        </div>
      </section>

      {/* Revenue: only for those allowed to see it; entered by Admin / Director */}
      {access.viewRevenue && (
        <Card step="4" title="Revenue" aside={!access.editRevenue && <ReadOnlyTag>Entered by Admin / Director</ReadOnlyTag>}>
          {access.editRevenue ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls} htmlFor="cs-revenueAmount">Revenue (₹)</label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">₹</span>
                  <input id="cs-revenueAmount" type="number" inputMode="decimal" min="0" step="0.01" value={form.revenueAmount}
                    onChange={(e) => setField('revenueAmount', e.target.value)} className={`${inputCls} pl-6 text-right tabular-nums`} placeholder="0.00" />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls} htmlFor="cs-revenueDetails">Revenue details</label>
                <textarea id="cs-revenueDetails" rows={2} value={form.revenueDetails} maxLength={TEXT_LIMITS.revenueDetails}
                  onChange={(e) => setField('revenueDetails', e.target.value)} className={`${inputCls} resize-y`} placeholder="Billing, quotation value, notes" />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Shown id="cs-revenueAmount" label="Revenue" value={shownAmount(form.revenueAmount)} />
              <div className="sm:col-span-2"><Shown id="cs-revenueDetails" label="Revenue details" value={form.revenueDetails} /></div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default CostSheetForm;
