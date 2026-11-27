import { useState, useMemo } from 'react';
import { warehouseAPI } from '../../services/api';
import { qty as fmtQty, todayInput, newRequestId, apiError } from '../../config/warehouse';
import { Modal, ErrorNote, inputCls, labelCls } from './WarehouseUI';

const OTHER = '__other__';

// Send stock out of a location. Chooses a stock line (material · location ·
// unit), takes the quantity off that location only, and never more than is
// available. Every dispatch carries a Job Number.
const DispatchModal = ({ balance = null, lines = [], locations = [], onClose, onDone }) => {
  const [requestId] = useState(newRequestId);
  const [lineId, setLineId] = useState(balance?._id || '');
  const [form, setForm] = useState({ quantity: '', destination: '', other: '', jobNumber: '', dispatchDate: todayInput(), remarks: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const line = balance || lines.find((l) => l._id === lineId) || null;
  const destinations = useMemo(() => locations.map((l) => l.name || l), [locations]);

  const submit = async (e) => {
    e.preventDefault();
    const q = Number(form.quantity);
    const destination = form.destination === OTHER ? form.other.trim() : form.destination;
    if (!line) return setError('Choose the stock to dispatch');
    if (!(q > 0)) return setError('Enter a quantity greater than 0');
    if (q > line.quantity) return setError(`Only ${fmtQty(line.quantity)} ${line.unit || ''} available`);
    if (!destination) return setError('Destination is required');
    if (!form.jobNumber.trim()) return setError('Job Number is required');
    setBusy(true);
    setError('');
    try {
      const res = await warehouseAPI.dispatch({
        balanceId: line._id, quantity: q, destination, jobNumber: form.jobNumber.trim(),
        dispatchDate: form.dispatchDate, remarks: form.remarks.trim(), requestId,
      });
      onDone(res.data.data, 'Dispatch recorded.');
    } catch (err) {
      setError(apiError(err, 'Could not record the dispatch.'));
      setBusy(false);
    }
  };

  return (
    <Modal title="New Dispatch" onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="p-4 space-y-3">
        <ErrorNote>{error}</ErrorNote>

        {balance ? (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-xs text-gray-600">
            <span className="font-medium text-gray-800">{balance.itemName}</span> · {balance.locationName}
            <span className="block mt-0.5">Available: <span className="font-semibold text-gray-800">{fmtQty(balance.quantity)} {balance.unit}</span></span>
          </div>
        ) : (
          <div>
            <label className={labelCls} htmlFor="dsp-line">Material and source location <span className="text-red-500">*</span></label>
            <select id="dsp-line" value={lineId} onChange={(e) => setLineId(e.target.value)} className={inputCls}>
              <option value="">Select stock</option>
              {lines.map((l) => (
                <option key={l._id} value={l._id}>{l.itemName} · {l.locationName} — {fmtQty(l.quantity)} {l.unit}</option>
              ))}
            </select>
            {!lines.length && <p className="text-[11px] text-gray-500 mt-1">No stock available to dispatch from your location.</p>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="dsp-qty">Quantity <span className="text-red-500">*</span></label>
            <input id="dsp-qty" type="number" min="0" step="any" max={line?.quantity} value={form.quantity} onChange={(e) => set('quantity', e.target.value)} className={inputCls} placeholder="0" />
          </div>
          <div>
            <label className={labelCls} htmlFor="dsp-date">Dispatch date</label>
            <input id="dsp-date" type="date" value={form.dispatchDate} onChange={(e) => set('dispatchDate', e.target.value)} className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className={labelCls} htmlFor="dsp-dest">Destination <span className="text-red-500">*</span></label>
            <select id="dsp-dest" value={form.destination} onChange={(e) => set('destination', e.target.value)} className={inputCls}>
              <option value="">Select a destination</option>
              {destinations.map((d) => <option key={d} value={d}>{d}</option>)}
              <option value={OTHER}>Other (customer site, address…)</option>
            </select>
            {form.destination === OTHER && (
              <input value={form.other} onChange={(e) => set('other', e.target.value)} className={`${inputCls} mt-1.5`} placeholder="Where is it going?" aria-label="Other destination" />
            )}
          </div>
          <div className="col-span-2">
            <label className={labelCls} htmlFor="dsp-job">Job Number <span className="text-red-500">*</span></label>
            <input id="dsp-job" value={form.jobNumber} onChange={(e) => set('jobNumber', e.target.value)} className={inputCls} placeholder="e.g. JOB-1024" />
          </div>
          <div className="col-span-2">
            <label className={labelCls} htmlFor="dsp-rem">Remarks <span className="text-gray-400 font-normal">(optional)</span></label>
            <textarea id="dsp-rem" rows={2} value={form.remarks} onChange={(e) => set('remarks', e.target.value)} className={`${inputCls} resize-none`} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">Cancel</button>
          <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50">
            {busy ? 'Saving…' : 'Confirm Dispatch'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default DispatchModal;
