import { useState } from 'react';
import { formatQuantity, canModifyEntry, isCrmAdmin, createdByLabel, receiptStatusMeta, canDeleteEntry } from '../../config/purchase';

const fmtDate = (d) => {
  if (!d) return '—';
  const x = new Date(d);
  return isNaN(x.getTime()) ? '—' : `${String(x.getDate()).padStart(2, '0')}-${String(x.getMonth() + 1).padStart(2, '0')}-${x.getFullYear()}`;
};
const fmtDateTime = (d) => {
  if (!d) return '—';
  const x = new Date(d);
  return isNaN(x.getTime()) ? '—' : x.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const num = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });

// Compact key/value row
const Row = ({ label, value, mono = false }) => (
  <div className="flex items-baseline justify-between gap-3 py-1.5 border-b border-gray-50 last:border-0">
    <span className="text-[11px] text-gray-500 flex-shrink-0">{label}</span>
    <span className={`text-xs text-gray-800 text-right truncate ${mono ? 'font-mono' : 'font-medium'}`} title={typeof value === 'string' ? value : undefined}>
      {value || '—'}
    </span>
  </div>
);

// Compact colour-coded stat chip
const Stat = ({ label, value, color, bg }) => (
  <div className={`${bg} rounded-lg px-2 py-1.5 text-center`}>
    <p className={`text-sm font-bold ${color} leading-none`}>{value}</p>
    <p className="text-[9px] text-gray-500 mt-1 leading-none">{label}</p>
  </div>
);

const ACTION_META = {
  purchased: { label: 'Purchased', color: 'text-gray-700', dot: 'bg-gray-400' },
  received: { label: 'Received by Warehouse', color: 'text-green-700', dot: 'bg-green-500' },
  partially_received: { label: 'Part received by Warehouse', color: 'text-sky-700', dot: 'bg-sky-500' },
  receipt_closed: { label: 'Delivery closed short', color: 'text-sky-700', dot: 'bg-sky-500' },
  not_received: { label: 'Not Received', color: 'text-red-700', dot: 'bg-red-500' },
  dispatch: { label: 'Dispatched', color: 'text-blue-700', dot: 'bg-blue-500' },
  return: { label: 'Returned', color: 'text-amber-700', dot: 'bg-amber-500' },
  updated: { label: 'Updated', color: 'text-gray-600', dot: 'bg-gray-300' },
};

/**
 * Purchase "Record" drawer. Purchase sees the purchase and — read-only — what
 * the Warehouse confirmed receiving. Stock itself is managed in the Warehouse.
 */
