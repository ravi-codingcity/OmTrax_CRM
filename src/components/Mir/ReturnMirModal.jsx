import { useState } from 'react';
import { mirAPI } from '../../services/api';
import { num, fmtDate, newRequestId, apiError } from '../../config/jobs';
import { Modal, ErrorNote, inputCls, labelCls } from '../Warehouse/WarehouseUI';

// The Warehouse raises a Return MIR against one Dispatch MIR: the materials coming
// back. Raising it moves no stock — the Warehouse confirms what arrives.
const ReturnMirModal = ({ dispatchMir, onClose, onDone }) => {
  const [requestId] = useState(newRequestId);
  // Lines that went out, from a location this user works (the server checks too)
  const lines = dispatchMir.items.filter((i) => (i.dispatchedQuantity || 0) > 0 && i.canAct !== false);
  const [qty, setQty] = useState(() => Object.fromEntries(lines.map((i) => [i._id, ''])));
  const [lineRemarks, setLineRemarks] = useState({});
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const job = dispatchMir.job || {};

  const submit = async (e) => {
    e.preventDefault();
    const chosen = lines.filter((i) => Number(qty[i._id]) > 0);
    if (!chosen.length) return setError('Enter a return quantity for at least one material');
    const over = chosen.find((i) => Number(qty[i._id]) > i.returnable);
    if (over) return setError(`${over.itemName}: only ${num(over.returnable)} can be returned`);
    setBusy(true);
    setError('');
    try {
      const res = await mirAPI.createReturn({
        dispatchMirId: dispatchMir._id, remarks: remarks.trim(), requestId,
        items: chosen.map((i) => ({ dispatchItemId: i._id, returnQuantity: Number(qty[i._id]), remarks: (lineRemarks[i._id] || '').trim() })),
      });
      onDone(res.data.data, res.data.message);
    } catch (err) {
      setError(apiError(err, 'Could not create the Return MIR.'));
      setBusy(false);
    }
  };

  return (
    <Modal title="New Return MIR" onClose={onClose} busy={busy} wide>
      <form onSubmit={submit} className="p-4 space-y-3">
        <div className="bg-violet-50 border border-violet-100 rounded-lg p-2.5 text-xs text-gray-700 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div><p className="text-[10px] text-gray-500">Job Number</p><p className="font-semibold font-mono break-all">{dispatchMir.jobNumber}</p></div>
          <div><p className="text-[10px] text-gray-500">Client</p><p className="font-semibold truncate">{job.clientName}</p></div>
          <div><p className="text-[10px] text-gray-500">Against Dispatch MIR</p><p className="font-semibold font-mono">{dispatchMir.mirNumber}</p></div>
          <div><p className="text-[10px] text-gray-500">Return Date</p><p className="font-semibold">{fmtDate(new Date())}</p></div>
        </div>
        <ErrorNote>{error}</ErrorNote>
        {!lines.length && <p className="text-sm text-gray-500">Nothing has been dispatched on this sheet yet.</p>}
        <div className="space-y-2">
          {lines.map((i) => (
            <div key={i._id} className="border border-gray-200 rounded-lg p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-800">{i.itemName}</p>
                  <p className="text-[10px] text-gray-500">{i.locationName} · {i.unit || '—'}</p>
                </div>
                <div className="text-right text-[10px] text-gray-600 leading-tight">
                  <p>Dispatched <b>{num(i.dispatchedQuantity)}</b></p>
                  <p>Returned <b>{num((i.returnedUsable || 0) + (i.returnedDamaged || 0))}</b>{i.pendingReturn ? ` · awaiting ${num(i.pendingReturn)}` : ''}</p>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className={labelCls} htmlFor={`rq-${i._id}`}>Return Qty <span className="text-gray-400 font-normal">(max {num(i.returnable)})</span></label>
                  <input id={`rq-${i._id}`} type="number" min="0" step="any" max={i.returnable} disabled={!(i.returnable > 0)} value={qty[i._id]} onChange={(e) => setQty((p) => ({ ...p, [i._id]: e.target.value }))} className={inputCls} placeholder={i.returnable > 0 ? '0' : 'Nothing out'} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls} htmlFor={`rr-${i._id}`}>Remarks <span className="text-gray-400 font-normal">(optional)</span></label>
                  <input id={`rr-${i._id}`} value={lineRemarks[i._id] || ''} maxLength={500} onChange={(e) => setLineRemarks((p) => ({ ...p, [i._id]: e.target.value }))} className={inputCls} />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div>
          <label className={labelCls} htmlFor="ret-remarks">Remarks</label>
          <textarea id="ret-remarks" rows={2} value={remarks} maxLength={500} onChange={(e) => setRemarks(e.target.value)} className={`${inputCls} resize-none`} placeholder="e.g. job completed — unused materials" />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">Cancel</button>
          <button type="submit" disabled={busy || !lines.length} className="px-4 py-2 text-sm font-medium text-white bg-violet-600 rounded-md hover:bg-violet-700 disabled:opacity-50">
            {busy ? 'Saving…' : 'Create Return MIR'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ReturnMirModal;
