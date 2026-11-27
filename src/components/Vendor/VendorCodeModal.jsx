import { useState, useEffect, useMemo } from 'react';
import {
  tidyVendorCode, vendorCodeKey, VENDOR_CODE_MAX, VENDOR_CODE_RX, fmtDate,
} from '../../config/finance';

/**
 * Add or change a vendor's Vendor Code — Finance, admin and director only
 * (callers render it only for canManageVendorCode users; the API refuses
 * everyone else).
 *
 * Uniqueness is checked three times: at once against the codes already in the
 * loaded list, against the server as Finance types, and finally by the server
 * when saving, where a unique database index has the last word. Codes are
 * compared ignoring letter case and surrounding spaces.
 *
 * @param knownCodes [{ key, vendorId, vendorName }] codes in the loaded list
 * @param onCheck    (code, vendorId) => { success, data: { valid, available, message } }
 * @param onSave     (vendorId, code, reason) => { success, message }
 */
const VendorCodeModal = ({ vendor, knownCodes = [], onCheck, onSave, onClose, onSaved }) => {
  const changing = !!vendor.vendorCode;
  const [code, setCode] = useState('');
  const [reason, setReason] = useState('');
  const [check, setCheck] = useState(null);       // { key, state: 'checking'|'free'|'taken'|'unknown', message }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const tidy = tidyVendorCode(code);
  const key = vendorCodeKey(code);

  // Problems that need no server
  const localProblem = useMemo(() => {
    if (!tidy) return '';
    if (tidy.length > VENDOR_CODE_MAX) return `A Vendor Code can be at most ${VENDOR_CODE_MAX} characters.`;
    if (!VENDOR_CODE_RX.test(tidy)) return 'Use letters, numbers, spaces and - _ / . only, starting with a letter or number.';
    if (changing && tidy === vendor.vendorCode) return "That is already this vendor's Vendor Code.";
    const clash = knownCodes.find((k) => k.key === key && k.vendorId !== vendor._id);
    if (clash) return `Vendor Code "${tidy}" is already assigned to ${clash.vendorName}. Each Vendor Code can belong to one vendor only.`;
    return '';
  }, [tidy, key, changing, vendor, knownCodes]);

  // Ask the server while Finance types (it also knows codes not in this list)
  useEffect(() => {
    if (!tidy || localProblem) return undefined;
    let live = true;
    const timer = setTimeout(async () => {
      setCheck({ key, state: 'checking' });
      const res = await onCheck(tidy, vendor._id);
      if (!live) return;
      if (!res.success) setCheck({ key, state: 'unknown' });
      else setCheck({ key, state: res.data.available ? 'free' : 'taken', message: res.data.message });
    }, 350);
    return () => { live = false; clearTimeout(timer); };
  }, [tidy, key, localProblem, onCheck, vendor._id]);

  const status = check && check.key === key ? check : null;
  const reasonOk = !changing || reason.trim().length >= 3;
  const canSave = !!tidy && !localProblem && status && status.state !== 'checking' && status.state !== 'taken' && reasonOk && !busy;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    setError('');
    const res = await onSave(vendor._id, tidy, changing ? reason.trim() : undefined);
    setBusy(false);
    if (res.success) { onSaved(res); return; }
    setError(res.message);
    // The server found a clash this screen did not know about
    if (res.status === 'taken') setCheck({ key, state: 'taken', message: res.message });
  };

  const hint = localProblem
    ? { tone: 'text-red-600', text: localProblem }
    : !tidy ? null
      : !status || status.state === 'checking' ? { tone: 'text-gray-500', text: 'Checking...' }
        : status.state === 'free' ? { tone: 'text-green-700', text: `✓ ${status.message}` }
          : status.state === 'taken' ? { tone: 'text-red-600', text: status.message }
            : { tone: 'text-gray-500', text: 'Could not check right now — it will be checked when you save.' };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3" onClick={() => !busy && onClose()}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md" onClick={(e) => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-labelledby="vendor-code-title">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200">
          <div className="min-w-0">
            <h2 id="vendor-code-title" className="text-base font-semibold text-gray-800">
              {changing ? 'Change Vendor Code' : 'Add Vendor Code'}
            </h2>
            <p className="text-[11px] text-gray-500 mt-0.5 truncate">
              {vendor.vendorName}{vendor.companyName ? ` · ${vendor.companyName}` : ''}
            </p>
          </div>
          <button onClick={() => !busy && onClose()} disabled={busy} aria-label="Close"
            className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-40">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="p-5 space-y-3.5">
          {changing ? (
            <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
              <p className="text-[11px] text-gray-500">Current Vendor Code</p>
              <p className="text-sm font-semibold font-mono text-gray-800">{vendor.vendorCode}</p>
              {vendor.vendorCodeAssignedByName && (
                <p className="text-[10px] text-gray-400 mt-0.5">
                  Set by {vendor.vendorCodeAssignedByName}{vendor.vendorCodeAssignedAt ? ` on ${fmtDate(vendor.vendorCodeAssignedAt)}` : ''}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-gray-600">
              This vendor&apos;s KYC is approved. Enter its Vendor Code — it tells this vendor
              apart from others with the same name. Each code can belong to one vendor only.
            </p>
          )}

          <div>
            <label htmlFor="vendor-code-input" className="block text-[11px] font-medium text-gray-600 mb-1">
              {changing ? 'New Vendor Code' : 'Vendor Code'} <span className="text-red-500">*</span>
            </label>
            <input
              id="vendor-code-input"
              value={code}
              onChange={(e) => { setCode(e.target.value); setError(''); }}
              maxLength={VENDOR_CODE_MAX + 10}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. VEN-001"
              disabled={busy}
              className="w-full px-2.5 py-2 text-sm font-mono border border-gray-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:border-amber-500"
            />
            <p className={`text-[11px] mt-1.5 min-h-[1rem] ${hint ? hint.tone : ''}`} role="status">
              {hint ? hint.text : 'Letters, numbers, spaces and - _ / . — up to 30 characters.'}
            </p>
          </div>

          {changing && (
            <div>
              <label htmlFor="vendor-code-reason" className="block text-[11px] font-medium text-gray-600 mb-1">
                Reason for the change <span className="text-red-500">*</span>
              </label>
              <textarea
                id="vendor-code-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={300}
                disabled={busy}
                placeholder="e.g. Typing mistake when the code was entered"
                className="w-full px-2.5 py-2 text-sm border border-gray-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:border-amber-500"
              />
              <p className="text-[10px] text-gray-500 mt-1">
                Kept in the code&apos;s history. &ldquo;{vendor.vendorCode}&rdquo; stays reserved for this vendor and
                can never be given to another one.
              </p>
            </div>
          )}

          {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">{error}</div>}

          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={busy}
              className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50">
              Cancel
            </button>
            <button type="submit" disabled={!canSave}
              className="flex-1 px-4 py-2 text-sm font-semibold text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50">
              {busy ? 'Saving...' : changing ? 'Save New Code' : 'Assign Vendor Code'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default VendorCodeModal;
