import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import DispatchModal from '../../components/Warehouse/DispatchModal';
import AdjustModal from '../../components/Warehouse/AdjustModal';
import MovementList from '../../components/Warehouse/MovementList';
import { PageHeader, ScopeNote, ErrorNote, Flash, Pager, Empty, SearchBox, LocationFilter, Drawer, selectCls } from '../../components/Warehouse/WarehouseUI';
import { warehouseAPI } from '../../services/api';
import { qty as fmtQty, stockStatus, fmtDateTime, apiError } from '../../config/warehouse';

const FILTERS = [
  { key: 'all', label: 'All stock lines' },
  { key: 'in_stock', label: 'In stock' },
  { key: 'low', label: 'Low (5 or fewer)' },
  { key: 'out', label: 'Out of stock' },
];

// Stock History drawer for one stock line
const LineHistory = ({ line, onClose }) => {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    warehouseAPI.getMovements({ balance: line._id, limit: 200 }).then((r) => setRows(r.data.data || [])).catch(() => setRows([]));
  }, [line._id]);
  return (
    <Drawer title={line.itemName} subtitle={`${line.locationName} · ${fmtQty(line.quantity)} ${line.unit} available`} onClose={onClose}>
      {rows === null ? <p className="text-sm text-gray-500 text-center py-6">Loading…</p> : <MovementList movements={rows} showLocation={false} />}
    </Drawer>
  );
};

