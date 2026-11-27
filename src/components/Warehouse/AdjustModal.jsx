import { useState } from 'react';
import { warehouseAPI } from '../../services/api';
import { qty as fmtQty, newRequestId, apiError } from '../../config/warehouse';
import { Modal, ErrorNote, inputCls, labelCls } from './WarehouseUI';

// Correct a stock line (physical count difference, damage, a mistaken entry).
// History is never edited: the correction is its own movement with a reason.
const AdjustModal = ({ balance, onClose, onDone }) => {
  const [requestId] = useState(newRequestId);
  const [form, setForm] = useState({ direction: 'out', quantity: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const q = Number(form.quantity);
  const after = form.quantity === '' ? null : Math.round((balance.quantity + (form.direction === 'in' ? q : -q)) * 1000) / 1000;

  const submit = async (e) => {
    e.preventDefault();
    if (!(q > 0)) return setError('Enter a quantity greater than 0');
    if (form.direction === 'out' && q > balance.quantity) return setError(`Only ${fmtQty(balance.quantity)} ${balance.unit || ''} available`);
    if (!form.reason.trim()) return setError('A reason is required');
    setBusy(true);
    setError('');
    try {
      const res = await warehouseAPI.adjust({ balanceId: balance._id, direction: form.direction, quantity: q, reason: form.reason.trim(), requestId });
      onDone(res.data.data, 'Stock adjusted.');
    } catch (err) {
      setError(apiError(err, 'Could not adjust the stock.'));
      setBusy(false);
    }
  };

  const toggle = (dir, label) => (
    <button
      type="button"
      onClick={() => set('direction', dir)}
      aria-pressed={form.direction === dir}
      className={`flex-1 px-3 py-2 text-sm font-medium rounded-md border ${form.direction === dir ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-gray-700 border-gray-300'}`}
    >
      {label}
    </button>
  );

  return (
    <Modal title="Adjust Stock" onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="p-4 space-y-3">
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-xs text-gray-600">
          <span className="font-medium text-gray-800">{balance.itemName}</span> · {balance.locationName}
          <span className="block mt-0.5">Current stock: <span className="font-semibold text-gray-800">{fmtQty(balance.quantity)} {balance.unit}</span></span>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2">{toggle('out', 'Remove stock')}{toggle('in', 'Add stock')}</div>
        <div>
          <label className={labelCls} htmlFor="adj-qty">Quantity <span className="text-red-500">*</span></label>
          <input id="adj-qty" type="number" min="0" step="any" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} className={inputCls} placeholder="0" />
          {after !== null && q > 0 && <p className="text-[11px] text-gray-500 mt-1">Stock after: {fmtQty(after)} {balance.unit}</p>}
        </div>
        <div>
          <label className={labelCls} htmlFor="adj-why">Reason <span className="text-red-500">*</span></label>
          <textarea id="adj-why" rows={2} value={form.reason} onChange={(e) => set('reason', e.target.value)} className={`${inputCls} resize-none`} placeholder="e.g. physical count on 04-11 found 3 less; damaged in storage" />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">Cancel</button>
          <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-violet-600 rounded-md hover:bg-violet-700 disabled:opacity-50">
            {busy ? 'Saving…' : 'Save Adjustment'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AdjustModal;
