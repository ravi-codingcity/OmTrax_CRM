// Small building blocks shared by the Warehouse screens.

export const inputCls = 'w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-50 disabled:text-gray-500';
export const labelCls = 'block text-xs font-medium text-gray-600 mb-0.5';
export const selectCls = 'px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg bg-white focus:ring-1 focus:ring-indigo-500';

const CloseIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

// Centred dialog
// `wide` for forms with a table, `xl` for a full sheet (the Budgeted Cost Sheet)
export const Modal = ({ title, onClose, busy = false, children, wide = false, xl = false }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3" onClick={() => !busy && onClose()}>
    <div
      role="dialog"
      aria-label={title}
      className={`bg-white rounded-xl shadow-2xl w-full ${xl ? 'max-w-5xl' : wide ? 'max-w-2xl' : 'max-w-md'} max-h-[92vh] overflow-y-auto`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 sticky top-0 z-10 bg-white rounded-t-xl">
        <h2 className="text-base font-semibold text-gray-800">{title}</h2>
        <button onClick={() => !busy && onClose()} className="p-1 text-gray-400 hover:text-gray-600" aria-label="Close"><CloseIcon /></button>
      </div>
      {children}
    </div>
  </div>
);

// Right-hand drawer
export const Drawer = ({ title, subtitle, onClose, children, footer }) => (
  <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
    <div role="dialog" aria-label={title} className="bg-white w-full sm:max-w-md h-full shadow-2xl flex flex-col" onClick={(e) => e.stopPropagation()}>
      <div className="px-4 py-3 border-b border-gray-200 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-gray-800 truncate">{title}</h2>
          {subtitle && <div className="text-[11px] text-gray-500 mt-0.5">{subtitle}</div>}
        </div>
        <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 flex-shrink-0" aria-label="Close"><CloseIcon /></button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
      {footer && <div className="px-4 py-3 border-t border-gray-200 bg-white">{footer}</div>}
    </div>
  </div>
);

export const ErrorNote = ({ children }) => (children
  ? <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md text-xs">{children}</div>
  : null);

export const Flash = ({ children }) => (children
  ? <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-2.5 rounded-lg text-sm">{children}</div>
  : null);

// Key/value row
export const Row = ({ label, value, mono = false }) => (
  <div className="flex items-baseline justify-between gap-3 py-1.5 border-b border-gray-50 last:border-0">
    <span className="text-[11px] text-gray-500 flex-shrink-0">{label}</span>
    <span className={`text-xs text-gray-800 text-right break-words ${mono ? 'font-mono' : 'font-medium'}`}>{value || '—'}</span>
  </div>
);

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div>
      <h1 className="text-xl sm:text-2xl font-bold text-gray-800">{title}</h1>
      {subtitle && <p className="text-gray-500 text-xs sm:text-sm mt-1">{subtitle}</p>}
    </div>
    {children && <div className="flex gap-2 w-full sm:w-auto">{children}</div>}
  </div>
);

export const PrimaryButton = ({ children, className = '', ...props }) => (
  <button
    {...props}
    className={`px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-1.5 ${className}`}
  >
    {children}
  </button>
);

// Which locations the signed-in user is looking at
export const ScopeNote = ({ scope }) => {
  if (!scope) return null;
  if (scope.noLocation) {
    return (
      <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-lg text-sm">
        No storage location is assigned to your account, so there is nothing to show yet. Ask an administrator to set your
        location in User Management.
      </div>
    );
  }
  return (
    <p className="text-xs text-gray-500">
      {scope.allLocations ? 'Showing all locations' : <>Showing your location: <span className="font-semibold text-gray-700">{scope.location}</span></>}
    </p>
  );
};

export const Pager = ({ pagination, onPage }) => {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { currentPage: page, totalPages, totalRecords } = pagination;
  const btn = 'px-2 py-1 text-xs border border-gray-300 rounded disabled:opacity-50';
  return (
    <div className="flex items-center justify-between gap-2 bg-white rounded-xl shadow-sm px-3 py-2.5 border border-gray-100">
      <span className="text-xs text-gray-600">{totalRecords} records</span>
      <div className="flex items-center gap-1">
        <button onClick={() => onPage(1)} disabled={page === 1} className={btn}>First</button>
        <button onClick={() => onPage(page - 1)} disabled={page === 1} className={btn}>Prev</button>
        <span className="px-2 text-xs font-medium text-gray-700">{page}/{totalPages}</span>
        <button onClick={() => onPage(page + 1)} disabled={page === totalPages} className={btn}>Next</button>
        <button onClick={() => onPage(totalPages)} disabled={page === totalPages} className={btn}>Last</button>
      </div>
    </div>
  );
};

export const Empty = ({ children }) => (
  <div className="bg-white rounded-xl shadow-sm p-8 text-center border border-gray-100">
    <p className="text-sm text-gray-500">{children}</p>
  </div>
);

export const SearchBox = ({ value, onChange, placeholder }) => (
  <div className="relative flex-1 min-w-[180px]">
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
    />
  </div>
);

// Location filter, shown to Admin / Director only (others are fixed to their own)
export const LocationFilter = ({ scope, locations, value, onChange }) => {
  if (!scope?.allLocations) return null;
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={selectCls} aria-label="Location">
      <option value="">All locations</option>
      {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
    </select>
  );
};
