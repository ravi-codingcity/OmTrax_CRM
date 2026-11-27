import { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import ReceiptModal from '../../components/Warehouse/ReceiptModal';
import IncomingDetailPanel from '../../components/Warehouse/IncomingDetailPanel';
import { PageHeader, ScopeNote, ErrorNote, Flash, Pager, Empty, SearchBox, LocationFilter } from '../../components/Warehouse/WarehouseUI';
import { useAuth } from '../../context/AuthContext';
import { warehouseAPI } from '../../services/api';
import { receiptStatusMeta, qty as fmtQty, fmtDate, canActAtLocation, apiError } from '../../config/warehouse';

const TABS = [
  { key: 'open', label: 'Awaiting' },
  { key: 'partially_received', label: 'Partly Received' },
  { key: 'received', label: 'Received' },
  { key: 'not_received', label: 'Not Received' },
  { key: 'all', label: 'All' },
];
const OPEN = ['pending', 'partially_received'];

// Incoming Stock — every purchase entry saved by Purchase appears here for its
// location, with no re-entry. Stock is added only when a delivery is confirmed.
const WarehouseIncoming = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState('open');
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [scope, setScope] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [detailId, setDetailId] = useState(null);
  const [receiveTarget, setReceiveTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await warehouseAPI.getIncoming({ status, search: search.trim() || undefined, location: location || undefined, page, limit: 30 });
      setRows(res.data.data || []);
      setCounts(res.data.counts || {});
      setScope(res.data.scope);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(apiError(err, 'Could not load incoming stock.'));
    } finally {
      setLoading(false);
    }
  }, [status, search, location, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);
  useEffect(() => { setPage(1); }, [status, search, location]);
  useEffect(() => {
    warehouseAPI.getLocations().then((r) => setLocations(r.data.data || [])).catch(() => {});
  }, []);

  const done = (_, message) => {
    setReceiveTarget(null);
    setDetailId(null);
    setFlash(message);
    setTimeout(() => setFlash(''), 3500);
    load();
  };

  const canReceive = (e) => OPEN.includes(e.receiptStatus) && canActAtLocation(user, e.storageLocation);

  return (
    <MainLayout>
      <PullToRefresh onRefresh={load} disabled={loading}>
        <div className="space-y-4">
          <PageHeader title="Incoming Stock" subtitle="Purchases on their way to your location — confirm what actually arrives" />
          <ScopeNote scope={scope} />
          <Flash>{flash}</Flash>
          <ErrorNote>{error}</ErrorNote>

          <div className="bg-white rounded-xl shadow-sm p-3 border border-gray-100 space-y-2.5">
            <div className="flex flex-wrap gap-1.5" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={status === t.key}
                  onClick={() => setStatus(t.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg ${status === t.key ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {t.label} <span className="opacity-75">{counts[t.key] ?? 0}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SearchBox value={search} onChange={setSearch} placeholder="Search item, supplier, invoice…" />
              <LocationFilter scope={scope} locations={locations} value={location} onChange={setLocation} />
            </div>
          </div>

          {!rows.length ? (
            <Empty>{loading ? 'Loading…' : status === 'open' ? 'Nothing is waiting to be received' : 'No purchases here'}</Empty>
          ) : (
            <>
              <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <table className="w-full table-fixed text-xs">
                  <colgroup>
                    <col style={{ width: 88 }} /><col /><col style={{ width: '12%' }} /><col style={{ width: '14%' }} />
                    <col style={{ width: 96 }} /><col style={{ width: 96 }} /><col style={{ width: 96 }} /><col style={{ width: 112 }} /><col style={{ width: 92 }} />
                  </colgroup>
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide bg-indigo-50 text-indigo-800">
                      <th className="px-2 py-2.5">Purchased</th>
                      <th className="px-2 py-2.5">Material</th>
                      <th className="px-2 py-2.5">Location</th>
                      <th className="px-2 py-2.5">Supplier / Invoice</th>
                      <th className="px-2 py-2.5 text-right">Ordered</th>
                      <th className="px-2 py-2.5 text-right">Received</th>
                      <th className="px-2 py-2.5 text-right">Expected</th>
                      <th className="px-2 py-2.5">Status</th>
                      <th className="px-2 py-2.5"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((e) => {
                      const rs = receiptStatusMeta(e.receiptStatus);
                      return (
                        <tr key={e._id} className="border-t border-gray-100 hover:bg-indigo-50/40">
                          <td className="px-2 py-2 text-gray-600 tabular-nums">{fmtDate(e.purchaseDate || e.createdAt)}</td>
                          <td className="px-2 py-2">
                            <button onClick={() => setDetailId(e._id)} className="text-left font-medium text-gray-800 hover:text-indigo-700 truncate block w-full" title={e.itemName}>{e.itemName}</button>
                            <p className="text-[10px] text-gray-400 truncate">by {e.createdByName || e.createdBy?.name || '—'}</p>
                          </td>
                          <td className="px-2 py-2 text-gray-600 truncate" title={e.storageLocation}>{e.storageLocation || '—'}</td>
                          <td className="px-2 py-2 text-gray-600">
                            <p className="truncate" title={e.supplier}>{e.supplier || '—'}</p>
                            {e.invoiceNumber && <p className="text-[10px] text-gray-400 font-mono truncate">{e.invoiceNumber}</p>}
                          </td>
                          <td className="px-2 py-2 text-right tabular-nums">{fmtQty(e.quantityPurchased)} <span className="text-gray-400">{e.unit}</span></td>
                          <td className="px-2 py-2 text-right tabular-nums text-green-700">{fmtQty(e.quantityReceived)}</td>
                          <td className="px-2 py-2 text-right tabular-nums font-semibold text-amber-700">{OPEN.includes(e.receiptStatus) ? fmtQty(e.quantityOutstanding) : '—'}</td>
                          <td className="px-2 py-2"><span className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${rs.badge}`}>{rs.label}</span></td>
                          <td className="px-2 py-2 text-right">
                            {canReceive(e) ? (
                              <button onClick={() => setReceiveTarget(e)} className="px-2.5 py-1 text-[11px] font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700">Receive</button>
                            ) : (
                              <button onClick={() => setDetailId(e._id)} className="px-2.5 py-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 rounded-md hover:bg-indigo-100">View</button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden space-y-2">
                {rows.map((e) => {
                  const rs = receiptStatusMeta(e.receiptStatus);
                  return (
                    <div key={e._id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <button onClick={() => setDetailId(e._id)} className="min-w-0 text-left">
                          <p className="font-semibold text-gray-800 text-sm truncate">{e.itemName}</p>
                          <p className="text-[11px] text-gray-500 truncate">{e.storageLocation || 'No location'} · {e.supplier || 'No supplier'}</p>
                        </button>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex-shrink-0 ${rs.badge}`}>{rs.label}</span>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                        <div className="bg-gray-50 rounded py-1"><p className="text-[13px] font-bold text-gray-800">{fmtQty(e.quantityPurchased)}</p><p className="text-[9px] text-gray-500">Ordered {e.unit}</p></div>
                        <div className="bg-gray-50 rounded py-1"><p className="text-[13px] font-bold text-green-700">{fmtQty(e.quantityReceived)}</p><p className="text-[9px] text-gray-500">Received</p></div>
                        <div className="bg-gray-50 rounded py-1"><p className="text-[13px] font-bold text-amber-700">{OPEN.includes(e.receiptStatus) ? fmtQty(e.quantityOutstanding) : '—'}</p><p className="text-[9px] text-gray-500">Expected</p></div>
                      </div>
                      {canReceive(e) && (
                        <button onClick={() => setReceiveTarget(e)} className="mt-2 w-full py-2 text-xs font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700">Confirm Delivery</button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          <Pager pagination={pagination} onPage={setPage} />

          {detailId && <IncomingDetailPanel entryId={detailId} onClose={() => setDetailId(null)} onReceive={(e) => { setDetailId(null); setReceiveTarget(e); }} />}
          {receiveTarget && <ReceiptModal entry={receiveTarget} onClose={() => setReceiveTarget(null)} onDone={done} />}
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default WarehouseIncoming;
