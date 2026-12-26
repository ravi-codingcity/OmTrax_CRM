import { mirStatusMeta, mirTypeMeta, fmtDate } from '../../config/jobs';
import { Empty } from '../Warehouse/WarehouseUI';

// MIR sheets as a table (desktop) and cards (mobile). `onOpen(mir)` opens one.
const MirTable = ({ rows, onOpen, empty = 'No MIR sheets yet', showJob = true }) => {
  if (!rows.length) return <Empty>{empty}</Empty>;
  const th = 'px-2 py-2.5 text-left';
  return (
    <>
      <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full table-fixed text-xs">
          <colgroup>
            <col style={{ width: 104 }} /><col style={{ width: 96 }} />
            {showJob && <col style={{ width: 124 }} />}{showJob && <col />}
            <col style={{ width: showJob ? '18%' : undefined }} /><col style={{ width: 120 }} /><col style={{ width: 92 }} /><col style={{ width: '12%' }} />
          </colgroup>
          <thead>
            <tr className="text-[11px] uppercase tracking-wide bg-slate-50 text-slate-700">
              <th className={th}>MIR No.</th>
              <th className={th}>Type</th>
              {showJob && <th className={th}>Job No.</th>}
              {showJob && <th className={th}>Client</th>}
              <th className={th}>Materials</th>
              <th className={th}>Status</th>
              <th className={th}>Raised</th>
              <th className={th}>By</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const st = mirStatusMeta(m.status);
              const ty = mirTypeMeta(m.type);
              return (
                <tr key={m._id} onClick={() => onOpen(m)} className="border-t border-gray-100 hover:bg-slate-50 cursor-pointer">
                  <td className="px-2 py-2 font-semibold text-gray-800">
                    <button type="button" className="hover:underline" onClick={(e) => { e.stopPropagation(); onOpen(m); }}>{m.mirNumber}</button>
                    {m.dispatchMirNumber && <p className="text-[10px] font-normal text-gray-400">for {m.dispatchMirNumber}</p>}
                  </td>
                  <td className="px-2 py-2"><span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${ty.badge}`}>{ty.label}</span></td>
                  {showJob && <td className="px-2 py-2 font-mono text-gray-700 break-all">{m.jobNumber}</td>}
                  {showJob && <td className="px-2 py-2 text-gray-700 truncate" title={m.job?.clientName}>{m.job?.clientName || '—'}</td>}
                  <td className="px-2 py-2 text-gray-600 truncate" title={m.items.map((i) => i.itemName).join(', ')}>
                    {m.items.length} · {m.items.map((i) => i.itemName).join(', ')}
                  </td>
                  <td className="px-2 py-2">
                    <span className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${st.badge}`}>{st.label}</span>
                    {m.canConfirm && <p className="text-[10px] text-amber-700 font-medium mt-0.5">Waiting on you</p>}
                  </td>
                  <td className="px-2 py-2 text-gray-600 tabular-nums">{fmtDate(m.createdAt)}</td>
                  <td className="px-2 py-2 text-gray-600 truncate">{m.createdByName || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="md:hidden space-y-2">
        {rows.map((m) => {
          const st = mirStatusMeta(m.status);
          const ty = mirTypeMeta(m.type);
          return (
            <button key={m._id} type="button" onClick={() => onOpen(m)} className="w-full text-left bg-white rounded-xl shadow-sm border border-gray-100 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-800 text-sm">{m.mirNumber} <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${ty.badge}`}>{ty.label}</span></p>
                  <p className="text-[11px] text-gray-500 truncate">{m.jobNumber}{m.job?.clientName ? ` · ${m.job.clientName}` : ''}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex-shrink-0 ${st.badge}`}>{st.label}</span>
              </div>
              <p className="text-[11px] text-gray-600 mt-1 truncate">{m.items.length} material(s): {m.items.map((i) => i.itemName).join(', ')}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">{fmtDate(m.createdAt)} · {m.createdByName || '—'}{m.canConfirm ? ' · Waiting on you' : ''}</p>
            </button>
          );
        })}
      </div>
    </>
  );
};

export default MirTable;
