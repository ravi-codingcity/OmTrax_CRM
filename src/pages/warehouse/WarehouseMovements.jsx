import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import MovementList from '../../components/Warehouse/MovementList';
import { PageHeader, ScopeNote, ErrorNote, Pager, SearchBox, LocationFilter, selectCls } from '../../components/Warehouse/WarehouseUI';
import { warehouseAPI } from '../../services/api';
import { MOVEMENT_TYPES, apiError } from '../../config/warehouse';

// Stock History — the complete, unedited ledger of every stock movement.
const WarehouseMovements = () => {
  const [params] = useSearchParams();
  const [type, setType] = useState(MOVEMENT_TYPES.some((t) => t.value === params.get('type')) ? params.get('type') : '');
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [scope, setScope] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await warehouseAPI.getMovements({
        type: type || undefined, search: search.trim() || undefined, location: location || undefined,
        from: from || undefined, to: to || undefined, page, limit: 50,
      });
      setRows(res.data.data || []);
      setScope(res.data.scope);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(apiError(err, 'Could not load stock history.'));
    } finally {
      setLoading(false);
    }
  }, [type, search, location, from, to, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);
  useEffect(() => { setPage(1); }, [type, search, location, from, to]);
  useEffect(() => {
    warehouseAPI.getLocations().then((r) => setLocations(r.data.data || [])).catch(() => {});
  }, []);

  return (
    <MainLayout>
      <PullToRefresh onRefresh={load} disabled={loading}>
        <div className="space-y-4">
          <PageHeader title="Stock History" subtitle="Every receipt, dispatch, return and adjustment — with the stock before and after" />
          <ScopeNote scope={scope} />
          <ErrorNote>{error}</ErrorNote>

          <div className="bg-white rounded-xl shadow-sm p-3 border border-gray-100 flex flex-wrap items-center gap-2">
            <SearchBox value={search} onChange={setSearch} placeholder="Search material, Job No., invoice, person…" />
            <select value={type} onChange={(e) => setType(e.target.value)} className={selectCls} aria-label="Movement type">
              <option value="">All movements</option>
              {MOVEMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <LocationFilter scope={scope} locations={locations} value={location} onChange={setLocation} />
            <div className="flex items-center gap-1.5">
              <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="px-2 py-1.5 text-xs border border-gray-200 rounded-lg" aria-label="From date" />
              <span className="text-gray-400 text-xs">to</span>
              <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="px-2 py-1.5 text-xs border border-gray-200 rounded-lg" aria-label="To date" />
            </div>
          </div>

          <MovementList movements={rows} empty={loading ? 'Loading…' : 'No movements match'} />
          <Pager pagination={pagination} onPage={setPage} />
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default WarehouseMovements;