const PurchaseDetailPanel = ({ entry, currentUser, onClose, onEdit, onDelete }) => {
  const [tab, setTab] = useState('details');

  const rs = receiptStatusMeta(entry.receiptStatus);
  const admin = isCrmAdmin(currentUser);
  const canEdit = canModifyEntry(currentUser, entry);
  const canDelete = admin && canDeleteEntry(entry);

  const receipts = [...(entry.receipts || [])].sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt));
  const activity = [...(entry.activity || [])].sort((a, b) => new Date(a.at) - new Date(b.at));
  const received = entry.quantityReceived ?? (entry.receiptStatus === 'received' ? entry.quantityPurchased : 0);
  const open = ['pending', 'partially_received'].includes(entry.receiptStatus);
  const expected = open ? Math.max(0, (entry.quantityPurchased || 0) - (received || 0)) : 0;
  const taxable = (Number(entry.quantityPurchased) || 0) * (Number(entry.unitPrice) || 0);
  const showActions = (canEdit && onEdit) || (canDelete && onDelete);

  const TABS = [
    { key: 'details', label: 'Details' },
    { key: 'receipts', label: `Receipts (${receipts.length})` },
    { key: 'activity', label: 'History' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="bg-white w-full sm:max-w-sm h-full shadow-2xl flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-200 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-sm font-semibold text-gray-800 truncate">{entry.itemName}</h2>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold flex-shrink-0 ${rs.badge}`}>{rs.label}</span>
            </div>
            <p className="text-[11px] text-gray-500 truncate mt-0.5">
              {entry.storageLocation || 'No location'} · {entry.supplier || 'No supplier'}
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 flex-shrink-0" aria-label="Close">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Pinned summary */}
        <div className="grid grid-cols-3 gap-1.5 px-4 py-2.5 bg-gray-50 border-b border-gray-200">
          <Stat label="Purchased" value={num(entry.quantityPurchased)} color="text-gray-800" bg="bg-white" />
          <Stat label="Received" value={num(received)} color="text-green-700" bg="bg-green-50" />
          <Stat label={open ? 'Still expected' : 'Short'} value={open ? num(expected) : num(entry.shortQuantity)} color="text-amber-700" bg="bg-amber-50" />
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 px-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 px-2 py-2 text-xs font-medium border-b-2 -mb-px transition-colors ${
                tab === t.key ? 'border-emerald-500 text-emerald-700' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {tab === 'details' && (
            <div className="space-y-3">
              <div>
                <Row label="Purchase Date" value={fmtDate(entry.purchaseDate)} />
                <Row label="Quantity" value={formatQuantity(entry.quantityPurchased, entry.unit)} />
                <Row label="Unit Price" value={inr(entry.unitPrice)} />
                {entry.gstRate != null && <Row label="Taxable Value" value={inr(taxable)} />}
                {entry.gstRate != null && <Row label={`GST (${entry.gstRate}%)`} value={inr(entry.gstAmount)} />}
                <Row label="Total Amount" value={inr(entry.totalAmount)} />
                <Row label="Invoice / Bill No." value={entry.invoiceNumber} mono />
                <Row label="Supplier / Vendor" value={entry.supplier} />
                <Row label="Receive At" value={entry.storageLocation} />
              </div>

              {/* Warehouse receipt status (read-only) */}
              <div className={`rounded-lg p-2.5 border ${entry.receiptStatus === 'received' ? 'bg-green-50 border-green-100' : entry.receiptStatus === 'not_received' ? 'bg-red-50 border-red-100' : entry.receiptStatus === 'partially_received' ? 'bg-sky-50 border-sky-100' : 'bg-amber-50 border-amber-100'}`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wide text-gray-400">Warehouse Receipt</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${rs.badge}`}>{rs.label}</span>
                </div>
                {entry.receiptStatus === 'pending' ? (
                  <p className="text-[11px] text-gray-600 mt-1">Waiting for the Warehouse at {entry.storageLocation || 'the location'} to confirm delivery.</p>
                ) : (
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[10px] text-gray-400">{entry.receiptStatus === 'not_received' ? 'Marked By' : 'Last Confirmed By'}</p>
                      <p className="text-[11px] text-gray-700">{entry.receivedByName || entry.receivedBy?.name || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400">Date &amp; Time</p>
                      <p className="text-[11px] text-gray-700">{fmtDateTime(entry.receivedAt)}</p>
                    </div>
                    {entry.receiptNote && <div className="col-span-2"><p className="text-[10px] text-gray-400">Note</p><p className="text-[11px] text-gray-700">{entry.receiptNote}</p></div>}
                    {entry.shortQuantity > 0 && (
                      <div className="col-span-2"><p className="text-[10px] text-gray-400">Shortfall</p><p className="text-[11px] text-gray-700">{formatQuantity(entry.shortQuantity, entry.unit)}{entry.discrepancyNote ? ` — ${entry.discrepancyNote}` : ''}</p></div>
                    )}
                  </div>
                )}
              </div>

              {entry.remarks && (
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">Remarks</p>
                  <p className="text-xs text-gray-700 whitespace-pre-wrap break-words">{entry.remarks}</p>
                </div>
              )}

              {/* Traceability */}
              <div className="bg-emerald-50/60 border border-emerald-100 rounded-lg p-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                    {createdByLabel(entry).charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-gray-800 truncate">{createdByLabel(entry)}</p>
                    <p className="text-[10px] text-gray-500">Created by</p>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-emerald-100 grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-gray-400">Created</p>
                    <p className="text-[11px] text-gray-700">{fmtDateTime(entry.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-gray-400">Last Updated</p>
                    <p className="text-[11px] text-gray-700">{fmtDateTime(entry.updatedAt)}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'receipts' && (
            receipts.length ? (
              <div className="space-y-2">
                {receipts.map((r) => (
                  <div key={r._id} className="border border-gray-100 rounded-lg p-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-gray-700">{fmtDate(r.receivedDate)}</p>
                      <p className="text-[10px] text-gray-400">by {r.byName || '—'}</p>
                      {r.note && <p className="text-[11px] text-gray-600 mt-0.5">{r.note}</p>}
                    </div>
                    <span className="text-sm font-bold text-green-700 whitespace-nowrap">+{num(r.quantity)}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-gray-400 text-center py-6">The Warehouse has not received anything yet</p>
          )}

          {tab === 'activity' && (
            activity.length ? (
              <ol className="relative border-l border-gray-200 ml-1.5 space-y-3">
                {activity.map((a, i) => {
                  const m = ACTION_META[a.action] || ACTION_META.updated;
                  return (
                    <li key={i} className="ml-3">
                      <span className={`absolute -left-[5px] mt-1 h-2.5 w-2.5 rounded-full ${m.dot} ring-2 ring-white`}></span>
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-xs font-semibold ${m.color}`}>{m.label}
                          {a.quantity != null && a.action !== 'updated' && <span className="font-normal text-gray-500"> · {num(a.quantity)}{a.jobNumber ? ` · Job #${a.jobNumber}` : ''}</span>}
                        </p>
                        <span className="text-[10px] text-gray-400 whitespace-nowrap">{fmtDateTime(a.at)}</span>
                      </div>
                      <p className="text-[10px] text-gray-500">{a.byName || '—'}{a.byRole ? ` (${a.byRole.replace('_', ' ')})` : ''}</p>
                      {a.note && <p className="text-[11px] text-gray-600 mt-0.5">{a.note}</p>}
                    </li>
                  );
                })}
              </ol>
            ) : <p className="text-xs text-gray-400 text-center py-6">No activity yet</p>
          )}
        </div>

        {showActions && (
          <div className="px-4 py-3 border-t border-gray-200 bg-white grid grid-cols-2 gap-2">
            {canEdit && onEdit && (
              <button onClick={() => onEdit(entry)} className="px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg hover:bg-emerald-100 flex items-center justify-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                Edit
              </button>
            )}
            {canDelete && onDelete && (
              <button onClick={() => onDelete(entry)} className="px-3 py-2 text-xs font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100 flex items-center justify-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PurchaseDetailPanel;
