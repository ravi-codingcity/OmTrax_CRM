import { useState } from 'react';
import { warehouseAPI } from '../../services/api';
import { qty as fmtQty, fmtDate, todayInput, newRequestId, apiError } from '../../config/warehouse';
import { Modal, ErrorNote, inputCls, labelCls } from './WarehouseUI';

// Record material coming back from a dispatch. A return is always linked to
// the dispatch it reverses and can never exceed what is still out on it.
// Warehouse users take returns into their own location; Admin / Director may
// choose the receiving location.
const ReturnModal = ({ dispatch = null, openDispatches = [], locations = [], scope, onClose, onDone }) => {
  const [requestId] = useState(newRequestId);
  const [dispatchId, setDispatchId] = useState(dispatch?._id || '');
  const chosen = dispatch || openDispatches.find((d) => d._id === dispatchId) || null;
  const [form, setForm] = useState({ quantity: '', location: '', returnDate: todayInput(), remarks: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const outstanding = chosen ? (chosen.outstanding ?? chosen.quantity - (chosen.returnedQuantity || 0)) : 0;
  const receiving = form.location || chosen?.locationName || '';

  const submit = async (e) => {
    e.preventDefault();
    const q = Number(form.quantity);
    if (!chosen) return setError('Choose the dispatch being returned');
    if (!(q > 0)) return setError('Enter a quantity greater than 0');
    if (q > outstanding) return setError(`Only ${fmtQty(outstanding)} ${chosen.unit || ''} of this dispatch is still out`);
    setBusy(true);
    setError('');
    try {
      const res = await warehouseAPI.returnStock({
        dispatchId: chosen._id, quantity: q, location: receiving, returnDate: form.returnDate,
        remarks: form.remarks.trim(), requestId,
      });
      onDone(res.data.data, 'Return recorded.');
    } catch (err) {
      setError(apiError(err, 'Could not record the return.'));
      setBusy(false);
    }
  };

  return (
    <Modal title="Record Return" onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="p-4 space-y-3">
        <ErrorNote>{error}</ErrorNote>

        {dispatch ? null : (
          <div>
            <label className={labelCls} htmlFor="ret-dsp">Dispatch being returned <span className="text-red-500">*</span></label>
            <select id="ret-dsp" value={dispatchId} onChange={(e) => { setDispatchId(e.target.value); set('location', ''); }} className={inputCls}>
              <option value="">Select a dispatch</option>
              {openDispatches.map((d) => (
                <option key={d._id} value={d._id}>
                  {fmtDate(d.movementDate)} · {d.itemName} · Job {d.jobNumber} — {fmtQty(d.outstanding)} {d.unit} out
                </option>
              ))}
            </select>
            {!openDispatches.length && <p className="text-[11px] text-gray-500 mt-1">No dispatches with material still out.</p>}
          </div>
        )}

        {chosen && (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-xs text-gray-600 space-y-0.5">
            <p><span className="font-medium text-gray-800">{chosen.itemName}</span> · Job {chosen.jobNumber}</p>
            <p>Dispatched {fmtQty(chosen.quantity)} {chosen.unit} from {chosen.locationName} to {chosen.destination} on {fmtDate(chosen.movementDate)}</p>
            <p>Still out: <span className="font-semibold text-gray-800">{fmtQty(outstanding)} {chosen.unit}</span></p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="ret-qty">Quantity returned <span className="text-red-500">*</span></label>
            <input id="ret-qty" type="number" min="0" step="any" max={outstanding || undefined} value={form.quantity} onChange={(e) => set('quantity', e.target.value)} className={inputCls} placeholder="0" />
          </div>
          <div>
            <label className={labelCls} htmlFor="ret-date">Return date</label>
            <input id="ret-date" type="date" value={form.returnDate} onChange={(e) => set('returnDate', e.target.value)} className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className={labelCls} htmlFor="ret-loc">Received back into</label>
            {scope?.allLocations ? (
              <select id="ret-loc" value={receiving} onChange={(e) => set('location', e.target.value)} className={inputCls} disabled={!chosen}>
                {chosen && !locations.some((l) => l.name.toLowerCase() === chosen.locationName.toLowerCase()) && (
                  <option value={chosen.locationName}>{chosen.locationName}</option>
                )}
                {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
              </select>
            ) : (
              <input id="ret-loc" value={chosen?.locationName || ''} disabled className={inputCls} />
            )}
          </div>
          <div className="col-span-2">
            <label className={labelCls} htmlFor="ret-rem">Remarks <span className="text-gray-400 font-normal">(optional)</span></label>
            <textarea id="ret-rem" rows={2} value={form.remarks} onChange={(e) => set('remarks', e.target.value)} className={`${inputCls} resize-none`} placeholder="Condition of returned material…" />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">Cancel</button>
          <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-md hover:bg-amber-700 disabled:opacity-50">
            {busy ? 'Saving…' : 'Confirm Return'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ReturnModal;
