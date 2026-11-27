import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { usePurchase } from '../../context/PurchaseContext';
import MainLayout from '../../components/Layout/MainLayout';
import PullToRefresh from '../../components/Common/PullToRefresh';
import CollapsibleSection from '../../components/Common/CollapsibleSection';
import PurchaseTable from '../../components/Purchase/PurchaseTable';
import PurchaseDetailPanel from '../../components/Purchase/PurchaseDetailPanel';
import ExportModal from '../../components/Purchase/ExportModal';
import VendorKycSummary from '../../components/Vendor/VendorKycSummary';
import { roleTitle, receiptStatusMeta } from '../../config/purchase';
import { getExportRange, exportPurchaseExcel } from '../../utils/purchaseExport';

const inr = (n) => {
  n = Number(n || 0);
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`;
  return `₹${n}`;
};

// Purchase Dashboard — purchases only. Stock and receiving live in the
// Warehouse Department; here Purchase sees what the Warehouse has confirmed.
const PurchaseDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { entries, loading, fetchEntries, fetchStats } = usePurchase();
  const [stats, setStats] = useState(null);
  const [detailEntry, setDetailEntry] = useState(null);
  const [showExport, setShowExport] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = 20;

  const loadData = useCallback(async () => {
    const [, s] = await Promise.all([fetchEntries(), fetchStats()]);
    setStats(s);
  }, [fetchEntries, fetchStats]);

  useEffect(() => { loadData(); }, [loadData]);

  // Filter entries by the chosen period and generate the Excel report
  const handleExport = async ({ type, customStart, customEnd }) => {
    const range = getExportRange(type, customStart, customEnd);
    if (!range) return { error: 'Please choose a valid date range.' };
    const rows = entries.filter((e) => {
      const t = new Date(e.purchaseDate || e.createdAt);
      return !isNaN(t.getTime()) && t >= range.start && t <= range.end;
    });
    if (!rows.length) return { error: 'No purchase records found for the selected period.' };
    try {
      await exportPurchaseExcel({ entries: rows, periodLabel: range.label });
      return {};
    } catch (err) {
      console.error('Export failed:', err);
      return { error: 'Failed to generate the Excel file.' };
    }
  };

  const s = stats || {};
  const r = s.receipt || {};
  const kpis = [
    { label: 'Purchase Entries', value: s.totalEntries || 0, color: 'text-gray-800' },
    { label: 'Purchase Value', value: inr(s.purchaseValue), color: 'text-emerald-600' },
    { label: 'Items', value: s.totalItems || 0, color: 'text-gray-800' },
    { label: 'Suppliers', value: s.totalSuppliers || 0, color: 'text-indigo-600' },
    { label: 'Awaiting Warehouse', value: (r.awaiting || 0) + (r.partiallyReceived || 0), color: 'text-amber-600' },
    { label: 'Received by Warehouse', value: r.received || 0, color: 'text-green-600' },
  ];

  // Recent purchases, newest first, paginated (20 per page)
  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [entries]
  );
  const totalPages = Math.ceil(sortedEntries.length / perPage);
  const start = (page - 1) * perPage;
  const pageItems = sortedEntries.slice(start, start + perPage);
  useEffect(() => { setPage(1); }, [sortedEntries.length]);

  const receiptRows = [
    ['pending', r.awaiting], ['partially_received', r.partiallyReceived], ['received', r.received], ['not_received', r.notReceived],
  ];

  return (
    <MainLayout>
      <PullToRefresh onRefresh={loadData} disabled={loading}>
        <div className="space-y-4 sm:space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Purchase Dashboard</h1>
              <p className="text-gray-500 text-xs sm:text-sm mt-1">{roleTitle(user?.role)} · Purchase entries & procurement overview</p>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <button
                onClick={() => setShowExport(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 flex items-center justify-center flex-1 sm:flex-none"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
                </svg>
                Download Excel
              </button>
              <button
                onClick={() => navigate('/purchase/entries')}
                className="px-4 py-2 text-sm font-medium text-emerald-600 bg-emerald-50 rounded-lg hover:bg-emerald-100 flex items-center justify-center flex-1 sm:flex-none"
              >
                Manage Entries
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          </div>

          {/* KPI cards */}
          <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
            {kpis.map((k) => (
              <div key={k.label} className="bg-white rounded-xl shadow-sm p-3 text-center border border-gray-100">
                <p className={`text-lg sm:text-2xl font-bold ${k.color}`}>{k.value}</p>
                <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5">{k.label}</p>
              </div>
            ))}
          </div>

          {/* Vendor KYC snapshot — pending entries are highlighted so the
              Purchase Manager can see who is waiting on Finance approval. */}
          <VendorKycSummary />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CollapsibleSection title="Top Items by Spend" badge={(s.topItems || []).length}>
              {(s.topItems || []).length ? (
                <div className="space-y-2">
                  {s.topItems.map((i, idx) => (
                    <div key={i.itemName} className="flex items-center gap-3 py-1 border-b border-gray-50 last:border-0">
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 bg-gray-100 text-gray-600">{idx + 1}</span>
                      <span className="text-sm text-gray-700 flex-1 truncate" title={i.itemName}>{i.itemName}</span>
                      <span className="text-[11px] text-gray-400 whitespace-nowrap">{i.entries} entr{i.entries === 1 ? 'y' : 'ies'}</span>
                      <span className="text-sm font-semibold text-emerald-600 whitespace-nowrap w-20 text-right">{inr(i.amount)}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-gray-500 text-center py-4">No purchases yet</p>}
            </CollapsibleSection>

            <CollapsibleSection title="Warehouse Receipt Status" badge={s.totalEntries || 0}>
              <div className="space-y-1.5">
                {receiptRows.map(([key, n]) => {
                  const meta = receiptStatusMeta(key);
                  return (
                    <div key={key} className="flex items-center gap-3 py-1.5 border-b border-gray-50 last:border-0">
                      <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`}></span>
                      <span className="text-sm text-gray-700 flex-1">{meta.label}</span>
                      <span className="text-sm font-semibold text-gray-800 tabular-nums">{n || 0}</span>
                    </div>
                  );
                })}
                <p className="text-[11px] text-gray-400 pt-1">Saved purchases go straight to the Warehouse at their storage location, which confirms what arrives.</p>
              </div>
            </CollapsibleSection>
          </div>

          {/* Recent purchases */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800">Recent Purchases</h3>
              <button onClick={() => navigate('/purchase/entries')} className="text-xs text-emerald-600 hover:text-emerald-700 font-medium">View all →</button>
            </div>
            <PurchaseTable entries={pageItems} currentUser={user} onOpenDetails={(e) => setDetailEntry(e)} />
            {totalPages > 1 && (
              <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                <span className="text-xs text-gray-600">
                  Showing {sortedEntries.length === 0 ? 0 : start + 1}–{Math.min(start + perPage, sortedEntries.length)} of {sortedEntries.length}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage(1)} disabled={page === 1} className="px-2 py-1 text-xs border border-gray-300 rounded disabled:opacity-50">First</button>
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-2 py-1 text-xs border border-gray-300 rounded disabled:opacity-50">Prev</button>
                  <span className="px-2 text-xs font-medium text-gray-700">{page}/{totalPages}</span>
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-2 py-1 text-xs border border-gray-300 rounded disabled:opacity-50">Next</button>
                  <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="px-2 py-1 text-xs border border-gray-300 rounded disabled:opacity-50">Last</button>
                </div>
              </div>
            )}
          </div>

          {detailEntry && (
            <PurchaseDetailPanel entry={detailEntry} currentUser={user} onClose={() => setDetailEntry(null)} />
          )}
          {showExport && <ExportModal onClose={() => setShowExport(false)} onExport={handleExport} />}
        </div>
      </PullToRefresh>
    </MainLayout>
  );
};

export default PurchaseDashboard;
