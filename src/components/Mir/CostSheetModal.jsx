import { useState } from 'react';
import { jobAPI } from '../../services/api';
import { apiError } from '../../config/jobs';
import { sheetToForm, formToPayload, costSheetProblem, submitProblem, canEditAny, newSheetAccess, allocationTypeOf } from '../../config/costSheet';
import { Modal, ErrorNote } from '../Warehouse/WarehouseUI';
import CostSheetForm, { StageTracker } from './CostSheetForm';

// What the signed-in user can do here, in a sentence
const guidance = (access) => {
  if (access.editRevenue) return 'As Admin / Director you can change every field, at any stage.';
  if (access.editEstimate) return 'Enter the move details and the Estimated Cost. Save a draft at any time, and submit it to Operations when it is complete — after that Co-ordination can no longer change it.';
  if (access.editActual) return 'Enter the Actual Cost of each line. The Estimated Cost from Co-ordination is shown for reference and cannot be changed. Submit when done — after that it is read-only for Operations.';
  if (access.stage === 'completed') return 'This cost sheet is complete — you can view it, but not change it.';
  if (access.stage === 'actual') return 'With Operations for the Actual Cost — you can view it, but not change it.';
  return 'Co-ordination is still entering the Estimated Cost — you can view it, but not change it.';
};

const SUBMIT = {
  estimate: { button: 'Submit to Operations', ask: 'Submit the Estimated Cost to Operations?', after: 'Operations will then enter the Actual Cost, and Co-ordination can no longer change the sheet.' },
  actual: { button: 'Submit Actual Cost', ask: 'Submit the Actual Cost?', after: 'The cost sheet will be complete and read-only for Operations.' },
};

// A job's Budgeted Cost Sheet opened from the job: Co-ordination fills it in
// and submits it, Operations then enters the Actual Cost, everyone else
// reads it. `access` comes from the server with the job; every save is
// checked there again. Saving sends the revision the sheet was opened at, so
// a save made meanwhile by someone else is never lost.
const CostSheetModal = ({ job, sheet = null, access: given, onClose, onSaved }) => {
  const access = given || newSheetAccess(null);
  const [form, setForm] = useState(() => sheetToForm(sheet, job));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const editable = canEditAny(access);
  const allocationType = allocationTypeOf(job);
  const submitStage = access.submitEstimate ? 'estimate' : access.submitActual ? 'actual' : null;

  const save = async (submit = null) => {
    const problem = costSheetProblem(form, access, allocationType) || (submit ? submitProblem(form, submit, allocationType) : '');
    if (problem) { setConfirming(false); return setError(problem); }
    setBusy(true);
    setError('');
    try {
      const res = await jobAPI.saveCostSheet(job._id, { ...formToPayload(form, access, allocationType), revision: sheet?.revision, ...(submit ? { submit } : {}) });
      onSaved(res.data.data, res.data.message);
    } catch (err) {
      setError(apiError(err, 'Could not save the cost sheet.'));
      setConfirming(false);
      setBusy(false);
    }
  };

  const btn = 'px-4 py-2 text-sm font-medium rounded-md disabled:opacity-50';
  return (
    <Modal title={`Budgeted Cost Sheet · ${job.jobNumber}`} onClose={onClose} busy={busy} xl>
      <form onSubmit={(e) => { e.preventDefault(); if (editable) save(); }} className="p-3 sm:p-4 space-y-3 bg-gray-50/60" noValidate>
        <StageTracker sheet={sheet ? { ...sheet, stage: access.stage } : null} />
        <p role="note" className={`text-xs rounded-lg px-3 py-2 border ${editable ? 'bg-white border-gray-200 text-gray-700' : 'bg-gray-100 border-gray-200 text-gray-600'}`}>{guidance(access)}</p>
        <ErrorNote>{error}</ErrorNote>
        <fieldset disabled={busy} className="min-w-0 border-0 p-0 m-0">
          <CostSheetForm form={form} setForm={setForm} job={job} sheet={sheet ? { ...sheet, stage: access.stage } : null} access={access} />
        </fieldset>
        <ErrorNote>{error}</ErrorNote>
        <div className="sticky bottom-0 z-10 -mx-3 sm:-mx-4 -mb-3 sm:-mb-4 px-3 sm:px-4 py-2.5 bg-white border-t border-gray-200">
          {confirming && submitStage ? (
            <div role="alertdialog" aria-label={SUBMIT[submitStage].ask} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-sm text-gray-800"><span className="font-semibold">{SUBMIT[submitStage].ask}</span> <span className="text-gray-600">{SUBMIT[submitStage].after}</span></p>
              <div className="flex gap-2 justify-end flex-shrink-0">
                <button type="button" onClick={() => setConfirming(false)} disabled={busy} className={`${btn} text-gray-700 bg-gray-100 hover:bg-gray-200`}>Go back</button>
                <button type="button" onClick={() => save(submitStage)} disabled={busy} className={`${btn} text-white bg-green-600 hover:bg-green-700`}>
                  {busy ? 'Submitting…' : 'Yes, submit'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={onClose} disabled={busy} className={`${btn} text-gray-700 bg-gray-100 hover:bg-gray-200`}>
                {editable ? 'Cancel' : 'Close'}
              </button>
              {editable && (
                <button type="submit" disabled={busy} className={`${btn} text-rose-700 bg-white border border-rose-300 hover:bg-rose-50`}>
                  {busy ? 'Saving…' : access.editRevenue ? 'Save Changes' : 'Save Draft'}
                </button>
              )}
              {submitStage && (
                <button type="button" onClick={() => { setError(''); setConfirming(true); }} disabled={busy} className={`${btn} text-white bg-rose-600 hover:bg-rose-700`}>
                  {SUBMIT[submitStage].button}
                </button>
              )}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};

export default CostSheetModal;
