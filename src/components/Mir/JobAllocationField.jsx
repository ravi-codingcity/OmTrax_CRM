import { useMemo, useState } from 'react';
import { ALLOCATION_TYPES } from '../../config/costSheet';
import { inputCls, labelCls } from '../Warehouse/WarehouseUI';

const KYC_STATUS = {
  approved: 'KYC approved', submitted: 'KYC submitted', under_review: 'KYC under review', sent: 'KYC sent',
  not_sent: 'KYC not sent', rejected: 'KYC rejected', correction_required: 'KYC correction required', correction_sent: 'KYC correction sent',
};

/**
 * "This Job Is Allotted To": Branch or Vendor, then which one. Controlled
 * (`value` / `onChange`, in the shape of allocationToForm).
 */
const JobAllocationField = ({ value, onChange, options, error }) => {
  const [search, setSearch] = useState('');
  const [picking, setPicking] = useState(!value.vendorId);
  const set = (patch) => onChange({ ...value, ...patch });

  const matches = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term
      ? options.vendors.filter((v) => v.name.toLowerCase().includes(term) || (v.city || '').toLowerCase().includes(term))
      : options.vendors;
  }, [search, options.vendors]);
  const selectedVendor = options.vendors.find((v) => String(v._id) === value.vendorId);
  // A branch saved on the job that is no longer in the list still shows
  const branchList = value.branchName && !options.branches.some((b) => b.name === value.branchName)
    ? [{ name: value.branchName }, ...options.branches] : options.branches;

  return (
    <section aria-label="Job Allocation" className={`border rounded-lg p-3 space-y-2.5 ${error ? 'border-red-300 bg-red-50/30' : 'border-gray-200 bg-white'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-800">Job Allocation</h3>
        <span className="text-[11px] text-gray-500">Decides which lines the Budgeted Cost Sheet has</span>
      </div>
      <div>
        <p className={labelCls} id="job-allocation-label">This Job Is Allotted To: <span className="text-red-500">*</span></p>
        <div role="radiogroup" aria-labelledby="job-allocation-label" className="grid grid-cols-2 gap-1.5 max-w-xs">
          {ALLOCATION_TYPES.map((t) => (
            <label key={t.value} className={`text-center px-3 py-1.5 text-sm rounded-md border cursor-pointer select-none ${value.type === t.value ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
              <input type="radio" name="job-allocation" value={t.value} checked={value.type === t.value} className="sr-only"
                onChange={() => set({ type: t.value })} />
              {t.label}
            </label>
          ))}
        </div>
      </div>

      {value.type && options.loading && <p className="text-xs text-gray-500">Loading the {value.type === 'branch' ? 'branches' : 'vendors'}…</p>}
      {value.type && options.error && (
        <p className="text-xs text-red-600">
          {options.error} <button type="button" onClick={options.retry} className="underline font-medium">Try again</button>
        </p>
      )}

      {value.type === 'branch' && !options.loading && !options.error && (
        <div>
          <label className={labelCls} htmlFor="job-branch">Branch <span className="text-red-500">*</span></label>
          <select id="job-branch" value={value.branchName} onChange={(e) => set({ branchName: e.target.value })} className={inputCls}>
            <option value="">Select a branch…</option>
            {branchList.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
          </select>
          {!options.branches.length && <p className="text-[11px] text-amber-700 mt-1">No branches are set up in the CRM yet.</p>}
        </div>
      )}

      {value.type === 'vendor' && !options.loading && !options.error && (
        <div>
          <p className={labelCls}>Vendor <span className="text-red-500">*</span></p>
          {value.vendorId && !picking ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-gray-300 bg-gray-50" data-testid="job-vendor-selected">
              <span className="min-w-0">
                <span className="block text-sm font-medium text-gray-800 break-words">{selectedVendor?.name || value.vendorName}</span>
                {selectedVendor?.city && <span className="block text-[11px] text-gray-500">{selectedVendor.city}</span>}
              </span>
              <button type="button" onClick={() => setPicking(true)} className="text-xs font-medium text-rose-700 hover:underline flex-shrink-0">Change</button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="sr-only" htmlFor="job-vendor-search">Search vendors</label>
              <input id="job-vendor-search" value={search} onChange={(e) => setSearch(e.target.value)} className={inputCls}
                placeholder={`Search ${options.vendors.length} vendors by name or city`} autoComplete="off" />
              <ul role="listbox" aria-label="Vendors" className="max-h-48 overflow-y-auto border border-gray-200 rounded-md divide-y divide-gray-100 bg-white">
                {matches.slice(0, 100).map((v) => (
                  <li key={v._id} role="option" aria-selected={String(v._id) === value.vendorId}>
                    <button type="button" onClick={() => { set({ vendorId: String(v._id), vendorName: v.name }); setPicking(false); setSearch(''); }}
                      className={`w-full text-left px-2.5 py-1.5 text-sm hover:bg-rose-50 ${String(v._id) === value.vendorId ? 'bg-rose-50' : ''}`}>
                      <span className="block text-gray-800 break-words">{v.name}</span>
                      <span className="block text-[11px] text-gray-500">{[v.city, KYC_STATUS[v.kycStatus]].filter(Boolean).join(' · ')}</span>
                    </button>
                  </li>
                ))}
                {!matches.length && <li className="px-2.5 py-2 text-xs text-gray-500">{options.vendors.length ? 'No vendor matches that search.' : 'No vendors are set up in the CRM yet.'}</li>}
              </ul>
              {matches.length > 100 && <p className="text-[11px] text-gray-500">Showing the first 100 — type to narrow the list.</p>}
              {value.vendorId && (
                <button type="button" onClick={() => setPicking(false)} className="text-xs text-gray-600 hover:underline">Keep {selectedVendor?.name || value.vendorName}</button>
              )}
            </div>
          )}
        </div>
      )}

      {value.type === 'vendor' && (
        <p className="text-[11px] text-gray-500">A Vendor job&apos;s cost sheet has only the Outsource Vendor Cost and Insurance Premium.</p>
      )}
      {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
    </section>
  );
};

export default JobAllocationField;
