import { useState, useEffect, useCallback } from 'react';
import { mirAPI } from '../../services/api';
import { num, fmtDate, fmtDateTime, mirStatusMeta, mirTypeMeta, apiError } from '../../config/jobs';
import { exportMirPdf } from '../../utils/pdfExport';
import { Drawer, Row, ErrorNote } from '../Warehouse/WarehouseUI';

// One MIR sheet: its job, its materials and every Warehouse confirmation, with
// PDF download / view-print. Action buttons appear only when the page passes a
// handler AND the server says this user may do it.
const MirDetailPanel = ({ mirId, onClose, onConfirm, onCreateReturn, onOpenJob, refreshKey = 0 }) => {
  const [mir, setMir] = useState(null);
  const [error, setError] = useState('');
  const [pdfBusy, setPdfBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await mirAPI.getById(mirId);
      setMir(res.data.data);
    } catch (err) {
      setError(apiError(err, 'Could not load this MIR sheet.'));
    }
  }, [mirId]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load, refreshKey]);

  const pdf = async (open) => {
    setPdfBusy(open ? 'view' : 'download');
    try { await exportMirPdf(mir, { open }); } catch (err) { console.error('MIR PDF failed:', err); setError('Could not generate the PDF.'); }
    setPdfBusy('');
  };

  if (!mir) {
    return (
      <Drawer title="MIR sheet" onClose={onClose}>
        {error ? <ErrorNote>{error}</ErrorNote> : <p className="text-sm text-gray-500 text-center py-6">Loading…</p>}
      </Drawer>
    );
  }
  const isReturn = mir.type === 'return';
  const st = mirStatusMeta(mir.status);
  const ty = mirTypeMeta(mir.type);
  const job = mir.job || {};
  const returnable = !isReturn && mir.items.some((i) => i.returnable > 0 && i.canAct !== false);

  return (
    <Drawer
      title={`${mir.mirNumber} · ${mir.jobNumber}`}
      subtitle={<><span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold mr-1 ${ty.badge}`}>{ty.label}</span><span className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-semibold mr-1 ${st.badge}`}>{st.label}</span>{job.clientName}</>}
      onClose={onClose}
      footer={(
        <div className="space-y-2">
          {mir.canConfirm && onConfirm && (
            <button onClick={() => onConfirm(mir)} className="w-full px-3 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
              {isReturn ? 'Confirm Returned Materials' : 'Confirm Dispatch'}
            </button>
          )}
          {!isReturn && mir.canCreateReturn && onCreateReturn && returnable && (
            <button onClick={() => onCreateReturn(mir)} className="w-full px-3 py-2 text-sm font-semibold text-violet-700 bg-violet-50 rounded-lg hover:bg-violet-100">
              New Return MIR for this dispatch
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => pdf(false)} disabled={!!pdfBusy} className="px-3 py-2 text-xs font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50">
              {pdfBusy === 'download' ? 'Preparing…' : 'Download PDF'}
            </button>
            <button onClick={() => pdf(true)} disabled={!!pdfBusy} className="px-3 py-2 text-xs font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50">
              {pdfBusy === 'view' ? 'Preparing…' : 'View / Print PDF'}
            </button>
          </div>
        </div>
      )}
    >
      <div className="space-y-4">
        <ErrorNote>{error}</ErrorNote>
        <div>
          <Row label="Job Number" value={mir.jobNumber} mono />
          <Row label="Client" value={job.clientName} />
          <Row label="Origin → Destination" value={`${job.origin || '—'} → ${job.destination || '—'}`} />
          <Row label="Job Start Date" value={fmtDate(job.startDate)} />
          {isReturn && <Row label="Against Dispatch MIR" value={mir.dispatchMirNumber} mono />}
          <Row label={isReturn ? 'Return raised' : 'MIR raised'} value={`${mir.createdByName || '—'} · ${fmtDateTime(mir.createdAt)}`} />
          {onOpenJob && (
            <button type="button" onClick={() => onOpenJob(job)} className="mt-1 text-xs font-medium text-indigo-700 hover:underline">View full job history →</button>
          )}
        </div>
        {mir.remarks && <div className="bg-gray-50 rounded-lg p-2.5"><p className="text-[10px] uppercase tracking-wide text-gray-400 mb-0.5">Remarks / work details</p><p className="text-xs text-gray-700 whitespace-pre-wrap">{mir.remarks}</p></div>}

        <div>
          <h3 className="text-xs font-semibold text-gray-700 mb-1.5">Materials ({mir.items.length})</h3>
          <div className="space-y-2">
            {mir.items.map((i) => (
              <div key={i._id} className="border border-gray-100 rounded-lg p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-800">{i.itemName}</p>
                    <p className="text-[10px] text-gray-500">{i.locationName} · {i.unit || '—'}</p>
                  </div>
                  {isReturn && (
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${i.status === 'confirmed' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                      {i.status === 'confirmed' ? 'Confirmed' : 'Pending'}
                    </span>
                  )}
                </div>
                {isReturn ? (
                  <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] text-gray-600">
                    <span>Dispatched <b className="text-gray-800">{num(i.dispatchedSnapshot)}</b></span>
                    <span>Prev. returned <b className="text-gray-800">{num(i.previouslyReturned)}</b></span>
                    <span>To return <b className="text-gray-800">{num(i.returnQuantity)}</b></span>
                    {i.status === 'confirmed' && (
                      <>
                        <span className="text-green-700">Usable <b>{num(i.usableQuantity)}</b></span>
                        <span className="text-red-700">Damaged <b>{num(i.damagedQuantity)}</b></span>
                        <span className="text-red-700">Missing <b>{num(i.missingQuantity)}</b></span>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] text-gray-600">
                    <span>Requested <b className="text-gray-800">{num(i.requestedQuantity)}</b></span>
                    <span>Dispatched <b className="text-blue-700">{num(i.dispatchedQuantity)}</b></span>
                    <span>Pending <b className="text-amber-700">{num(Math.max(0, i.requestedQuantity - i.dispatchedQuantity))}</b></span>
                    <span>In stock now <b className="text-gray-800">{num(i.available)}</b></span>
                    <span>Returned <b className="text-green-700">{num(i.returnedUsable)}</b>{i.returnedDamaged ? <span className="text-red-600"> +{num(i.returnedDamaged)} dmg</span> : ''}</span>
                    <span>Returnable <b className="text-gray-800">{num(i.returnable)}</b></span>
                  </div>
                )}
                {i.remarks && <p className="text-[10px] text-gray-500 mt-1">{i.remarks}</p>}
                {isReturn && i.confirmRemarks && <p className="text-[10px] text-gray-500 mt-1">Warehouse: {i.confirmRemarks}</p>}
                {!isReturn && (i.dispatches || []).length > 0 && (
                  <ul className="mt-1.5 space-y-0.5">
                    {i.dispatches.map((d) => (
                      <li key={d._id} className="text-[10px] text-gray-500">Dispatched {num(d.quantity)} · {fmtDate(d.dispatchDate || d.at)} · {d.byName}{d.remarks ? ` · ${d.remarks}` : ''}</li>
                    ))}
                  </ul>
                )}
                {isReturn && i.status === 'confirmed' && <p className="text-[10px] text-gray-500 mt-1">Confirmed by {i.confirmedByName} · {fmtDateTime(i.confirmedAt)}</p>}
              </div>
            ))}
          </div>
        </div>

        {!isReturn && (mir.returnSheets || []).length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-gray-700 mb-1">Return MIRs against this sheet</h3>
            <ul className="space-y-0.5">
              {mir.returnSheets.map((r) => <li key={r._id} className="text-[11px] text-gray-600">{r.mirNumber} · {mirStatusMeta(r.status).label} · {fmtDate(r.createdAt)} · {r.createdByName}</li>)}
            </ul>
          </div>
        )}

        <div>
          <h3 className="text-xs font-semibold text-gray-700 mb-1">History</h3>
          <ol className="space-y-1">
            {(mir.history || []).map((h, n) => (
              <li key={n} className="text-[11px] text-gray-600">{fmtDateTime(h.at)} · <b>{h.byName}</b> · {h.note}</li>
            ))}
          </ol>
        </div>
      </div>
    </Drawer>
  );
};

export default MirDetailPanel;
