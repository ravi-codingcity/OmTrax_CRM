import { useState } from 'react';
import ActionMenu from '../Common/ActionMenu';
import {
  kycStatusMeta, kycDepartmentShort, isAwaitingFinance, fmtDate,
  isAwaitingCorrection, openCorrection, latestCorrection, isLinkExpired, ALICE_MAX_LENGTH,
} from '../../config/finance';

const Icon = ({ d }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    {[].concat(d).map((path) => <path key={path} strokeLinecap="round" strokeLinejoin="round" d={path} />)}
  </svg>
);

const ICONS = {
  view: ['M15 12a3 3 0 11-6 0 3 3 0 016 0z', 'M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'],
  review: ['M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z'],
  correction: ['M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6'],
  copy: ['M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z'],
  edit: ['M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z'],
  delete: ['M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16'],
  code: ['M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z'],
};

// The Vendor Code, or "Not Assigned". Rendered only for Finance, admin, director.
const VendorCodeValue = ({ v }) => (v.vendorCode
  ? <span className="font-mono font-semibold text-gray-800">{v.vendorCode}</span>
  : (
    <span className={v.kycStatus === 'approved' ? 'text-amber-700 font-medium' : 'text-gray-400'}
      title={v.kycStatus === 'approved' ? undefined : 'A Vendor Code can be assigned once the KYC is approved'}>
      Not Assigned
    </span>
  ));

