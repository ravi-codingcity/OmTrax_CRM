import { useState } from 'react';
import { jobAPI } from '../../services/api';
import { apiError } from '../../config/jobs';
import { sheetToForm, formToPayload, costSheetProblem } from '../../config/costSheet';
import { Modal, ErrorNote } from '../Warehouse/WarehouseUI';
import CostSheetForm from './CostSheetForm';

// A job's Budgeted Cost Sheet opened from the job: fill it in the first time,
// edit it later, or (without edit rights) read it. Saving sends the revision
// it was opened at, so a save made meanwhile by someone else is never lost.
const CostSheetModal = ({ job, sheet = null, canEdit = false, onClose, onSaved }) => {
  const [form, setForm] = useState(() => sheetToForm(sheet, job));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const problem = costSheetProblem(form);
    if (problem) return setError(problem);
    setBusy(true);
    setError('');
    try {
      const res = await jobAPI.saveCostSheet(job._id, { ...formToPayload(form), revision: sheet?.revision });
      onSaved(res.data.data, res.data.message);
    } catch (err) {
      setError(apiError(err, 'Could not save the cost sheet.'));
      setBusy(false);
    }
  };

  return (
    <Modal title={`Budgeted Cost Sheet · ${job.jobNumber}`} onClose={onClose} busy={busy} xl>
      <form onSubmit={submit} className="p-4 space-y-3" noValidate>
        <ErrorNote>{error}</ErrorNote>
        <CostSheetForm form={form} setForm={setForm} job={job} sheetDate={sheet?.sheetDate} disabled={!canEdit || busy} />
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2 pt-1 sticky bottom-0 bg-white py-2 border-t border-gray-100">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">
            {canEdit ? 'Cancel' : 'Close'}
          </button>
          {canEdit && (
            <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700 disabled:opacity-50">
              {busy ? 'Saving…' : sheet ? 'Save Cost Sheet' : 'Create Cost Sheet'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
};

export default CostSheetModal;
