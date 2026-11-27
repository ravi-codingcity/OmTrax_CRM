import { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import ReturnModal from '../../components/Warehouse/ReturnModal';
import MovementList from '../../components/Warehouse/MovementList';
import { PageHeader, ScopeNote, ErrorNote, Flash, Pager, SearchBox, LocationFilter, PrimaryButton } from '../../components/Warehouse/WarehouseUI';
import { warehouseAPI } from '../../services/api';
import { apiError } from '../../config/warehouse';

// Returns — material that came back from a dispatch, each linked to its dispatch.
const WarehouseReturns = () => {
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [scope, setScope] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [openDispatches, setOpenDispatches] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await warehouseAPI.getMovements({ type: 'return', search: search.trim() || undefined, location: location || undefined, page, limit: 30 });
      setRows(res.data.data || []);
      setScope(res.data.scope);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(apiError(err, 'Could not load returns.'));
    } finally {
      setLoading(false);
    }
  }, [search, location, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);
  useEffect(() => { setPage(1); }, [search, location]);
  useEffect(() => {
    warehouseAPI.getLocations().then((r) => setLocations(r.data.data || [])).catch(() => {});
  }, []);

  const openNew = async () => {
    try {
      const res = await warehouseAPI.getMovements({ open: 'true', limit: 500 });
      setOpenDispatches((res.data.data || []).filter((d) => d.canAct));
    } catch (err) {
      setError(apiError(err, 'Could not load dispatches.'));
    }
  };

  const done = (_, message) => {
    setOpenDispatches(null);
    setFlash(message);
    setTimeout(() => setFlash(''), 3500);
    load();
  };

  return (
    <MainLayout>
      <PullToRefresh onRefresh={load} disabled={loading}>
        <div className="space-y-4">
          <PageHeader title="Returns" subtitle="Dispatched material received back into stock">
            {!scope?.noLocation && <PrimaryButton onClick={openNew} className="w-full sm:w-auto">+ Record Return</PrimaryButton>}
          </PageHeader>
          <ScopeNote scope={scope} />
          <Flash>{flash}</Flash>
          <ErrorNote>{error}</ErrorNote>

          <div className="bg-white rounded-xl shadow-sm p-3 border border-gray-100 flex flex-wrap items-center gap-2">
            <SearchBox value={search} onChange={setSearch} placeholder="Search material, Job No.…" />
            <LocationFilter scope={scope} locations={locations} value={location} onChange={setLocation} />
          </div>

          <MovementList movements={rows} empty={loading ? 'Loading…' : 'No returns yet'} />
          <Pager pagination={pagination} onPage={setPage} />

          {openDispatches && (
            <ReturnModal openDispatches={openDispatches} locations={locations} scope={scope} onClose={() => setOpenDispatches(null)} onDone={done} />
          )}
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default WarehouseReturns;
