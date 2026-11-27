import { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import DispatchModal from '../../components/Warehouse/DispatchModal';
import ReturnModal from '../../components/Warehouse/ReturnModal';
import MovementList from '../../components/Warehouse/MovementList';
import { PageHeader, ScopeNote, ErrorNote, Flash, Pager, SearchBox, LocationFilter, PrimaryButton } from '../../components/Warehouse/WarehouseUI';
import { warehouseAPI } from '../../services/api';
import { apiError } from '../../config/warehouse';

// Outgoing Stock — dispatch history, new dispatches, and returns against them.
const WarehouseDispatches = () => {
  const [search, setSearch] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [location, setLocation] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [scope, setScope] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [newDispatch, setNewDispatch] = useState(null); // stock lines to choose from
  const [returnFor, setReturnFor] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await warehouseAPI.getMovements({
        type: 'dispatch', open: openOnly ? 'true' : undefined, search: search.trim() || undefined,
        location: location || undefined, page, limit: 30,
      });
      setRows(res.data.data || []);
      setScope(res.data.scope);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(apiError(err, 'Could not load dispatches.'));
    } finally {
      setLoading(false);
    }
  }, [search, openOnly, location, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);
  useEffect(() => { setPage(1); }, [search, openOnly, location]);
  useEffect(() => {
    warehouseAPI.getLocations().then((r) => setLocations(r.data.data || [])).catch(() => {});
  }, []);

  const openNew = async () => {
    try {
      const res = await warehouseAPI.getStock({ filter: 'in_stock', limit: 500 });
      setNewDispatch((res.data.data || []).filter((b) => b.canAct));
    } catch (err) {
      setError(apiError(err, 'Could not load stock.'));
    }
  };

  const done = (_, message) => {
    setNewDispatch(null);
    setReturnFor(null);
    setFlash(message);
    setTimeout(() => setFlash(''), 3500);
    load();
  };

  return (
    <MainLayout>
      <PullToRefresh onRefresh={load} disabled={loading}>
        <div className="space-y-4">
          <PageHeader title="Dispatches" subtitle="Stock sent out of a location, by Job Number">
            {!scope?.noLocation && <PrimaryButton onClick={openNew} className="w-full sm:w-auto">+ New Dispatch</PrimaryButton>}
          </PageHeader>
          <ScopeNote scope={scope} />
          <Flash>{flash}</Flash>
          <ErrorNote>{error}</ErrorNote>

          <div className="bg-white rounded-xl shadow-sm p-3 border border-gray-100 flex flex-wrap items-center gap-2">
            <SearchBox value={search} onChange={setSearch} placeholder="Search material, Job No., destination…" />
            <label className="flex items-center gap-1.5 text-xs text-gray-700 px-1">
              <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-indigo-600" />
              Still out only
            </label>
            <LocationFilter scope={scope} locations={locations} value={location} onChange={setLocation} />
          </div>

          <MovementList
            movements={rows}
            empty={loading ? 'Loading…' : 'No dispatches yet'}
            action={(m) => (m.canAct && m.outstanding > 0 ? (
              <button onClick={() => setReturnFor(m)} className="px-2.5 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 rounded-md hover:bg-amber-100 w-full md:w-auto">Return</button>
            ) : m.outstanding === 0 ? <span className="text-[10px] text-gray-400">All returned</span> : null)}
          />
          <Pager pagination={pagination} onPage={setPage} />

          {newDispatch && <DispatchModal lines={newDispatch} locations={locations} onClose={() => setNewDispatch(null)} onDone={done} />}
          {returnFor && <ReturnModal dispatch={returnFor} locations={locations} scope={scope} onClose={() => setReturnFor(null)} onDone={done} />}
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default WarehouseDispatches;
