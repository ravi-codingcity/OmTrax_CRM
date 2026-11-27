import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import CollapsibleSection from '../../components/Common/CollapsibleSection';
import MovementList from '../../components/Warehouse/MovementList';
import { PageHeader, ScopeNote, ErrorNote, LocationFilter, SearchBox } from '../../components/Warehouse/WarehouseUI';
import { warehouseAPI } from '../../services/api';
import { qty as fmtQty, stockStatus, apiError } from '../../config/warehouse';
import { roleTitle } from '../../config/purchase';

// Warehouse Dashboard — every figure comes from the stock ledger, the stock
// balances and the purchase entries still awaiting receipt.
const WarehouseDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [scope, setScope] = useState(null);
  const [locations, setLocations] = useState([]);
  const [location, setLocation] = useState('');
  const [materialSearch, setMaterialSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, l] = await Promise.all([
        warehouseAPI.getStats(location ? { location } : {}),
        warehouseAPI.getLocations(),
      ]);
      setData(s.data.data);
      setScope(s.data.scope);
      setLocations(l.data.data || []);
    } catch (err) {
      setError(apiError(err, 'Could not load the Warehouse dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [location]);
  useEffect(() => { load(); }, [load]);

  const d = data || {};
  const cards = [
    { label: 'Available Stock', value: fmtQty(d.availableStock), color: 'text-green-600', to: '/warehouse/stock' },
    { label: 'Incoming Stock', value: fmtQty(d.incomingStock), color: 'text-amber-600', to: '/warehouse/incoming', hint: 'still expected' },
    { label: 'Outgoing Stock', value: fmtQty(d.outgoingStock), color: 'text-blue-600', to: '/warehouse/dispatches', hint: 'dispatched, not back' },
    { label: 'Materials', value: d.totalMaterials ?? 0, color: 'text-gray-800', to: '/warehouse/stock', hint: 'held in stock' },
    { label: 'Stock Received', value: fmtQty(d.stockReceived), color: 'text-emerald-600', to: '/warehouse/movements?type=receipt' },
    { label: 'Pending Confirmation', value: d.pendingConfirmation ?? 0, color: 'text-amber-600', to: '/warehouse/incoming', hint: d.partiallyReceived ? `${d.partiallyReceived} partly received` : 'deliveries' },
    { label: 'Stock Dispatched', value: fmtQty(d.stockDispatched), color: 'text-blue-600', to: '/warehouse/dispatches' },
    { label: 'Stock Returned', value: fmtQty(d.stockReturned), color: 'text-amber-700', to: '/warehouse/returns' },
  ];

  const materials = useMemo(() => {
    const term = materialSearch.trim().toLowerCase();
    return (d.materialSummary || []).filter((m) => !term || m.itemName.toLowerCase().includes(term));
  }, [d.materialSummary, materialSearch]);

  return (
    <MainLayout>
      <PullToRefresh onRefresh={load} disabled={loading}>
        <div className="space-y-4 sm:space-y-5">
          <PageHeader title="Warehouse Dashboard" subtitle={`${roleTitle(user?.role)} · Stock, incoming deliveries and movements`}>
            <LocationFilter scope={scope} locations={locations} value={location} onChange={setLocation} />
          </PageHeader>
          <ScopeNote scope={scope} />
          <ErrorNote>{error}</ErrorNote>

          {d.legacyUnmigrated > 0 && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2.5 rounded-lg text-sm">
              <b>{d.legacyUnmigrated}</b> purchase entr{d.legacyUnmigrated === 1 ? 'y was' : 'ies were'} received before the Warehouse
              Department existed and {d.legacyUnmigrated === 1 ? 'is' : 'are'} not in stock yet. Run the one-time stock migration on the
              server (<code className="text-xs">node scripts/migrateWarehouse.js --apply</code>).
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            {cards.map((c) => (
              <button key={c.label} onClick={() => navigate(c.to)} className="bg-white rounded-xl shadow-sm p-3 text-center border border-gray-100 hover:border-indigo-300 hover:shadow transition">
                <p className={`text-lg sm:text-2xl font-bold ${c.color}`}>{c.value}</p>
                <p className="text-[11px] sm:text-xs text-gray-600 mt-0.5">{c.label}</p>
                {c.hint && <p className="text-[10px] text-gray-400">{c.hint}</p>}
              </button>
            ))}
          </div>

          {(d.lowStockLines > 0 || d.outOfStockLines > 0) && (
            <button onClick={() => navigate('/warehouse/stock?filter=low')} className="w-full text-left bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-xl text-sm flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              {d.lowStockLines > 0 && <span><b>{d.lowStockLines}</b> stock line(s) low (5 or fewer)</span>}
              {d.outOfStockLines > 0 && <span>· <b>{d.outOfStockLines}</b> out of stock</span>}
            </button>
          )}

          <CollapsibleSection title="Location-wise Stock" badge={(d.locationSummary || []).length} defaultOpen>
            {(d.locationSummary || []).length ? (
              <div className="overflow-x-auto -mx-1">
                <table className="w-full text-xs min-w-[560px]">
                  <thead>
                    <tr className="text-left text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-200">
                      <th className="px-2 py-2">Location</th>
                      <th className="px-2 py-2 text-center">Materials</th>
                      <th className="px-2 py-2 text-right">Available</th>
                      <th className="px-2 py-2 text-right">Incoming</th>
                      <th className="px-2 py-2 text-right">Received</th>
                      <th className="px-2 py-2 text-right">Dispatched</th>
                      <th className="px-2 py-2 text-right">Returned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {d.locationSummary.map((l) => (
                      <tr key={l.locationName} className="hover:bg-gray-50">
                        <td className="px-2 py-2 font-medium text-gray-800">{l.locationName}</td>
                        <td className="px-2 py-2 text-center tabular-nums">{l.materials}</td>
                        <td className="px-2 py-2 text-right tabular-nums font-semibold text-green-700">{fmtQty(l.available)}</td>
                        <td className="px-2 py-2 text-right tabular-nums text-amber-700">{fmtQty(l.incoming)}{l.pendingDeliveries ? <span className="text-gray-400"> ({l.pendingDeliveries})</span> : ''}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{fmtQty(l.received)}</td>
                        <td className="px-2 py-2 text-right tabular-nums text-blue-700">{fmtQty(l.dispatched)}</td>
                        <td className="px-2 py-2 text-right tabular-nums text-amber-700">{fmtQty(l.returned)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[10px] text-gray-400 mt-2 px-2">Quantities add up different units; see Material-wise Stock or Stock for per-unit figures.</p>
              </div>
            ) : <p className="text-sm text-gray-500 text-center py-4">No stock or incoming deliveries yet</p>}
          </CollapsibleSection>

          <CollapsibleSection title="Material-wise Stock" badge={(d.materialSummary || []).length}>
            <div className="mb-2"><SearchBox value={materialSearch} onChange={setMaterialSearch} placeholder="Search material…" /></div>
            {materials.length ? (
              <div className="overflow-x-auto -mx-1">
                <table className="w-full text-xs min-w-[560px]">
                  <thead>
                    <tr className="text-left text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-200">
                      <th className="px-2 py-2">Material</th>
                      <th className="px-2 py-2">Unit</th>
                      <th className="px-2 py-2 text-right">Available</th>
                      <th className="px-2 py-2 text-right">Incoming</th>
                      <th className="px-2 py-2">Where</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {materials.map((m) => {
                      const st = stockStatus(m.available);
                      return (
                        <tr key={`${m.itemName}|${m.unit}`} className="hover:bg-gray-50 align-top">
                          <td className="px-2 py-2 font-medium text-gray-800">{m.itemName}</td>
                          <td className="px-2 py-2 text-gray-500">{m.unit || '—'}</td>
                          <td className="px-2 py-2 text-right"><span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${st.badge}`}>{fmtQty(m.available)}</span></td>
                          <td className="px-2 py-2 text-right tabular-nums text-amber-700">{m.incoming ? fmtQty(m.incoming) : '—'}</td>
                          <td className="px-2 py-2 text-gray-500">{m.locations.length ? m.locations.map((l) => `${l.locationName} ${fmtQty(l.quantity)}`).join(' · ') : 'Not received yet'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-gray-500 text-center py-4">No materials</p>}
          </CollapsibleSection>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800">Recent Stock Movements</h3>
              <button onClick={() => navigate('/warehouse/movements')} className="text-xs text-indigo-600 hover:text-indigo-700 font-medium">View all →</button>
            </div>
            <MovementList movements={d.recentMovements || []} />
          </div>
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default WarehouseDashboard;
