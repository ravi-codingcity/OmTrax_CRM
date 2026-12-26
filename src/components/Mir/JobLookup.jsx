import { useState, useEffect } from 'react';
import { ErrorNote, SearchBox } from '../Warehouse/WarehouseUI';
import { jobAPI } from '../../services/api';
import { fmtDate, apiError } from '../../config/jobs';

// Find a job by its number, see its profile, raise a Dispatch MIR for it.
const JobLookup = ({ canCreate, onOpenJob, onNewDispatch, refreshKey }) => {
  const [term, setTerm] = useState('');
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = term.trim();
    if (!q) { setJobs([]); setError(''); return undefined; }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await jobAPI.getAll({ search: q, limit: 6 });
        setJobs(res.data.data || []);
        setError('');
      } catch (err) {
        setError(apiError(err, 'Could not search jobs.'));
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [term, refreshKey]);

  return (
    <div className="bg-white rounded-xl shadow-sm p-3 border border-gray-100 space-y-2">
      <p className="text-xs font-semibold text-gray-700">Find a job</p>
      <SearchBox value={term} onChange={setTerm} placeholder="Enter Job Number or client name" />
      <ErrorNote>{error}</ErrorNote>
      {term.trim() && !loading && !jobs.length && !error && <p className="text-xs text-gray-500 px-1">No job matches “{term.trim()}”.</p>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        {jobs.map((j) => (
          <div key={j._id} className="border border-rose-100 bg-rose-50/40 rounded-lg p-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono font-semibold text-sm text-gray-800 break-all">{j.jobNumber}</p>
                <p className="text-sm text-gray-800 truncate">{j.clientName}</p>
                <p className="text-[11px] text-gray-600 truncate">{j.origin} → {j.destination} · started {fmtDate(j.startDate)}</p>
                <p className="text-[11px] text-gray-500">{j.dispatchSheets} dispatch · {j.returnSheets} return sheet(s){j.openSheets ? ` · ${j.openSheets} open` : ''}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              <button type="button" onClick={() => onOpenJob(j._id)} className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50">View job & history</button>
              {canCreate && (
                <button type="button" onClick={() => onNewDispatch(j)} className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">+ Dispatch MIR</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default JobLookup;