// The Accounts Team's "Alice" reference, edited in place: click to edit,
// Enter or leaving the field saves, Esc cancels. Rendered only for them.
const AliceCell = ({ v, onSave, compact = false }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const value = v.alice || '';
  const updated = v.aliceUpdatedAt ? `Updated ${fmtDate(v.aliceUpdatedAt)}${v.aliceUpdatedByName ? ` by ${v.aliceUpdatedByName}` : ''}` : '';

  const start = () => { setDraft(value); setError(''); setEditing(true); };
  const save = async () => {
    const next = draft.trim().replace(/\s+/g, ' ');
    if (next === value) { setEditing(false); return; }
    setSaving(true);
    const res = await onSave(v._id, next);
    setSaving(false);
    if (res?.success) { setEditing(false); setError(''); } else setError(res?.message || 'Could not save');
  };

  if (editing) {
    return (
      <div>
        <input
          autoFocus
          value={draft}
          maxLength={ALICE_MAX_LENGTH}
          disabled={saving}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); save(); }
            if (e.key === 'Escape') { setEditing(false); setError(''); }
          }}
          onBlur={() => !saving && save()}
          aria-label={`Alice for ${v.vendorName}`}
          className={`w-full px-1.5 py-1 text-xs border rounded focus:ring-1 focus:ring-amber-500 focus:border-amber-500 ${error ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
        />
        {error && <p className="text-[10px] text-red-600 mt-0.5 leading-tight">{error}</p>}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={start}
      title={value ? `${value}${updated ? `\n${updated}` : ''}\nClick to edit` : 'Add the Alice reference'}
      aria-label={value ? `Edit Alice for ${v.vendorName}` : `Add Alice for ${v.vendorName}`}
      className={`w-full text-left rounded px-1 py-0.5 hover:bg-amber-50 ${compact ? '' : 'truncate'}`}
    >
      {value
        ? <span className="font-medium text-gray-800">{value}</span>
        : <span className="text-gray-400">+ Add</span>}
    </button>
  );
};

// A name the team entered when generating the KYC link, not yet replaced by
// the Legal Name the vendor submits
const isTemporaryName = (v) => !!(v.nameIsPlaceholder && v.kycRequestName);
const TEMP_NAME_NOTE = 'Entered at link generation · replaced when the vendor submits KYC';

/**
 * Shared vendor register table, used by both Purchase and Finance.
 *
 * Callbacks double as permission switches, matching the convention in
 * SalesTable/PurchaseTable: a page passes only the actions its user may perform.
 */
const VendorTable = ({
  vendors,
  onView = null,
  onEdit = null,
  onCopyLink = null,
  onReview = null,
  onDelete = null,
  // Correction KYC Link — offered only while Finance's send-back is open, and
  // only where `canCorrect(vendor)` says this user's department owns the KYC
  onCorrection = null,
  canCorrect = null,
  // Finance, admin and director only: the Vendor Code column, and Add / Change
  // Vendor Code. The page passes these only for such a user — nothing about codes
  // renders otherwise.
  showVendorCode = false,
  onVendorCode = null,
  // Finance department, Admin and Director only: the editable "Alice" column, first in the table. The
  // page passes onSaveAlice only for such a user — nothing renders otherwise.
  onSaveAlice = null,
  emptyMessage = 'No vendors found',
}) => {
  const showAlice = !!onSaveAlice;
  const showActions = !!(onView || onEdit || onReview || onDelete || onCopyLink || onCorrection || onVendorCode);
  const offersCorrection = (v) => !!onCorrection && isAwaitingCorrection(v) && !!openCorrection(v)
    && (!canCorrect || canCorrect(v));

  // Everything this user may do on this row, in the order the buttons used to
  // appear. Each entry keeps exactly the condition its button had, so the menu
  // never offers an action the row would not have shown.
  const actionsFor = (v) => [
    onView && { key: 'view', label: 'View details', icon: <Icon d={ICONS.view} />, onClick: () => onView(v) },
    onReview && ['submitted', 'under_review'].includes(v.kycStatus) && {
      key: 'review', label: 'Review KYC', tone: 'primary', highlight: true,
      icon: <Icon d={ICONS.review} />, onClick: () => onReview(v),
    },
    offersCorrection(v) && {
      key: 'correction', label: 'Generate Correction KYC Link', tone: 'warning', highlight: true,
      icon: <Icon d={ICONS.correction} />, onClick: () => onCorrection(v),
    },
    onVendorCode && v.kycStatus === 'approved' && !v.vendorCode && {
      key: 'code', label: 'Add Vendor Code', tone: 'primary', highlight: true,
      icon: <Icon d={ICONS.code} />, onClick: () => onVendorCode(v),
    },
    onVendorCode && v.vendorCode && {
      key: 'code', label: 'Change Vendor Code', icon: <Icon d={ICONS.code} />, onClick: () => onVendorCode(v),
    },
    onCopyLink && v.hasKycLink && { key: 'copy', label: 'Copy KYC Link', icon: <Icon d={ICONS.copy} />, onClick: () => onCopyLink(v) },
    onEdit && { key: 'edit', label: 'Edit vendor', icon: <Icon d={ICONS.edit} />, onClick: () => onEdit(v) },
    onDelete && {
      key: 'delete', label: 'Delete vendor', tone: 'danger', separatorBefore: true,
      icon: <Icon d={ICONS.delete} />, onClick: () => onDelete(v),
    },
  ].filter(Boolean);

  if (!vendors.length) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-8 text-center border border-gray-100">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
        <p className="text-gray-500 mt-3 text-sm">{emptyMessage}</p>
      </div>
    );
  }

  // Compact, fixed layout: every column but Vendor has a set width and the
  // Vendor column takes what is left, so long names truncate (full text on
  // hover) instead of widening the table. It fits from 1024px wide; below
  // that the cards take over.
  const headCls = 'sticky top-0 z-10 bg-amber-50 text-amber-900 border-b border-r border-amber-200 px-2 py-2 text-[11px] font-semibold text-left whitespace-nowrap';
  const cellCls = 'border-b border-r border-gray-200 px-2 py-2 align-middle';
  const COLS = [
    showAlice && ['alice', 100], ['vendor', null], showVendorCode && ['code', 92], ['contact', 112], ['gst', 116], ['items', 44], ['docs', 40],
    ['status', 104], ['dept', 80], ['submitted', 80], ['review', 104], showActions && ['actions', 52],
  ].filter(Boolean);

  return (
    <>
      {/* Desktop table */}
      <div className={`${showAlice ? 'hidden xl:block' : 'hidden lg:block'} bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden`}>
        <table className="w-full table-fixed border-collapse text-xs">
          <colgroup>
            {COLS.map(([key, width]) => <col key={key} style={width ? { width: `${width}px` } : undefined} />)}
          </colgroup>
          <thead>
            <tr>
              {showAlice && <th className={headCls} title="Accounts Team reference — visible only to Finance, Admin and Director">Alice</th>}
              <th className={headCls}>Vendor</th>
              {showVendorCode && <th className={headCls}>Vendor Code</th>}
              <th className={headCls}>Contact</th>
              <th className={headCls}>GST / PAN</th>
              <th className={`${headCls} text-center`}>Items</th>
              <th className={`${headCls} text-center`}>Docs</th>
              <th className={headCls}>KYC Status</th>
              <th className={headCls} title="KYC Department">Department</th>
              <th className={headCls}>Submitted</th>
              <th className={headCls}>Finance Review</th>
              {showActions && <th className={`${headCls} text-center`}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {vendors.map((v) => {
              const meta = kycStatusMeta(v.kycStatus);
              const pending = isAwaitingFinance(v);
              return (
                <tr
                  key={v._id}
                  // Vendors waiting on Finance are highlighted so Purchase can spot them
                  className={pending ? 'bg-amber-50/60 hover:bg-amber-50' : 'hover:bg-gray-50'}
                >
                  {showAlice && <td className={cellCls}><AliceCell v={v} onSave={onSaveAlice} /></td>}
                  <td className={cellCls}>
                    <div className="flex items-start gap-1.5 min-w-0">
                      {pending && <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" title="Awaiting Finance approval" />}
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-800 truncate" title={v.vendorName}>{v.vendorName}</p>
                        {v.companyName && <p className="text-gray-500 truncate" title={v.companyName}>{v.companyName}</p>}
                        {isTemporaryName(v) && <p className="text-[10px] text-gray-400 truncate" title={TEMP_NAME_NOTE}>{TEMP_NAME_NOTE}</p>}
                      </div>
                    </div>
                  </td>
                  {showVendorCode && (
                    <td className={cellCls}><div className="truncate" title={v.vendorCode || undefined}><VendorCodeValue v={v} /></div></td>
                  )}
                  <td className={cellCls}>
                    <p className="text-gray-700 truncate" title={v.contactPerson || undefined}>{v.contactPerson || '—'}</p>
                    <p className="text-gray-500 truncate" title={v.phone || v.email || undefined}>{v.phone || v.email || ''}</p>
                  </td>
                  <td className={`${cellCls} font-mono text-[11px]`}>
                    <p className="text-gray-700 truncate" title={v.gstNumber || undefined}>{v.gstNumber || '—'}</p>
                    <p className="text-gray-500 truncate" title={v.panNumber || undefined}>{v.panNumber || ''}</p>
                  </td>
                  <td className={`${cellCls} text-center text-gray-700`}>{(v.materials || []).length + (v.services || []).length}</td>
                  <td className={`${cellCls} text-center text-gray-700`}>{(v.kycDocuments || []).length}</td>
                  <td className={cellCls}>
                    <span className={`inline-block max-w-full px-1.5 py-0.5 rounded text-[11px] font-semibold leading-tight ${meta.badge}`}>
                      {meta.label}
                    </span>
                    {isLinkExpired(v) && <p className="text-[10px] text-red-600 mt-0.5" title={`Expired ${fmtDate(v.kycTokenExpiresAt)} — a new link is needed`}>Link expired</p>}
                  </td>
                  <td className={`${cellCls} truncate`}>{kycDepartmentShort(v.kycType)}</td>
                  <td className={`${cellCls} whitespace-nowrap`}>{fmtDate(v.kycSubmittedAt)}</td>
                  <td className={`${cellCls} leading-tight`}>
                    {isAwaitingCorrection(v) && openCorrection(v) ? (
                      <>
                        <p className="font-medium text-orange-700">Sent back for correction</p>
                        <p className="text-gray-500">{fmtDate(openCorrection(v).requestedAt)}</p>
                      </>
                    ) : !v.financeReview?.decision && isAwaitingFinance(v) && latestCorrection(v)?.status === 'submitted' ? (
                      <>
                        <p className="font-medium text-violet-700">Resubmitted after correction</p>
                        <p className="text-gray-500">Round {latestCorrection(v).round}</p>
                      </>
                    ) : v.financeReview?.decision ? (
                      <>
                        <p className={`font-medium ${v.financeReview.decision === 'approved' ? 'text-green-700' : 'text-red-700'}`}>
                          {v.financeReview.decision === 'approved' ? 'Approved' : 'Rejected'}
                        </p>
                        <p className="text-gray-500">{fmtDate(v.financeReview.reviewedAt)}</p>
                      </>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  {showActions && (
                    <td className={`${cellCls} text-center`}>
                      <ActionMenu actions={actionsFor(v)} label={`Actions for ${v.vendorName}`} title={v.vendorName} />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Cards below 1024px: one column on phones, two on tablets */}
      <div className={`${showAlice ? 'xl:hidden' : 'lg:hidden'} grid grid-cols-1 sm:grid-cols-2 gap-2`}>
        {vendors.map((v) => {
          const meta = kycStatusMeta(v.kycStatus);
          const pending = isAwaitingFinance(v);
          return (
            <div key={v._id}
              className={`bg-white rounded-xl shadow-sm border p-3 ${pending ? 'border-amber-300 bg-amber-50/40' : 'border-gray-200'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-gray-800 truncate">{v.vendorName}</p>
                  {v.companyName && <p className="text-xs text-gray-500 truncate">{v.companyName}</p>}
                  {isTemporaryName(v) && <p className="text-[10px] text-gray-400 truncate">{TEMP_NAME_NOTE}</p>}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${meta.badge}`}>
                    {meta.label}{isLinkExpired(v) ? ' · Link expired' : ''}
                  </span>
                  {showActions && (
                    <ActionMenu actions={actionsFor(v)} label={`Actions for ${v.vendorName}`} title={v.vendorName} />
                  )}
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-gray-600">
                {showAlice && (
                  <div className="col-span-2 flex items-center gap-1"><span className="text-gray-400 flex-shrink-0">Alice:</span> <div className="flex-1 min-w-0"><AliceCell v={v} onSave={onSaveAlice} compact /></div></div>
                )}
                {showVendorCode && (
                  <div className="col-span-2"><span className="text-gray-400">Vendor Code:</span> <VendorCodeValue v={v} /></div>
                )}
                <div><span className="text-gray-400">Contact:</span> {v.contactPerson || '—'}</div>
                <div><span className="text-gray-400">Department:</span> {kycDepartmentShort(v.kycType)}</div>
                <div><span className="text-gray-400">GST:</span> <span className="font-mono">{v.gstNumber || '—'}</span></div>
                <div><span className="text-gray-400">Submitted:</span> {fmtDate(v.kycSubmittedAt)}</div>
                <div><span className="text-gray-400">Materials:</span> {(v.materials || []).length + (v.services || []).length}</div>
                <div><span className="text-gray-400">Docs:</span> {(v.kycDocuments || []).length}</div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};

export default VendorTable;
