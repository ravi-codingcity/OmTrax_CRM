import { movementMeta, qty as fmtQty, fmtDate, fmtDateTime } from '../../config/warehouse';
import { Empty } from './WarehouseUI';

// What a movement refers to, in one line
const detail = (m) => {
  switch (m.type) {
    case 'receipt':
      return [m.supplier && `From ${m.supplier}`, m.invoiceNumber && `Inv ${m.invoiceNumber}`,
        m.quantityPurchased != null && `${fmtQty(m.receivedToDate)} of ${fmtQty(m.quantityPurchased)} received`,
        m.shortQuantity ? `closed ${fmtQty(m.shortQuantity)} short` : null].filter(Boolean).join(' · ');
    case 'dispatch':
      return [`Job ${m.jobNumber}`, `to ${m.destination}`,
        m.returnedQuantity ? `${fmtQty(m.returnedQuantity)} returned` : null].filter(Boolean).join(' · ');
    case 'return':
      return [m.jobNumber && `Job ${m.jobNumber}`, m.sourceLocationName && `from ${m.sourceLocationName}`].filter(Boolean).join(' · ');
    case 'adjustment':
      return m.reason || '';
    default:
      return '';
  }
};

const Badge = ({ m }) => {
  const meta = movementMeta(m);
  return <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${meta.badge}`}>{meta.label}</span>;
};

// The movement ledger as a table (desktop) and cards (mobile). `action`
// optionally renders a button for a row (e.g. Return on a dispatch).
const MovementList = ({ movements, action, empty = 'No stock movements yet', showLocation = true }) => {
  if (!movements.length) return <Empty>{empty}</Empty>;
  const th = 'sticky top-0 z-10 bg-indigo-50 text-indigo-800 border-b border-indigo-100 px-2 py-2.5 font-semibold text-left';
  const td = 'border-b border-gray-100 px-2 py-2 align-top';

  return (
    <>
      <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-y-auto overflow-x-hidden max-h-[70vh]">
          <table className="w-full table-fixed text-xs">
            <colgroup>
              <col style={{ width: 92 }} />
              <col style={{ width: 92 }} />
              <col />
              {showLocation && <col style={{ width: '13%' }} />}
              <col style={{ width: 90 }} />
              <col style={{ width: 110 }} />
              <col style={{ width: '22%' }} />
              <col style={{ width: '11%' }} />
              {action && <col style={{ width: 88 }} />}
            </colgroup>
            <thead>
              <tr className="text-[11px] uppercase tracking-wide">
                <th className={th}>Date</th>
                <th className={th}>Type</th>
                <th className={th}>Material</th>
                {showLocation && <th className={th}>Location</th>}
                <th className={`${th} text-right`}>Qty</th>
                <th className={`${th} text-right`} title="Stock at this location before → after">Stock</th>
                <th className={th}>Details</th>
                <th className={th}>By</th>
                {action && <th className={th}></th>}
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => {
                const meta = movementMeta(m);
                return (
                  <tr key={m._id} className="hover:bg-indigo-50/40">
                    <td className={`${td} text-gray-600 tabular-nums`} title={`Recorded ${fmtDateTime(m.createdAt)}`}>{fmtDate(m.movementDate)}</td>
                    <td className={td}><Badge m={m} />{m.source === 'migration' && <p className="text-[9px] text-gray-400 mt-0.5">pre-Warehouse</p>}</td>
                    <td className={`${td} font-medium text-gray-800`}><p className="truncate" title={m.itemName}>{m.itemName}</p></td>
                    {showLocation && <td className={`${td} text-gray-600`}><p className="truncate" title={m.locationName}>{m.locationName}</p></td>}
                    <td className={`${td} text-right font-semibold tabular-nums ${meta.qty}`}>{meta.sign}{fmtQty(m.quantity)} <span className="font-normal text-gray-400">{m.unit}</span></td>
                    <td className={`${td} text-right text-gray-500 tabular-nums whitespace-nowrap`}>{fmtQty(m.balanceBefore)} → <span className="text-gray-800 font-medium">{fmtQty(m.balanceAfter)}</span></td>
                    <td className={`${td} text-gray-600`}>
                      <p className="line-clamp-2" title={detail(m)}>{detail(m) || '—'}</p>
                      {m.remarks && <p className="text-[10px] text-gray-400 line-clamp-1" title={m.remarks}>{m.remarks}</p>}
                    </td>
                    <td className={`${td} text-gray-600`}><p className="truncate" title={m.createdByName}>{m.createdByName || '—'}</p></td>
                    {action && <td className={`${td} text-right`}>{action(m)}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="md:hidden space-y-2">
        {movements.map((m) => {
          const meta = movementMeta(m);
          return (
            <div key={m._id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-800 text-sm truncate">{m.itemName}</p>
                  <p className="text-[11px] text-gray-500 truncate">{showLocation ? `${m.locationName} · ` : ''}{fmtDate(m.movementDate)} · {m.createdByName || '—'}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <Badge m={m} />
                  <p className={`text-sm font-bold mt-0.5 ${meta.qty}`}>{meta.sign}{fmtQty(m.quantity)} <span className="text-[10px] font-normal text-gray-400">{m.unit}</span></p>
                </div>
              </div>
              {detail(m) && <p className="text-[11px] text-gray-600 mt-1">{detail(m)}</p>}
              {m.remarks && <p className="text-[11px] text-gray-400 mt-0.5">{m.remarks}</p>}
              <p className="text-[10px] text-gray-400 mt-1">Stock {fmtQty(m.balanceBefore)} → {fmtQty(m.balanceAfter)}</p>
              {action && <div className="mt-2 border-t border-gray-100 pt-2">{action(m)}</div>}
            </div>
          );
        })}
      </div>
    </>
  );
};

export default MovementList;
