import { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import useMirStack from '../../components/Mir/useMirStack';
import { PageHeader, ErrorNote, Pager, SearchBox, PrimaryButton, Empty } from '../../components/Warehouse/WarehouseUI';
import { jobAPI } from '../../services/api';
import { fmtDate, apiError } from '../../config/jobs';
import { STAGE_META, allocationLabel } from '../../config/costSheet';

// When the 7-day edit window for a job closes (shown to whoever may edit)
const EditWindow = ({ job }) => {
  if (!job.canEdit) return <span className="text-[10px] text-gray-400">View only</span>;
  return <span className="text-[10px] text-rose-700">Editable till {fmtDate(job.editableUntil)}</span>;
};

// Where the job's Budgeted Cost Sheet stands (for those who may see it)
const CostSheetBadge = ({ stage }) => {
  if (stage === undefined) return null;
  if (!stage) return <span className="inline-block text-[10px] text-gray-400">No cost sheet</span>;
  const m = STAGE_META[stage];
  return <span className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${m.badge}`} title={`Cost sheet: ${m.hint}`}>Cost sheet · {m.label}</span>;
};

const Sheets = ({ job }) => (
  <span className="text-gray-600">
    {job.dispatchSheets} dispatch · {job.returnSheets} return
    {job.openSheets > 0 && <span className="ml-1 text-amber-700 font-medium">({job.openSheets} open)</span>}
  </span>
);

// Job Profiles — Co-ordination creates them; Purchase, Warehouse, Finance,
// Admin and Director look them up. Clicking a job shows its full MIR history.
// Operations sees only the jobs whose cost sheet was submitted to it, without
// their MIR sheets (`mir` false).
export const JobList = ({ jobs, onOpen, empty, mir = true }) => {
  if (!jobs.length) return <Empty>{empty}</Empty>;
  const th = 'px-2 py-2.5 text-left';
  return (
    <>
      <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full table-fixed text-xs">
          <colgroup>
            <col style={{ width: 150 }} /><col /><col style={{ width: '24%' }} /><col style={{ width: 92 }} />{mir && <col style={{ width: '17%' }} />}<col style={{ width: 128 }} />
          </colgroup>
          <thead>
            <tr className="text-[11px] uppercase tracking-wide bg-rose-50 text-rose-900">
              <th className={th}>Job No.</th>
              <th className={th}>Client</th>
              <th className={th}>Origin → Destination</th>
              <th className={th}>Start Date</th>
              {mir && <th className={th}>MIR Sheets</th>}
              <th className={th}>Created By</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j._id} onClick={() => onOpen(j)} className="border-t border-gray-100 hover:bg-rose-50/40 cursor-pointer">
                <td className="px-2 py-2 font-mono font-semibold text-gray-800">
                  <button type="button" className="hover:underline text-left break-all" onClick={(e) => { e.stopPropagation(); onOpen(j); }}>{j.jobNumber}</button>
                  <div className="font-sans font-normal"><CostSheetBadge stage={j.costSheetStage} /></div>
                </td>
                <td className="px-2 py-2">
                  <p className="text-gray-800 font-medium truncate" title={j.clientName}>{j.clientName}</p>
                  {j.allocation?.type && <p className="text-[10px] text-gray-500 truncate" title={`Allotted to ${allocationLabel(j.allocation)}`}>{allocationLabel(j.allocation)}</p>}
                </td>
                <td className="px-2 py-2 text-gray-600 truncate" title={`${j.origin} → ${j.destination}`}>{j.origin} → {j.destination}</td>
                <td className="px-2 py-2 text-gray-600 tabular-nums">{fmtDate(j.startDate)}</td>
                {mir && <td className="px-2 py-2"><Sheets job={j} /></td>}
                <td className="px-2 py-2 text-gray-600">
                  <p className="truncate">{j.createdByName || '—'}</p>
                  <EditWindow job={j} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="md:hidden space-y-2">
        {jobs.map((j) => (
          <button key={j._id} type="button" onClick={() => onOpen(j)} className="w-full text-left bg-white rounded-xl shadow-sm border border-gray-100 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono font-semibold text-gray-800 text-sm break-all">{j.jobNumber}</p>
                <p className="text-sm text-gray-800 truncate">{j.clientName}</p>
                {j.allocation?.type && <p className="text-[11px] text-gray-500 truncate">{allocationLabel(j.allocation)}</p>}
              </div>
              <span className="text-[11px] text-gray-500 flex-shrink-0">{fmtDate(j.startDate)}</span>
            </div>
            <p className="text-[11px] text-gray-600 mt-1 truncate">{j.origin} → {j.destination}</p>
            <div className="mt-1"><CostSheetBadge stage={j.costSheetStage} /></div>
            <div className="flex items-center justify-between gap-2 mt-1 text-[11px]">
              {mir ? <Sheets job={j} /> : <span />}
              <EditWindow job={j} />
            </div>
          </button>
        ))}
      </div>
    </>
  );
};

const JobsPage = () => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [jobs, setJobs] = useState([]);
  const [canCreate, setCanCreate] = useState(false);
  const [mirVisible, setMirVisible] = useState(true);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await jobAPI.getAll({ search: search.trim() || undefined, page, limit: 25 });
      setJobs(res.data.data || []);
      setCanCreate(!!res.data.canCreate);
      setMirVisible(res.data.mirVisible !== false);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(apiError(err, 'Could not load job profiles.'));
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);
  useEffect(() => { setPage(1); }, [search]);

  const stack = useMirStack({ allow: { editJob: true }, onChanged: load });

  return (
    <MainLayout>
      <PullToRefresh onRefresh={load} disabled={loading}>
        <div className="space-y-4">
          <PageHeader title={mirVisible ? 'Job Profiles' : 'Job Cost Sheets'}
            subtitle={mirVisible ? 'Job Numbers with their client, route and material history' : 'Jobs whose Budgeted Cost Sheet Co-ordination has submitted — enter the Actual Cost'}>
            {canCreate && <PrimaryButton onClick={stack.newJob} className="w-full sm:w-auto !bg-rose-600 hover:!bg-rose-700">+ New Job</PrimaryButton>}
          </PageHeader>
          <ErrorNote>{error}</ErrorNote>
          <div className="bg-white rounded-xl shadow-sm p-3 border border-gray-100 flex flex-wrap items-center gap-2">
            <SearchBox value={search} onChange={setSearch} placeholder="Search Job No., client, origin, destination, branch, vendor…" />
            {pagination && <span className="text-[11px] text-gray-500 px-1">{pagination.totalRecords} job(s)</span>}
          </div>
          <JobList jobs={jobs} mir={mirVisible} onOpen={(j) => stack.openJob(j._id)}
            empty={loading ? 'Loading…' : search ? 'No job matches that search' : canCreate ? 'No jobs yet — create the first one with + New Job'
              : mirVisible ? 'No jobs yet' : 'No cost sheets have been submitted to Operations yet'} />
          <Pager pagination={pagination} onPage={setPage} />
          {stack.node}
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default JobsPage;
