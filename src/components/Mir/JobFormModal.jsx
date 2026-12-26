import { useState, useEffect } from 'react';
import { jobAPI } from '../../services/api';
import { newRequestId, apiError, fmtDate, cleanJobNumber, jobNumberProblem, JOB_NUMBER_MAX } from '../../config/jobs';
import { sheetToForm, formToPayload, costSheetProblem, submitProblem, newSheetAccess } from '../../config/costSheet';
import { useAuth } from '../../context/AuthContext';
import { Modal, ErrorNote, inputCls, labelCls } from '../Warehouse/WarehouseUI';
import CostSheetForm from './CostSheetForm';
import JobAllocationField from './JobAllocationField';
import { useAllocationOptions, allocationToForm, allocationProblem, allocationPayload, allocationOfForm } from './jobAllocation';

// Is this Job Number free? Asked of the server as Co-ordination types; the
// answer is kept with the number it was for, so a stale reply never shows.
const useNumberCheck = (value, enabled) => {
  const [check, setCheck] = useState(null); // { value, available, message }
  useEffect(() => {
    if (!enabled || !value || jobNumberProblem(value)) return undefined;
    let live = true;
    const t = setTimeout(() => {
      jobAPI.checkNumber(value)
        .then((r) => live && setCheck({ value, available: !!r.data.data.available, message: r.data.data.message || '' }))
        .catch(() => live && setCheck({ value, available: null, message: '' }));
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [value, enabled]);
  return check && check.value === value ? check : null;
};

// Create a Job Profile, or edit one. Co-ordination types the Job Number when
// creating; it must be unique (any letter case) and never changes afterwards.
// Every job is allotted to a Branch or a Vendor (required — on an older job,
// the first time it is edited); that decides the cost sheet's lines.
// The Job Start Date is the server's date. When creating, the job's Budgeted
// Cost Sheet can be filled in on the same form (optional — it can also be
// added later from the job); both are saved in one request. Co-ordination
// enters the Estimated Cost there and may submit it to Operations at once.
const JobFormModal = ({ job = null, onClose, onSaved }) => {
  const editing = !!job;
  const { user } = useAuth();
  const sheetAccess = newSheetAccess(user);
  const [submitNow, setSubmitNow] = useState(false);
  const [requestId] = useState(newRequestId);
  const [form, setForm] = useState({
    jobNumber: '', clientName: job?.clientName || '', origin: job?.origin || '', destination: job?.destination || '',
  });
  const [allocation, setAllocation] = useState(() => allocationToForm(job?.allocation));
  const [allocationError, setAllocationError] = useState('');
  const allocationOptions = useAllocationOptions();
  const allocationType = allocation.type || null;
  const changeAllocation = (next) => { setAllocation(next); setAllocationError(''); };
  const [touched, setTouched] = useState(false);
  const [withSheet, setWithSheet] = useState(false);
  const [sheet, setSheet] = useState(() => sheetToForm(null, {}));
  const [numberError, setNumberError] = useState(''); // from the server on save
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  // Origin / Destination with Floor follow the job's origin / destination
  // until someone types their own
  const setPlace = (k, floorKey, v) => {
    setSheet((sh) => (sh[floorKey] === form[k] ? { ...sh, [floorKey]: v } : sh));
    set(k, v);
  };

  const number = cleanJobNumber(form.jobNumber);
  const problem = editing ? '' : jobNumberProblem(form.jobNumber);
  const check = useNumberCheck(number, !editing);
  const taken = check?.available === false;
  const numberMessage = numberError || (taken ? check.message : '') || (touched && problem ? problem : '');

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!editing && problem) return setError(problem);
    if (!editing && taken) return setError(check.message);
    for (const [k, label] of [['clientName', 'Client Name'], ['origin', 'Origin'], ['destination', 'Destination']]) {
      if (!form[k].trim()) return setError(`${label} is required`);
    }
    const allotProblem = allocationProblem(allocation);
    if (allotProblem) {
      setAllocationError(allotProblem);
      return setError(allotProblem);
    }
    const sheetProblem = !editing && withSheet
      ? costSheetProblem(sheet, sheetAccess, allocationType) || (submitNow ? submitProblem(sheet, 'estimate', allocationType) : '')
      : '';
    if (sheetProblem) return setError(`Budgeted Cost Sheet — ${sheetProblem}`);
    setBusy(true);
    setError('');
    try {
      const { jobNumber, ...fields } = form;
      const allotment = allocationPayload(allocation);
      const res = editing
        ? await jobAPI.update(job._id, { ...fields, allocation: allotment })
        : await jobAPI.create({
          ...fields, allocation: allotment, jobNumber: cleanJobNumber(jobNumber), requestId,
          ...(withSheet ? { costSheet: { ...formToPayload(sheet, sheetAccess, allocationType), ...(submitNow ? { submit: 'estimate' } : {}) } } : {}),
        });
      onSaved(res.data.data, res.data.message);
    } catch (err) {
      const message = apiError(err, 'Could not save the job.');
      if (err?.response?.data?.field === 'jobNumber') setNumberError(message);
      if (err?.response?.data?.field === 'allocation') setAllocationError(message);
      setError(message);
      setBusy(false);
    }
  };

  return (
    <Modal title={editing ? `Edit ${job.jobNumber}` : 'New Job Profile'} onClose={onClose} busy={busy} xl={withSheet}>
      <form onSubmit={submit} className="p-4 space-y-3" noValidate>
        <ErrorNote>{error}</ErrorNote>
        {editing ? (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-xs text-gray-600 grid grid-cols-2 gap-2">
            <div><p className="text-[10px] text-gray-400">Job Number</p><p className="font-semibold font-mono text-gray-800 break-all">{job.jobNumber}</p></div>
            <div><p className="text-[10px] text-gray-400">Job Start Date</p><p className="font-semibold text-gray-800">{fmtDate(job.startDate)}</p></div>
            <p className="col-span-2 text-[10px] text-gray-400">The Job Number cannot be changed — MIR sheets and stock records carry it.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="job-number">Job Number <span className="text-red-500">*</span></label>
              <input id="job-number" value={form.jobNumber} maxLength={JOB_NUMBER_MAX} autoComplete="off" autoFocus
                onChange={(e) => { set('jobNumber', e.target.value); setNumberError(''); }}
                onBlur={() => setTouched(true)}
                aria-invalid={!!numberMessage} aria-describedby="job-number-help"
                className={`${inputCls} font-mono ${numberMessage ? '!border-red-400' : ''}`} placeholder="e.g. OMT/DEL/2026/0142" />
              <p id="job-number-help" className={`text-[11px] mt-1 ${numberMessage ? 'text-red-600' : check?.available ? 'text-green-700' : 'text-gray-500'}`}>
                {numberMessage
                  || (check?.available ? `${number} is available` : '')
                  || (number && !problem && !check ? 'Checking…' : 'Must be unique across the CRM')}
              </p>
            </div>
            <div>
              <p className={labelCls}>Job Start Date</p>
              <p className="text-sm text-gray-700 py-2">Today (server date)</p>
            </div>
          </div>
        )}
        <div>
          <label className={labelCls} htmlFor="job-client">Client Name <span className="text-red-500">*</span></label>
          <input id="job-client" value={form.clientName} maxLength={150} onChange={(e) => set('clientName', e.target.value)} className={inputCls} placeholder="Client / company name" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="job-origin">Origin <span className="text-red-500">*</span></label>
            <input id="job-origin" value={form.origin} maxLength={150} onChange={(e) => setPlace('origin', 'originFloor', e.target.value)} className={inputCls} placeholder="Where the job starts" />
          </div>
          <div>
            <label className={labelCls} htmlFor="job-dest">Destination <span className="text-red-500">*</span></label>
            <input id="job-dest" value={form.destination} maxLength={150} onChange={(e) => setPlace('destination', 'destinationFloor', e.target.value)} className={inputCls} placeholder="Where materials go" />
          </div>
        </div>
        <JobAllocationField value={allocation} onChange={changeAllocation} options={allocationOptions} error={allocationError} />
        {!editing && (
          <div className="border border-rose-100 rounded-lg">
            <button type="button" onClick={() => setWithSheet((w) => !w)} aria-expanded={withSheet}
              className="w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 rounded-lg">
              <span>{withSheet ? 'Budgeted Cost Sheet' : '+ Fill in the Budgeted Cost Sheet now'}</span>
              <span className="text-xs font-normal text-gray-500">{withSheet ? 'Remove' : 'optional — can be added later'}</span>
            </button>
            {withSheet && !allocationType && (
              <p className="mx-3 mb-3 text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-md px-2.5 py-2" data-testid="cs-needs-allocation">
                Choose who this job is allotted to (above) first — a Vendor job&apos;s cost sheet has only the Outsource Vendor Cost and Insurance Premium, a Branch job&apos;s has every line.
              </p>
            )}
            {withSheet && allocationType && (
              <fieldset disabled={busy} className="min-w-0 border-0 m-0 px-3 pb-3 pt-1 space-y-3 bg-gray-50/60 rounded-b-lg">
                <CostSheetForm form={sheet} setForm={setSheet} access={sheetAccess}
                  job={{
                    jobNumber: cleanJobNumber(form.jobNumber), clientName: form.clientName.trim(), origin: form.origin.trim(), destination: form.destination.trim(),
                    allocation: allocationOfForm(allocation),
                  }} />
                <label className="flex items-start gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-sm text-gray-800 cursor-pointer">
                  <input type="checkbox" checked={submitNow} onChange={(e) => setSubmitNow(e.target.checked)} className="mt-0.5 h-4 w-4 accent-rose-600" />
                  <span>
                    <span className="font-medium">Submit the Estimated Cost to Operations now</span>
                    <span className="block text-xs text-gray-500">Leave unticked to save it as a draft and submit later from the job. Once submitted, Co-ordination can no longer change it.</span>
                  </span>
                </label>
              </fieldset>
            )}
          </div>
        )}
        {editing && job.editableUntil && (
          <p className="text-[11px] text-gray-500">Co-ordination can edit this job until {fmtDate(job.editableUntil)} (7 days from creation).</p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">Cancel</button>
          <button type="submit" disabled={busy || (!editing && taken)} className="px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700 disabled:opacity-50">
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Job'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default JobFormModal;
