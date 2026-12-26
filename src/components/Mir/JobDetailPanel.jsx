import { useState, useEffect, useCallback } from 'react';
import { jobAPI } from '../../services/api';
import { num, fmtDate, fmtDateTime, mirStatusMeta, apiError } from '../../config/jobs';
import { COST_SECTIONS, rupees } from '../../config/costSheet';
import { exportCostSheetPdf } from '../../utils/pdfExport';
import { Drawer, Row, ErrorNote } from '../Warehouse/WarehouseUI';

const FIELD = { clientName: 'Client', origin: 'Origin', destination: 'Destination' };

const Stat = ({ label, value, tone = 'text-gray-800', bg = 'bg-gray-50' }) => (
  <div className={`${bg} rounded-lg py-1.5 px-1 text-center`}>
    <p className={`text-sm font-bold break-all ${tone}`}>{value}</p>
    <p className="text-[9px] text-gray-500 leading-tight">{label}</p>
  </div>
);

const SheetList = ({ title, sheets, onOpenMir }) => (
  <div>
    <h3 className="text-xs font-semibold text-gray-700 mb-1.5">{title} ({sheets.length})</h3>
    {sheets.length ? (
      <div className="space-y-1.5">
        {sheets.map((s) => {
          const st = mirStatusMeta(s.status);
          return (
            <button key={s._id} type="button" onClick={() => onOpenMir?.(s)} className="w-full text-left border border-gray-100 rounded-lg p-2 hover:bg-gray-50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-gray-800">{s.mirNumber}{s.dispatchMirNumber ? <span className="font-normal text-gray-400"> · for {s.dispatchMirNumber}</span> : ''}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${st.badge}`}>{st.label}</span>
              </div>
              <p className="text-[10px] text-gray-500 mt-0.5">{fmtDate(s.createdAt)} · {s.createdByName} · {s.items.length} material(s)</p>
            </button>
          );
        })}
      </div>
    ) : <p className="text-[11px] text-gray-400">None yet</p>}
  </div>
);

// The job's Budgeted Cost Sheet: its three totals, open / edit, and the PDF.
// Shown only to those the server lets see it (Co-ordination, Finance, Admin,
// Director); editing only to those it lets edit.
const CostSheetCard = ({ job, sheet, access, onOpen }) => {
  const [pdfBusy, setPdfBusy] = useState('');
  const [error, setError] = useState('');
  const pdf = async (open) => {
    setPdfBusy(open ? 'view' : 'download');
    setError('');
    try { await exportCostSheetPdf({ job, sheet, sections: COST_SECTIONS }, { open }); } catch (err) { console.error('Cost sheet PDF failed:', err); setError('Could not generate the PDF.'); }
    setPdfBusy('');
  };
  const btn = 'px-3 py-2 text-xs font-medium rounded-lg disabled:opacity-50';
  return (
    <section aria-label="Budgeted Cost Sheet" className="border border-rose-100 bg-rose-50/30 rounded-lg p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-gray-800">Budgeted Cost Sheet</h3>
        {sheet && <span className="text-[10px] text-gray-500">{fmtDate(sheet.sheetDate)}{sheet.updatedByName ? ` · ${sheet.updatedByName}` : ''}</span>}
      </div>
      {sheet ? (
        <>
          <div className="grid grid-cols-3 gap-1.5">
            <Stat label="Total Cost" value={rupees(sheet.totalCost)} tone="text-blue-800" bg="bg-white" />
            <Stat label="Total Actual Cost" value={rupees(sheet.totalActualCost)} tone="text-amber-800" bg="bg-white" />
            <Stat label="Total Savings" value={rupees(sheet.totalSavings)} tone={sheet.totalSavings < 0 ? 'text-red-700' : 'text-green-700'} bg="bg-white" />
          </div>
          <ErrorNote>{error}</ErrorNote>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            <button type="button" onClick={() => onOpen?.(job, sheet, access.edit)} className={`${btn} text-white bg-rose-600 hover:bg-rose-700`}>
              {access.edit ? 'Open / Edit Cost Sheet' : 'Open Cost Sheet'}
            </button>
            <button type="button" onClick={() => pdf(false)} disabled={!!pdfBusy} className={`${btn} text-gray-700 bg-white border border-gray-200 hover:bg-gray-50`}>
              {pdfBusy === 'download' ? 'Preparing…' : 'Download PDF'}
            </button>
            <button type="button" onClick={() => pdf(true)} disabled={!!pdfBusy} className={`${btn} text-gray-700 bg-white border border-gray-200 hover:bg-gray-50`}>
              {pdfBusy === 'view' ? 'Preparing…' : 'View / Print PDF'}
            </button>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-gray-500">No cost sheet for this job yet.</p>
          {access.edit && (
            <button type="button" onClick={() => onOpen?.(job, null, true)} className={`${btn} text-white bg-rose-600 hover:bg-rose-700`}>
              + Create Budgeted Cost Sheet
            </button>
          )}
        </div>
      )}
    </section>
  );
};

// One job: its profile, its Budgeted Cost Sheet (for those allowed), every MIR
// sheet raised against it, what went out and came back per material, and
// every Warehouse confirmation.
const JobDetailPanel = ({ jobId, onClose, onEdit, onOpenMir, onCostSheet, refreshKey = 0 }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await jobAPI.getById(jobId);
      setData(res.data.data);
    } catch (err) {
      setError(apiError(err, 'Could not load this job.'));
    }
  }, [jobId]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load, refreshKey]);

  if (!data) {
    return (
      <Drawer title="Job Profile" onClose={onClose}>
        {error ? <ErrorNote>{error}</ErrorNote> : <p className="text-sm text-gray-500 text-center py-6">Loading…</p>}
      </Drawer>
    );
  }
  const { job, summary, totals, dispatchSheets, returnSheets, confirmations, costSheet, costSheetAccess } = data;

  return (
    <Drawer
      title={`${job.jobNumber} · ${job.clientName}`}
      subtitle={`${job.origin} → ${job.destination}`}
      onClose={onClose}
      footer={job.canEdit && onEdit ? (
        <button onClick={() => onEdit(job)} className="w-full px-3 py-2 text-sm font-semibold text-rose-700 bg-rose-50 rounded-lg hover:bg-rose-100">
          Edit Job Profile
        </button>
      ) : null}
    >
      <div className="space-y-4">
        <div>
          <Row label="Job Number" value={job.jobNumber} mono />
          <Row label="Client Name" value={job.clientName} />
          <Row label="Origin" value={job.origin} />
          <Row label="Destination" value={job.destination} />
          <Row label="Job Start Date" value={fmtDate(job.startDate)} />
          <Row label="Created by" value={`${job.createdByName || '—'} · ${fmtDateTime(job.createdAt)}`} />
          <Row label="Editable by Co-ordination until" value={fmtDate(job.editableUntil)} />
        </div>

        {costSheetAccess?.view && <CostSheetCard job={job} sheet={costSheet} access={costSheetAccess} onOpen={onCostSheet} />}

        <div className="grid grid-cols-3 gap-1.5">
          <Stat label="Dispatched" value={num(totals.dispatched)} tone="text-blue-700" bg="bg-blue-50" />
          <Stat label="Returned (usable)" value={num(totals.returnedUsable)} tone="text-green-700" bg="bg-green-50" />
          <Stat label="Net used" value={num(totals.netUsed)} />
          <Stat label="Pending dispatch" value={num(totals.pendingDispatch)} tone="text-amber-700" bg="bg-amber-50" />
          <Stat label="Return to confirm" value={num(totals.pendingReturnConfirmation)} tone="text-violet-700" bg="bg-violet-50" />
          <Stat label="Damaged / missing" value={`${num(totals.returnedDamaged)} / ${num(totals.missing)}`} tone="text-red-700" bg="bg-red-50" />
        </div>
        <p className="text-[10px] text-gray-400 -mt-2">Totals add up different units — see each material below.</p>

        <div>
          <h3 className="text-xs font-semibold text-gray-700 mb-1.5">Materials</h3>
          {summary.length ? (
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-[11px] min-w-[420px]">
                <thead>
                  <tr className="text-left text-[10px] text-gray-500 uppercase border-b border-gray-200">
                    <th className="px-1 py-1">Material</th><th className="px-1 py-1 text-right">Requested</th><th className="px-1 py-1 text-right">Dispatched</th>
                    <th className="px-1 py-1 text-right">Returned</th><th className="px-1 py-1 text-right">Net used</th><th className="px-1 py-1 text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {summary.map((m) => (
                    <tr key={`${m.itemName}|${m.unit}|${m.locationName}`}>
                      <td className="px-1 py-1"><p className="font-medium text-gray-800">{m.itemName}</p><p className="text-[10px] text-gray-400">{m.locationName} · {m.unit || '—'}</p></td>
                      <td className="px-1 py-1 text-right tabular-nums">{num(m.requested)}</td>
                      <td className="px-1 py-1 text-right tabular-nums text-blue-700">{num(m.dispatched)}</td>
                      <td className="px-1 py-1 text-right tabular-nums text-green-700">{num(m.returnedUsable)}{m.returnedDamaged ? <span className="text-red-600"> +{num(m.returnedDamaged)} dmg</span> : ''}</td>
                      <td className="px-1 py-1 text-right tabular-nums font-semibold">{num(m.netUsed)}</td>
                      <td className="px-1 py-1 text-right tabular-nums text-amber-700">
                        {m.pendingDispatch ? `${num(m.pendingDispatch)} out` : ''}{m.pendingDispatch && m.pendingReturnConfirmation ? ' · ' : ''}{m.pendingReturnConfirmation ? `${num(m.pendingReturnConfirmation)} back` : ''}{!m.pendingDispatch && !m.pendingReturnConfirmation ? '—' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-[11px] text-gray-400">No materials requested yet</p>}
        </div>

        <SheetList title="Dispatch MIR sheets" sheets={dispatchSheets} onOpenMir={onOpenMir} />
        <SheetList title="Return MIR sheets" sheets={returnSheets} onOpenMir={onOpenMir} />

        <div>
          <h3 className="text-xs font-semibold text-gray-700 mb-1.5">Warehouse confirmations</h3>
          {confirmations.length ? (
            <ol className="space-y-1.5">
              {confirmations.map((c, i) => (
                <li key={i} className="text-[11px] border-l-2 pl-2 border-gray-200">
                  <p className="text-gray-800">
                    <span className={c.kind === 'dispatch' ? 'text-blue-700 font-semibold' : 'text-green-700 font-semibold'}>{c.kind === 'dispatch' ? 'Dispatched' : 'Received back'}</span>
                    {' '}{num(c.quantity)} {c.unit} {c.itemName}
                    {c.damaged ? <span className="text-red-600"> · {num(c.damaged)} damaged</span> : ''}{c.missing ? <span className="text-red-600"> · {num(c.missing)} missing</span> : ''}
                  </p>
                  <p className="text-[10px] text-gray-500">{c.mirNumber} · {c.locationName} · {c.byName} · {fmtDateTime(c.at)}</p>
                  {c.remarks && <p className="text-[10px] text-gray-500">{c.remarks}</p>}
                </li>
              ))}
            </ol>
          ) : <p className="text-[11px] text-gray-400">Nothing confirmed yet</p>}
        </div>

        {(job.edits || []).length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-gray-700 mb-1.5">Changes to this job</h3>
            <ol className="space-y-1">
              {job.edits.map((e) => (
                <li key={e._id} className="text-[11px] text-gray-600">
                  {fmtDateTime(e.at)} · {e.byName}: {e.changes.map((c) => `${FIELD[c.field] || c.field} "${c.from}" → "${c.to}"`).join('; ')}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default JobDetailPanel;
