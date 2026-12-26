import { useState, useEffect, useMemo } from 'react';
import { mirAPI } from '../../services/api';
import { UNITS } from '../../config/purchase';
import { num, fmtDate, newRequestId, apiError } from '../../config/jobs';
import SearchableSelect from '../Common/SearchableSelect';
import { Modal, ErrorNote, inputCls, labelCls } from '../Warehouse/WarehouseUI';

const blank = (locationName = '') => ({ key: Math.random().toString(36).slice(2), itemName: '', unit: '', locationName, requestedQuantity: '', remarks: '' });

// Stock now at the chosen location, for one line (a read-only hint)
const useAvailability = (line) => {
  const [avail, setAvail] = useState(null); // { key, quantity, unit }
  const key = line.itemName && line.locationName ? `${line.itemName}|${line.locationName}|${line.unit}` : '';
  useEffect(() => {
    if (!key) return undefined;
    const t = setTimeout(() => {
      mirAPI.availability({ itemName: line.itemName, locationName: line.locationName, unit: line.unit })
        .then((r) => setAvail({ key, ...r.data.data })).catch(() => setAvail(null));
    }, 300);
    return () => clearTimeout(t);
  }, [key, line.itemName, line.locationName, line.unit]);
  return avail && avail.key === key ? avail : null;
};

