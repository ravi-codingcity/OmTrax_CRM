import { useState, useCallback, useRef, useEffect } from 'react';
import JobDetailPanel from './JobDetailPanel';
import MirDetailPanel from './MirDetailPanel';
import JobFormModal from './JobFormModal';
import DispatchMirModal from './DispatchMirModal';
import ReturnMirModal from './ReturnMirModal';
import ConfirmMirModal from './ConfirmMirModal';
import CostSheetModal from './CostSheetModal';

// The job / MIR drawers and forms shared by Job Profiles (Co-ordination,
// Purchase, Finance) and Warehouse MIR Management. A page says which actions
// its users get; the backend still checks every one.
//   allow: { editJob, createJob, createDispatch, createReturn, confirm }
const useMirStack = ({ allow = {}, onChanged } = {}) => {
  const [jobId, setJobId] = useState(null);
  const [mirId, setMirId] = useState(null);
  const [modal, setModal] = useState(null); // { kind, data }
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState(null); // { message, failed }
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const changed = useCallback((message, failed = []) => {
    setModal(null);
    setRefreshKey((k) => k + 1);
    clearTimeout(timer.current);
    setToast({ message, failed });
    timer.current = setTimeout(() => setToast(null), failed.length ? 9000 : 3500);
    onChanged?.();
  }, [onChanged]);

  const openJob = useCallback((id) => { setMirId(null); setJobId(id); }, []);
  const openMir = useCallback((id) => setMirId(id), []);
  const newJob = useCallback(() => setModal({ kind: 'job' }), []);
  const newDispatch = useCallback((job) => setModal({ kind: 'dispatch', data: job }), []);

  const node = (
    <>
      {jobId && (
        <JobDetailPanel
          key={jobId}
          jobId={jobId} refreshKey={refreshKey}
          onClose={() => setJobId(null)}
          onEdit={allow.editJob ? (job) => setModal({ kind: 'job', data: job }) : undefined}
          onOpenMir={(s) => setMirId(s._id)}
          onCostSheet={(job, sheet, canEdit) => setModal({ kind: 'costSheet', data: { job, sheet, canEdit } })}
        />
      )}
      {mirId && (
        <MirDetailPanel
          key={mirId}
          mirId={mirId} refreshKey={refreshKey}
          onClose={() => setMirId(null)}
          onConfirm={allow.confirm ? (mir) => setModal({ kind: 'confirm', data: mir }) : undefined}
          onCreateReturn={allow.createReturn ? (mir) => setModal({ kind: 'return', data: mir }) : undefined}
          onOpenJob={(job) => openJob(job._id)}
        />
      )}
      {modal?.kind === 'job' && (
        <JobFormModal job={modal.data || null} onClose={() => setModal(null)}
          onSaved={(job, message) => { changed(message || `${job.jobNumber} saved`); if (!modal.data) openJob(job._id); }} />
      )}
      {modal?.kind === 'dispatch' && (
        <DispatchMirModal job={modal.data} onClose={() => setModal(null)}
          onDone={(mir, message) => { changed(message); setMirId(mir._id); }} />
      )}
      {modal?.kind === 'return' && (
        <ReturnMirModal dispatchMir={modal.data} onClose={() => setModal(null)}
          onDone={(mir, message) => { changed(message); setMirId(mir._id); }} />
      )}
      {modal?.kind === 'costSheet' && (
        <CostSheetModal job={modal.data.job} sheet={modal.data.sheet} canEdit={modal.data.canEdit} onClose={() => setModal(null)}
          onSaved={(_, message) => changed(message)} />
      )}
      {modal?.kind === 'confirm' && (
        <ConfirmMirModal mir={modal.data} onClose={() => setModal(null)}
          onDone={(_, message, failed) => changed(message, failed)} />
      )}
      {toast && (
        <div role="status" className={`fixed z-[60] left-3 right-3 bottom-20 md:bottom-4 md:left-auto md:right-4 md:max-w-sm rounded-lg shadow-lg px-4 py-2.5 text-sm border ${toast.failed.length ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-green-50 border-green-200 text-green-800'}`}>
          <p className="font-medium">{toast.message}</p>
          {toast.failed.map((f) => <p key={f.itemId} className="text-xs mt-0.5">{f.message}</p>)}
        </div>
      )}
    </>
  );

  return { node, openJob, openMir, newJob, newDispatch, refreshKey };
};

export default useMirStack;
