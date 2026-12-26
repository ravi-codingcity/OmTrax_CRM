import { useState } from 'react';
import { mirAPI } from '../../services/api';
import { num, newRequestId, apiError } from '../../config/jobs';
import { todayInput } from '../../config/warehouse';
import { Modal, ErrorNote, inputCls, labelCls } from '../Warehouse/WarehouseUI';

// The Warehouse confirms an MIR sheet:
//  - dispatch: what actually goes out now, per material (never more than in
//    stock or still pending). Stock is deducted on confirmation.
//  - return: what actually came back — usable (back into stock) and damaged /
//    missing (recorded, not stocked).
// Only lines at the user's own location (all for Admin / Director) are shown.
const ConfirmMirModal = ({ mir, onClose, onDone }) => {
  const isReturn = mir.type === 'return';
  const [requestId] = useState(newRequestId);
  const lines = mir.items.filter((i) => i.canAct && (isReturn ? i.status === 'pending' : i.requestedQuantity - i.dispatchedQuantity > 1e-9));
  const [rows, setRows] = useState(() => Object.fromEntries(lines.map((i) => [i._id, isReturn
    ? { usable: String(i.returnQuantity), damaged: '0', remarks: '' }
    : { quantity: String(Math.max(0, Math.min(i.requestedQuantity - i.dispatchedQuantity, i.available || 0))) }])));
  const [date, setDate] = useState(todayInput());
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState([]);
  const set = (id, k, v) => setRows((p) => ({ ...p, [id]: { ...p[id], [k]: v } }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    let payload;
    if (isReturn) {
      for (const i of lines) {
        const r = rows[i._id];
        const total = (Number(r.usable) || 0) + (Number(r.damaged) || 0);
        if (total > i.returnQuantity) return setError(`${i.itemName}: usable + damaged is more than the ${num(i.returnQuantity)} on this return`);
        if (total < i.returnQuantity && !r.remarks.trim() && !remarks.trim()) return setError(`${i.itemName}: explain the missing quantity in a remark`);
        if (Number(r.damaged) > 0 && !r.remarks.trim() && !remarks.trim()) return setError(`${i.itemName}: add a remark about the damaged material`);
      }
      payload = { returnDate: date, remarks: remarks.trim(), requestId, items: lines.map((i) => ({ itemId: i._id, usableQuantity: Number(rows[i._id].usable) || 0, damagedQuantity: Number(rows[i._id].damaged) || 0, remarks: rows[i._id].remarks.trim() })) };
    } else {
      const chosen = lines.filter((i) => Number(rows[i._id].quantity) > 0);
      if (!chosen.length) return setError('Enter the quantity being dispatched for at least one material');
      const over = chosen.find((i) => Number(rows[i._id].quantity) > i.available);
      if (over) return setError(`${over.itemName}: only ${num(over.available)} ${over.unit} in stock at ${over.locationName}`);
      payload = { dispatchDate: date, remarks: remarks.trim(), requestId, items: chosen.map((i) => ({ itemId: i._id, quantity: Number(rows[i._id].quantity) })) };
    }
    setBusy(true);
    try {
      const res = isReturn ? await mirAPI.confirmReturn(mir._id, payload) : await mirAPI.confirmDispatch(mir._id, payload);
      // Lines that could not go through are reported by the page
      onDone(res.data.data.mir, res.data.message, res.data.data.failed || []);
    } catch (err) {
      setError(apiError(err, 'Could not confirm.'));
      setFailed(err?.response?.data?.failed || []);
      setBusy(false);
    }
  };

  return (
    <Modal title={isReturn ? `Confirm Return · ${mir.mirNumber}` : `Confirm Dispatch · ${mir.mirNumber}`} onClose={onClose} busy={busy} wide>
      <form onSubmit={submit} className="p-4 space-y-3">
        <p className="text-xs text-gray-600 break-words">
          Job <b>{mir.jobNumber}</b> · {mir.job?.clientName} · {mir.job?.origin} → {mir.job?.destination}
        </p>
        <ErrorNote>{error}</ErrorNote>
        {failed.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 rounded-md text-xs space-y-0.5">
            {failed.map((f) => <p key={f.itemId}>{f.message}</p>)}
          </div>
        )}
        {!lines.length && <p className="text-sm text-gray-500">Nothing on this sheet is waiting on your location.</p>}
        <div className="space-y-2">
          {lines.map((i) => (
            <div key={i._id} className="border border-gray-200 rounded-lg p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-800">{i.itemName}</p>
                  <p className="text-[10px] text-gray-500">{i.locationName} · {i.unit || '—'}</p>
                </div>
                <div className="text-right text-[10px] text-gray-600 leading-tight">
                  {isReturn ? (
                    <><p>Dispatched <b>{num(i.dispatchedSnapshot)}</b></p><p>To receive <b>{num(i.returnQuantity)}</b></p></>
                  ) : (
                    <><p>Requested <b>{num(i.requestedQuantity)}</b> · Sent <b>{num(i.dispatchedQuantity)}</b></p><p>Pending <b className="text-amber-700">{num(i.requestedQuantity - i.dispatchedQuantity)}</b> · In stock <b className={i.available > 0 ? 'text-green-700' : 'text-red-600'}>{num(i.available)}</b></p></>
                  )}
                </div>
              </div>
              {isReturn ? (
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className={labelCls} htmlFor={`us-${i._id}`}>Usable (to stock)</label>
                    <input id={`us-${i._id}`} type="number" min="0" step="any" value={rows[i._id].usable} onChange={(e) => set(i._id, 'usable', e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor={`dm-${i._id}`}>Damaged / unusable</label>
                    <input id={`dm-${i._id}`} type="number" min="0" step="any" value={rows[i._id].damaged} onChange={(e) => set(i._id, 'damaged', e.target.value)} className={inputCls} />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls} htmlFor={`rm-${i._id}`}>
                      Remarks{' '}<span className="text-gray-400 font-normal">· missing {num(Math.max(0, i.returnQuantity - (Number(rows[i._id].usable) || 0) - (Number(rows[i._id].damaged) || 0)))}</span>
                    </label>
                    <input id={`rm-${i._id}`} value={rows[i._id].remarks} maxLength={500} onChange={(e) => set(i._id, 'remarks', e.target.value)} className={inputCls} placeholder="Needed for damaged / missing" />
                  </div>
                </div>
              ) : (
                <div className="mt-2 max-w-[200px]">
                  <label className={labelCls} htmlFor={`dq-${i._id}`}>Dispatch now</label>
                  <input id={`dq-${i._id}`} type="number" min="0" step="any" value={rows[i._id].quantity} onChange={(e) => set(i._id, 'quantity', e.target.value)} className={inputCls} />
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className={labelCls} htmlFor="cf-date">{isReturn ? 'Received on' : 'Dispatch date'}</label>
            <input id="cf-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="cf-remarks">Remarks</label>
            <input id="cf-remarks" value={remarks} maxLength={500} onChange={(e) => setRemarks(e.target.value)} className={inputCls} placeholder={isReturn ? 'Overall note on the return' : 'e.g. vehicle, driver'} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">Close</button>
          <button type="submit" disabled={busy || !lines.length} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:opacity-50">
            {busy ? 'Saving…' : isReturn ? 'Confirm Return' : 'Confirm Dispatch'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ConfirmMirModal;
