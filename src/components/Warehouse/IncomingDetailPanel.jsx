import { useState, useEffect } from 'react';
import { warehouseAPI } from '../../services/api';
import { receiptStatusMeta, formatQuantity, qty as fmtQty, fmtDate, fmtDateTime, apiError } from '../../config/warehouse';
import { Drawer, Row, ErrorNote } from './WarehouseUI';

const ACTION_LABEL = {
  purchased: 'Purchase recorded', received: 'Received', partially_received: 'Part received',
  receipt_closed: 'Closed short', not_received: 'Not received', updated: 'Updated by Purchase',
  dispatch: 'Dispatched (before Warehouse)', return: 'Returned (before Warehouse)',
};

const OPEN = ['pending', 'partially_received'];

// One incoming purchase as the Warehouse sees it: what was bought, what has
// arrived so far, and the trail of who did what.
const IncomingDetailPanel = ({ entryId, onClose, onReceive }) => {
  const [entry, setEntry] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    warehouseAPI.getIncomingEntry(entryId)
      .then((res) => live && setEntry(res.data.data))
      .catch((err) => live && setError(apiError(err, 'Could not load this purchase.')));
    return () => { live = false; };
  }, [entryId]);

  if (!entry) {
    return (
      <Drawer title="Incoming purchase" onClose={onClose}>
        {error ? <ErrorNote>{error}</ErrorNote> : <p className="text-sm text-gray-500 py-6 text-center">Loading…</p>}
      </Drawer>
    );
  }

  const rs = receiptStatusMeta(entry.receiptStatus);
  const open = OPEN.includes(entry.receiptStatus);
  const receipts = [...(entry.receipts || [])].sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt));
  const activity = [...(entry.activity || [])].sort((a, b) => new Date(a.at) - new Date(b.at));

  return (
    <Drawer
      title={entry.itemName}
      subtitle={<><span className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-semibold mr-1 ${rs.badge}`}>{rs.label}</span>{entry.storageLocation || 'No location'} · {entry.supplier || 'No supplier'}</>}
      onClose={onClose}
      footer={open && entry.canAct && onReceive ? (
        <button onClick={() => onReceive(entry)} className="w-full px-3 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
          Confirm Delivery
        </button>
      ) : null}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="bg-gray-50 rounded-lg py-1.5"><p className="text-sm font-bold text-gray-800">{fmtQty(entry.quantityPurchased)}</p><p className="text-[9px] text-gray-500">Purchased</p></div>
          <div className="bg-green-50 rounded-lg py-1.5"><p className="text-sm font-bold text-green-700">{fmtQty(entry.quantityReceived)}</p><p className="text-[9px] text-gray-500">Received</p></div>
          <div className="bg-amber-50 rounded-lg py-1.5"><p className="text-sm font-bold text-amber-700">{open ? fmtQty(entry.quantityOutstanding) : '—'}</p><p className="text-[9px] text-gray-500">Still expected</p></div>
        </div>

        {entry.shortQuantity > 0 && (
          <div className="bg-sky-50 border border-sky-100 rounded-lg p-2.5 text-xs text-sky-900">
            Closed {formatQuantity(entry.shortQuantity, entry.unit)} short{entry.discrepancyNote ? ` — ${entry.discrepancyNote}` : ''}
          </div>
        )}
        {entry.receiptStatus === 'not_received' && (
          <div className="bg-red-50 border border-red-100 rounded-lg p-2.5 text-xs text-red-800">
            Marked not received by {entry.receivedByName || '—'} on {fmtDateTime(entry.receivedAt)}{entry.receiptNote ? ` — ${entry.receiptNote}` : ''}
          </div>
        )}

        <div>
          <Row label="Purchase date" value={fmtDate(entry.purchaseDate)} />
          <Row label="Unit" value={entry.unit} />
          <Row label="Supplier / Vendor" value={entry.supplier} />
          <Row label="Invoice / Bill No." value={entry.invoiceNumber} mono />
          <Row label="Receive at" value={entry.storageLocation} />
          <Row label="Recorded by (Purchase)" value={entry.createdByName || entry.createdBy?.name} />
          <Row label="Purchase Entry ID" value={entry._id} mono />
        </div>
        {entry.remarks && (
          <div className="bg-gray-50 rounded-lg p-2.5">
            <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">Purchase remarks</p>
            <p className="text-xs text-gray-700 whitespace-pre-wrap break-words">{entry.remarks}</p>
          </div>
        )}

        <div>
          <h3 className="text-xs font-semibold text-gray-700 mb-1.5">Receipts ({receipts.length})</h3>
          {receipts.length ? (
            <div className="space-y-1.5">
              {receipts.map((r) => (
                <div key={r._id} className="border border-gray-100 rounded-lg p-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-gray-700">{fmtDate(r.receivedDate)} · {r.byName || '—'}</p>
                    {r.note && <p className="text-[11px] text-gray-500 mt-0.5">{r.note}</p>}
                  </div>
                  <span className="text-sm font-bold text-green-700 whitespace-nowrap">+{fmtQty(r.quantity)}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-xs text-gray-400">Nothing received yet</p>}
        </div>

        <div>
          <h3 className="text-xs font-semibold text-gray-700 mb-1.5">History</h3>
          <ol className="relative border-l border-gray-200 ml-1.5 space-y-2.5">
            {activity.map((a, i) => (
              <li key={i} className="ml-3">
                <span className="absolute -left-[5px] mt-1 h-2.5 w-2.5 rounded-full bg-indigo-400 ring-2 ring-white"></span>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-gray-700">
                    {ACTION_LABEL[a.action] || a.action}
                    {a.quantity != null && a.action !== 'updated' && <span className="font-normal text-gray-500"> · {fmtQty(a.quantity)}</span>}
                  </p>
                  <span className="text-[10px] text-gray-400 whitespace-nowrap">{fmtDateTime(a.at)}</span>
                </div>
                <p className="text-[10px] text-gray-500">{a.byName || '—'}</p>
                {a.note && <p className="text-[11px] text-gray-600 mt-0.5">{a.note}</p>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Drawer>
  );
};

export default IncomingDetailPanel;
