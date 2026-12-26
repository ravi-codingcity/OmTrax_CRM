import { useEffect, useState } from 'react';
import { jobAPI } from '../../services/api';
import { apiError } from '../../config/jobs';

// "This Job Is Allotted To" on the Job Profile form: its options, form state,
// checks and what is sent (the field itself is JobAllocationField.jsx).

/**
 * The branches and vendors a job may be allotted to, from the CRM's own
 * records (the location master and the Vendor records) — loaded once.
 */
export const useAllocationOptions = () => {
  const [state, setState] = useState({ loading: true, error: '', branches: [], vendors: [] });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    jobAPI.allocationOptions()
      .then((r) => live && setState({ loading: false, error: '', branches: r.data.data.branches || [], vendors: r.data.data.vendors || [] }))
      .catch((err) => live && setState({ loading: false, error: apiError(err, 'Could not load the branches and vendors.'), branches: [], vendors: [] }));
    return () => { live = false; };
  }, [attempt]);
  const retry = () => { setState((s) => ({ ...s, loading: true, error: '' })); setAttempt((a) => a + 1); };
  return { ...state, retry };
};

/** Form state for the field from a job (or blank). */
export const allocationToForm = (allocation) => ({
  type: allocation?.type || '',
  branchName: allocation?.type === 'branch' ? allocation.branchName || '' : '',
  vendorId: allocation?.type === 'vendor' && allocation.vendor ? String(allocation.vendor) : '',
  vendorName: allocation?.type === 'vendor' ? allocation.vendorName || '' : '',
});

/** Why the field cannot be saved yet (or ''), checked as the server will. */
export const allocationProblem = (a) => {
  if (!a.type) return 'Choose who this job is allotted to — a Branch or a Vendor';
  if (a.type === 'branch' && !a.branchName) return 'Choose the Branch this job is allotted to';
  if (a.type === 'vendor' && !a.vendorId) return 'Choose the Vendor this job is allotted to';
  return '';
};

/** What the server is sent. */
export const allocationPayload = (a) => (a.type === 'vendor'
  ? { type: 'vendor', vendorId: a.vendorId }
  : { type: 'branch', branchName: a.branchName });

/** As the job stores it — for the cost sheet shown while the form is open. */
export const allocationOfForm = (a) => {
  if (a.type === 'branch') return { type: 'branch', branchName: a.branchName };
  if (a.type === 'vendor') return { type: 'vendor', vendor: a.vendorId || undefined, vendorName: a.vendorName };
  return null;
};
