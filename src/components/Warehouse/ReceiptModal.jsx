import { useState } from 'react';
import { warehouseAPI } from '../../services/api';
import { formatQuantity, qty as fmtQty, todayInput, newRequestId, apiError } from '../../config/warehouse';
import { Modal, ErrorNote, Row, inputCls, labelCls } from './WarehouseUI';

// Confirm what physically arrived against a purchase entry. The confirmed
// quantity — and only that — is added to the location's stock. A delivery can
// arrive in parts; the rest stays incoming until it arrives or the delivery is
// closed short with a reason.
const ReceiptModal = ({ entry, onClose, onDone }) => {
  const outstanding = entry.quantityOutstanding ?? Math.max(0, (entry.quantityPurchased || 0) - (entry.quantityReceived || 0));
  const nothingYet = !(entry.quantityReceived > 0);

  const [requestId] = useState(newRequestId);
  const [form, setForm] = useState({
    quantity: String(outstanding), receivedDate: todayInput(), note: '', closeShort: false, discrepancyNote: '',
  });
  const [busy, setBusy] = useState(null); // 'receive' | 'not_received'
  const [error, setError] = useState('');

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const q = Number(form.quantity);
  const partial = form.quantity !== '' && q >= 0 && q < outstanding;
  const short = partial ? Math.round((outstanding - q) * 1000) / 1000 : 0;

  const receive = async (e) => {
    e.preventDefault();
    if (form.quantity === '' || !(q >= 0)) return setError('Enter the quantity received');
    if (q > outstanding) return setError(`Only ${fmtQty(outstanding)} is still expected`);
    if (q === 0 && !form.closeShort) return setError('Enter the quantity received');
    if (partial && form.closeShort && !form.discrepancyNote.trim()) return setError('Explain the shortfall before closing the delivery');
    setBusy('receive');
    setError('');
    try {
      const res = await warehouseAPI.receive(entry._id, {
        quantity: q,
        receivedDate: form.receivedDate,
        note: form.note.trim(),
        closeShort: partial && form.closeShort,
        discrepancyNote: form.discrepancyNote.trim(),
        requestId,
      });
      onDone(res.data.data, partial && !form.closeShort ? 'Part of the delivery received.' : 'Delivery received.');
    } catch (err) {
      setError(apiError(err, 'Could not record the receipt.'));
      setBusy(null);
    }
  };

  const notReceived = async () => {
    setBusy('not_received');
    setError('');
    try {
      const res = await warehouseAPI.notReceived(entry._id, { note: form.note.trim() });
      onDone(res.data.data, 'Marked not received.');
    } catch (err) {
      setError(apiError(err, 'Could not update the delivery.'));
      setBusy(null);
    }
  };

  return (
    <Modal title="Confirm Delivery" onClose={onClose} busy={!!busy}>
      <form onSubmit={receive} className="p-4 space-y-3">
        <div className="bg-gray-50 rounded-lg px-3 py-1.5">
          <Row label="Item" value={entry.itemName} />
          <Row label="Location" value={entry.storageLocation} />
          <Row label="Supplier" value={entry.supplier} />
          <Row label="Invoice" value={entry.invoiceNumber} mono />
          <Row label="Purchased" value={formatQuantity(entry.quantityPurchased, entry.unit)} />
          {!nothingYet && <Row label="Already received" value={formatQuantity(entry.quantityReceived, entry.unit)} />}
          <Row label="Still expected" value={formatQuantity(outstanding, entry.unit)} />
        </div>

        <ErrorNote>{error}</ErrorNote>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="rcv-qty">Quantity received <span className="text-red-500">*</span></label>
            <input id="rcv-qty" type="number" min="0" step="any" max={outstanding} value={form.quantity} onChange={(e) => set('quantity', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="rcv-date">Received on</label>
            <input id="rcv-date" type="date" value={form.receivedDate} max={todayInput()} onChange={(e) => set('receivedDate', e.target.value)} className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className={labelCls} htmlFor="rcv-note">Note <span className="text-gray-400 font-normal">(optional)</span></label>
            <textarea id="rcv-note" rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} className={`${inputCls} resize-none`} placeholder="e.g. 2 boxes damaged, rest received" />
          </div>
        </div>

        {partial && (
          <div className="border border-sky-200 bg-sky-50 rounded-lg p-3 space-y-2">
            <p className="text-xs text-sky-900">
              {fmtQty(short)} {entry.unit || ''} less than expected.{' '}
              {form.closeShort ? 'The delivery will be closed with this shortfall recorded.' : 'The rest stays as incoming stock until it arrives.'}
            </p>
            <label className="flex items-center gap-2 text-xs text-gray-700">
              <input type="checkbox" checked={form.closeShort} onChange={(e) => set('closeShort', e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-indigo-600" />
              Nothing more will arrive — close the delivery short
            </label>
            {form.closeShort && (
              <div>
                <label className={labelCls} htmlFor="rcv-disc">Reason for the shortfall <span className="text-red-500">*</span></label>
                <input id="rcv-disc" value={form.discrepancyNote} onChange={(e) => set('discrepancyNote', e.target.value)} className={inputCls} placeholder="e.g. supplier short-shipped 20" />
              </div>
            )}
          </div>
        )}

        <div className={`grid ${nothingYet ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1`}>
          {nothingYet && (
            <button type="button" onClick={notReceived} disabled={!!busy} className="px-4 py-2.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50">
              {busy === 'not_received' ? 'Saving…' : 'Not Received'}
            </button>
          )}
          <button type="submit" disabled={!!busy} className="px-4 py-2.5 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50">
            {busy === 'receive' ? 'Saving…' : partial && !form.closeShort ? 'Receive Part' : 'Confirm Receipt'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ReceiptModal;