// Stock — what each location holds, per material and unit.
const WarehouseStock = () => {
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(FILTERS.some((f) => f.key === params.get('filter')) ? params.get('filter') : 'all');
  const [location, setLocation] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [scope, setScope] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [dispatchLine, setDispatchLine] = useState(null);
  const [adjustLine, setAdjustLine] = useState(null);
  const [historyLine, setHistoryLine] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await warehouseAPI.getStock({
        search: search.trim() || undefined, filter: filter === 'all' ? undefined : filter, location: location || undefined, page, limit: 100,
      });
      setRows(res.data.data || []);
      setScope(res.data.scope);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(apiError(err, 'Could not load stock.'));
    } finally {
      setLoading(false);
    }
  }, [search, filter, location, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);
  useEffect(() => { setPage(1); }, [search, filter, location]);
  useEffect(() => {
    warehouseAPI.getLocations().then((r) => setLocations(r.data.data || [])).catch(() => {});
  }, []);

  const done = (_, message) => {
    setDispatchLine(null);
    setAdjustLine(null);
    setFlash(message);
    setTimeout(() => setFlash(''), 3500);
    load();
  };

  const btn = 'px-2 py-1 text-[11px] font-medium rounded-md';

  return (
    <MainLayout>
      <PullToRefresh onRefresh={load} disabled={loading}>
        <div className="space-y-4">
          <PageHeader title="Stock" subtitle="Available stock by material and location" />
          <ScopeNote scope={scope} />
          <Flash>{flash}</Flash>
          <ErrorNote>{error}</ErrorNote>

          <div className="bg-white rounded-xl shadow-sm p-3 border border-gray-100 flex flex-wrap items-center gap-2">
            <SearchBox value={search} onChange={setSearch} placeholder="Search material or location…" />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className={selectCls} aria-label="Stock level">
              {FILTERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </select>
            <LocationFilter scope={scope} locations={locations} value={location} onChange={setLocation} />
          </div>

          {!rows.length ? (
            <Empty>{loading ? 'Loading…' : 'No stock lines. Stock appears here once a delivery is received.'}</Empty>
          ) : (
            <>
              <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <table className="w-full table-fixed text-xs">
                  <colgroup>
                    <col /><col style={{ width: '13%' }} /><col style={{ width: 110 }} /><col style={{ width: 84 }} />
                    <col style={{ width: 84 }} /><col style={{ width: 84 }} /><col style={{ width: 84 }} /><col style={{ width: 200 }} />
                  </colgroup>
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide bg-indigo-50 text-indigo-800">
                      <th className="px-2 py-2.5">Material</th>
                      <th className="px-2 py-2.5">Location</th>
                      <th className="px-2 py-2.5 text-right">Available</th>
                      <th className="px-2 py-2.5 text-right">Received</th>
                      <th className="px-2 py-2.5 text-right">Dispatched</th>
                      <th className="px-2 py-2.5 text-right">Returned</th>
                      <th className="px-2 py-2.5 text-right" title="Adjustments in − out">Adjusted</th>
                      <th className="px-2 py-2.5"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((b) => {
                      const st = stockStatus(b.quantity);
                      const adj = (b.totalAdjustedIn || 0) - (b.totalAdjustedOut || 0);
                      return (
                        <tr key={b._id} className="border-t border-gray-100 hover:bg-indigo-50/40">
                          <td className="px-2 py-2">
                            <p className="font-medium text-gray-800 truncate" title={b.itemName}>{b.itemName}</p>
                            <p className="text-[10px] text-gray-400">Last movement {fmtDateTime(b.lastMovementAt)}</p>
                          </td>
                          <td className="px-2 py-2 text-gray-600 truncate" title={b.locationName}>{b.locationName}</td>
                          <td className="px-2 py-2 text-right"><span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${st.badge}`}>{fmtQty(b.quantity)}</span> <span className="text-gray-400">{b.unit}</span></td>
                          <td className="px-2 py-2 text-right tabular-nums">{fmtQty(b.totalReceived)}</td>
                          <td className="px-2 py-2 text-right tabular-nums text-blue-700">{fmtQty(b.totalDispatched)}</td>
                          <td className="px-2 py-2 text-right tabular-nums text-amber-700">{fmtQty(b.totalReturned)}</td>
                          <td className="px-2 py-2 text-right tabular-nums text-violet-700">{adj ? `${adj > 0 ? '+' : '−'}${fmtQty(Math.abs(adj))}` : '—'}</td>
                          <td className="px-2 py-2 text-right space-x-1 whitespace-nowrap">
                            {b.canAct && b.quantity > 0 && <button onClick={() => setDispatchLine(b)} className={`${btn} text-white bg-blue-600 hover:bg-blue-700`}>Dispatch</button>}
                            {b.canAct && <button onClick={() => setAdjustLine(b)} className={`${btn} text-violet-700 bg-violet-50 hover:bg-violet-100`}>Adjust</button>}
                            <button onClick={() => setHistoryLine(b)} className={`${btn} text-indigo-700 bg-indigo-50 hover:bg-indigo-100`}>History</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden space-y-2">
                {rows.map((b) => {
                  const st = stockStatus(b.quantity);
                  return (
                    <div key={b._id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-800 text-sm truncate">{b.itemName}</p>
                          <p className="text-[11px] text-gray-500 truncate">{b.locationName}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold flex-shrink-0 ${st.badge}`}>{fmtQty(b.quantity)} {b.unit}</span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">Received {fmtQty(b.totalReceived)} · Dispatched {fmtQty(b.totalDispatched)} · Returned {fmtQty(b.totalReturned)}</p>
                      <div className="mt-2 grid grid-cols-3 gap-1.5">
                        {b.canAct && b.quantity > 0 ? <button onClick={() => setDispatchLine(b)} className={`${btn} py-1.5 text-white bg-blue-600`}>Dispatch</button> : <span />}
                        {b.canAct ? <button onClick={() => setAdjustLine(b)} className={`${btn} py-1.5 text-violet-700 bg-violet-50`}>Adjust</button> : <span />}
                        <button onClick={() => setHistoryLine(b)} className={`${btn} py-1.5 text-indigo-700 bg-indigo-50`}>History</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          <Pager pagination={pagination} onPage={setPage} />

          {dispatchLine && <DispatchModal balance={dispatchLine} locations={locations} onClose={() => setDispatchLine(null)} onDone={done} />}
          {adjustLine && <AdjustModal balance={adjustLine} onClose={() => setAdjustLine(null)} onDone={done} />}
          {historyLine && <LineHistory line={historyLine} onClose={() => setHistoryLine(null)} />}
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default WarehouseStock;
