import { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import useMirStack from '../../components/Mir/useMirStack';
import MirTable from '../../components/Mir/MirTable';
import JobLookup from '../../components/Mir/JobLookup';
import { PageHeader, ScopeNote, ErrorNote, Pager, SearchBox, selectCls } from '../../components/Warehouse/WarehouseUI';
import { mirAPI } from '../../services/api';
import { apiError } from '../../config/jobs';

const TABS = [
  { key: 'dispatch', label: 'To Dispatch', params: { type: 'dispatch', status: 'open', scope: 'mine' }, empty: 'No Dispatch MIR is waiting on your location' },
  { key: 'return', label: 'Returns to Confirm', params: { type: 'return', status: 'open', scope: 'mine' }, empty: 'No Return MIR is waiting on your location' },
  { key: 'all', label: 'All Sheets', params: {}, empty: 'No MIR sheets yet — find a job above to raise one' },
];

// Warehouse — MIR Management. Find a job by its Job Number and raise a
// Dispatch MIR for it; raise Return MIRs against a dispatch sheet; dispatch
// what was asked for (stock leaves on confirmation) and receive returns
// (usable stock re-enters). Raising and confirming are both limited to the
// user's own location; Admin / Director work every location.
const WarehouseMir = () => {
  const [tab, setTab] = useState('dispatch');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [scope, setScope] = useState(null);
  const [canCreate, setCanCreate] = useState(false);
  const [pagination, setPagination] = useState(null);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const current = TABS.find((t) => t.key === tab);
  const isAll = tab === 'all';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const filters = isAll ? { type: type || undefined, status: status || undefined } : {};
      const [res, d, r] = await Promise.all([
        mirAPI.getAll({ ...current.params, ...filters, search: search.trim() || undefined, page, limit: 25 }),
        mirAPI.getAll({ ...TABS[0].params, limit: 1 }),
        mirAPI.getAll({ ...TABS[1].params, limit: 1 }),
      ]);
      setRows(res.data.data || []);
      setScope(res.data.scope);
      setCanCreate(!!res.data.canCreate);
      setPagination(res.data.pagination);
      setCounts({ dispatch: d.data.pagination.totalRecords, return: r.data.pagination.totalRecords });
    } catch (err) {
      setError(apiError(err, 'Could not load MIR sheets.'));
    } finally {
      setLoading(false);
    }
  }, [current, isAll, type, status, search, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);
  useEffect(() => { setPage(1); }, [search, tab, type, status]);

  const stack = useMirStack({ allow: { confirm: true, createReturn: canCreate }, onChanged: load });
  const noLocation = scope && !scope.allLocations && !scope.location;
  const filtered = search || (isAll && (type || status));

  return (
    <MainLayout>
      <PullToRefresh onRefresh={load} disabled={loading}>
        <div className="space-y-4">
          <PageHeader title="MIR Management" subtitle="Material Issue / Return sheets against Job Numbers" />
          <ScopeNote scope={noLocation ? { noLocation: true } : scope} />
          <JobLookup canCreate={canCreate && !noLocation} onOpenJob={stack.openJob} onNewDispatch={stack.newDispatch} refreshKey={stack.refreshKey} />
          <ErrorNote>{error}</ErrorNote>
          <div className="flex gap-1 bg-white rounded-xl shadow-sm p-1 border border-gray-100 overflow-x-auto" role="tablist">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={`flex-1 min-w-max px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap ${tab === t.key ? 'bg-indigo-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}>
                {t.label}
                {counts[t.key] > 0 && <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] ${tab === t.key ? 'bg-white/25' : 'bg-amber-100 text-amber-800'}`}>{counts[t.key]}</span>}
              </button>
            ))}
          </div>
          <div className="bg-white rounded-xl shadow-sm p-3 border border-gray-100 flex flex-wrap items-center gap-2">
            <SearchBox value={search} onChange={setSearch} placeholder="Search Job No., MIR No., client, material…" />
            {isAll && (
              <>
                <select value={type} onChange={(e) => setType(e.target.value)} className={selectCls} aria-label="Sheet type">
                  <option value="">All sheets</option>
                  <option value="dispatch">Dispatch MIR</option>
                  <option value="return">Return MIR</option>
                </select>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls} aria-label="Status">
                  <option value="">Any status</option>
                  <option value="open">Waiting on Warehouse</option>
                  <option value="done">Completed</option>
                </select>
              </>
            )}
          </div>
          <MirTable rows={rows} onOpen={(m) => stack.openMir(m._id)}
            empty={loading ? 'Loading…' : filtered ? 'No MIR sheet matches these filters' : current.empty} />
          <Pager pagination={pagination} onPage={setPage} />
          {stack.node}
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default WarehouseMir;