const Line = ({ line, n, items, locations, onChange, onRemove, canRemove }) => {
  const avail = useAvailability(line);
  const itemNames = useMemo(() => items.map((i) => i.name), [items]);
  const set = (k, v) => onChange({ ...line, [k]: v });
  const pickItem = (name) => {
    const m = items.find((i) => i.name.toLowerCase() === String(name).trim().toLowerCase());
    onChange({ ...line, itemName: m ? m.name : name, unit: m?.unit || line.unit });
  };
  const short = avail && Number(line.requestedQuantity) > avail.quantity;
  return (
    <div className="border border-gray-200 rounded-lg p-2.5 space-y-2 bg-white">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-gray-500">Material {n}</span>
        {canRemove && <button type="button" onClick={onRemove} className="text-[11px] text-red-600 hover:underline" aria-label={`Remove material ${n}`}>Remove</button>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="sm:col-span-5">
          <label className={labelCls}>Material <span className="text-red-500">*</span></label>
          <SearchableSelect value={line.itemName} onChange={pickItem} options={itemNames} placeholder="Search the Material Master" allowCustom={false} />
        </div>
        <div className="sm:col-span-4">
          <label className={labelCls} htmlFor={`loc-${line.key}`}>Warehouse / Location <span className="text-red-500">*</span></label>
          <select id={`loc-${line.key}`} value={line.locationName} onChange={(e) => set('locationName', e.target.value)} className={inputCls}
            disabled={locations.length === 1 && line.locationName === locations[0].name}>
            <option value="">Select a location</option>
            {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-3">
          <label className={labelCls} htmlFor={`unit-${line.key}`}>Unit</label>
          <select id={`unit-${line.key}`} value={line.unit} onChange={(e) => set('unit', e.target.value)} className={inputCls}>
            <option value="">—</option>
            {[...new Set([line.unit, ...UNITS].filter(Boolean))].map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="sm:col-span-3">
          <label className={labelCls} htmlFor={`qty-${line.key}`}>Required Qty <span className="text-red-500">*</span></label>
          <input id={`qty-${line.key}`} type="number" min="0" step="any" value={line.requestedQuantity} onChange={(e) => set('requestedQuantity', e.target.value)} className={inputCls} placeholder="0" />
        </div>
        <div className="sm:col-span-9">
          <label className={labelCls} htmlFor={`rem-${line.key}`}>Remarks <span className="text-gray-400 font-normal">(optional)</span></label>
          <input id={`rem-${line.key}`} value={line.remarks} maxLength={500} onChange={(e) => set('remarks', e.target.value)} className={inputCls} placeholder="e.g. for wardrobe packing" />
        </div>
      </div>
      {avail && (
        <p className={`text-[11px] ${short ? 'text-amber-700' : 'text-gray-500'}`}>
          In stock at {line.locationName}: <b>{num(avail.quantity)} {avail.unit || line.unit}</b>
          {short ? ' — less than required; the Warehouse can dispatch part now and the rest later.' : ''}
        </p>
      )}
    </div>
  );
};

// The Warehouse raises a Dispatch MIR for a job: the materials it needs.
// Raising it moves no stock — stock leaves when the dispatch is confirmed.
// A Warehouse user raises lines for their own location only (the server
// offers just that one); Admin / Director may pick any location.
const DispatchMirModal = ({ job, onClose, onDone }) => {
  const [requestId] = useState(newRequestId);
  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [ownLocation, setOwnLocation] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [lines, setLines] = useState([blank()]);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    mirAPI.masters()
      .then((r) => {
        if (!live) return;
        const { items: its = [], locations: locs = [] } = r.data.data || {};
        setItems(its);
        setLocations(locs);
        // One location to choose from: fill it in on every line
        const only = !r.data.scope?.allLocations && locs.length === 1 ? locs[0].name : '';
        setOwnLocation(only);
        if (only) setLines((p) => p.map((l) => (l.locationName ? l : { ...l, locationName: only })));
        if (!r.data.scope?.allLocations && !locs.length) {
          setError(r.data.scope?.location
            ? `Your location “${r.data.scope.location}” is not in the storage location list — ask an administrator to check it in User Management.`
            : 'Your account has no warehouse location — ask an administrator to set it in User Management.');
        }
      })
      .catch((err) => live && setError(apiError(err, 'Could not load the Material Master — close this form and try again.')))
      .finally(() => live && setLoaded(true));
    return () => { live = false; };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const known = new Set(items.map((i) => i.name.toLowerCase()));
    for (const [n, l] of lines.entries()) {
      if (!l.itemName || !known.has(l.itemName.toLowerCase())) return setError(`Material ${n + 1}: choose a material from the Material Master`);
      if (!l.locationName) return setError(`Material ${n + 1}: choose the warehouse / location`);
      if (!(Number(l.requestedQuantity) > 0)) return setError(`Material ${n + 1}: enter the required quantity`);
    }
    setBusy(true);
    setError('');
    try {
      const res = await mirAPI.createDispatch({
        jobId: job._id, remarks: remarks.trim(), requestId,
        items: lines.map((l) => ({ itemName: l.itemName, unit: l.unit, locationName: l.locationName, requestedQuantity: Number(l.requestedQuantity), remarks: l.remarks.trim() })),
      });
      onDone(res.data.data, res.data.message);
    } catch (err) {
      setError(apiError(err, 'Could not create the MIR sheet.'));
      setBusy(false);
    }
  };

  return (
    <Modal title="New Dispatch MIR" onClose={onClose} busy={busy} wide>
      <form onSubmit={submit} className="p-4 space-y-3">
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-2.5 text-xs text-gray-700 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div><p className="text-[10px] text-gray-500">Job Number</p><p className="font-semibold font-mono break-all">{job.jobNumber}</p></div>
          <div><p className="text-[10px] text-gray-500">Client</p><p className="font-semibold truncate" title={job.clientName}>{job.clientName}</p></div>
          <div><p className="text-[10px] text-gray-500">Origin → Destination</p><p className="font-semibold break-words">{job.origin} → {job.destination}</p></div>
          <div><p className="text-[10px] text-gray-500">MIR Date</p><p className="font-semibold">{fmtDate(new Date())}</p></div>
        </div>
        {ownLocation && <p className="text-[11px] text-gray-500">Materials are issued from your location, <b>{ownLocation}</b>.</p>}
        <ErrorNote>{error}</ErrorNote>
        <div className="space-y-2">
          {lines.map((l, i) => (
            <Line key={l.key} line={l} n={i + 1} items={items} locations={locations}
              onChange={(next) => setLines((p) => p.map((x) => (x.key === l.key ? next : x)))}
              onRemove={() => setLines((p) => p.filter((x) => x.key !== l.key))}
              canRemove={lines.length > 1} />
          ))}
        </div>
        <button type="button" onClick={() => setLines((p) => [...p, blank(ownLocation)])} className="w-full py-2 text-xs font-medium text-blue-700 border border-dashed border-blue-300 rounded-lg hover:bg-blue-50">
          + Add material
        </button>
        <div>
          <label className={labelCls} htmlFor="mir-remarks">Remarks / Work Details</label>
          <textarea id="mir-remarks" rows={2} value={remarks} maxLength={500} onChange={(e) => setRemarks(e.target.value)} className={`${inputCls} resize-none`} placeholder="What the materials are for" />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200">Cancel</button>
          <button type="submit" disabled={busy || !loaded || !locations.length} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50">
            {busy ? 'Saving…' : `Create Dispatch MIR (${lines.length})`}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default DispatchMirModal;
