import axios from 'axios';

// Backend API base.
// --- DEVELOPMENT (active) --- local Express server, PORT=5000 in CRM Backend/.env
// const API_BASE_URL = 'http://localhost:5000/api';

// --- PRODUCTION (restore before building for deploy) ---
 const API_BASE_URL = 'https://crm.omtraxcrm.in/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token + active department
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('omtrax_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Attach the active department so the backend can scope data. The backend
    // only honours this for admins; other roles are locked to their own dept.
    const department = localStorage.getItem('omtrax_department');
    if (department) {
      config.params = { ...(config.params || {}), department };
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Only redirect to login on 401 if not already on login page and not a login request
    if (error.response?.status === 401) {
      const isLoginRequest = error.config?.url?.includes('/auth/login');
      const isOnLoginPage = window.location.pathname === '/login';
      
      if (!isLoginRequest && !isOnLoginPage) {
        localStorage.removeItem('omtrax_token');
        localStorage.removeItem('omtrax_user');
        localStorage.removeItem('omtrax_department');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ==================== AUTH APIs ====================
// Account creation and password resets are admin-only (User Management panel).
// There is no public signup / self-service reset flow.
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  updatePassword: (data) => api.put('/auth/update-password', data),
  getUsers: (params = {}) => api.get('/auth/users', { params }),
  createUser: (data) => api.post('/auth/users', data),
  updateUser: (id, data) => api.put(`/auth/users/${id}`, data),
  resetUserPassword: (id, newPassword) => api.put(`/auth/users/${id}/password`, { newPassword }),
  deleteUser: (id) => api.delete(`/auth/users/${id}`),
};

// ==================== SALES APIs ====================
export const salesAPI = {
  getAll: (params = {}) => api.get('/sales', { params }),
  getById: (id) => api.get(`/sales/${id}`),
  create: (data) => api.post('/sales', data),
  update: (id, data) => api.put(`/sales/${id}`, data),
  delete: (id) => api.delete(`/sales/${id}`),
  getTodayFollowUps: () => api.get('/sales/follow-ups/today'),
  getOverdueFollowUps: () => api.get('/sales/follow-ups/overdue'),
  reassignLeads: (data) => api.post('/sales/reassign-leads', data),
  // Admin only — the backend rejects non-admins with 403
  exportEntries: (params = {}) => api.get('/sales/export', { params, responseType: 'blob' }),
};

// ==================== BUSINESS APIs ====================
export const businessAPI = {
  getAll: (params = {}) => api.get('/business', { params }),
  getById: (id) => api.get(`/business/${id}`),
  create: (data) => api.post('/business', data),
  update: (id, data) => api.put(`/business/${id}`, data),
  delete: (id) => api.delete(`/business/${id}`),
};

// ==================== PURCHASE APIs ====================
export const purchaseAPI = {
  getItems: (params = {}) => api.get('/purchase/items', { params }),
  createItem: (data) => api.post('/purchase/items', data),
  getSuppliers: (params = {}) => api.get('/purchase/suppliers', { params }),
  createSupplier: (data) => api.post('/purchase/suppliers', data),
  getLocations: (params = {}) => api.get('/purchase/locations', { params }),
  createLocation: (data) => api.post('/purchase/locations', data),
  getEntries: (params = {}) => api.get('/purchase/entries', { params }),
  getEntry: (id) => api.get(`/purchase/entries/${id}`),
  create: (data) => api.post('/purchase/entries', data),
  update: (id, data) => api.put(`/purchase/entries/${id}`, data),
  delete: (id) => api.delete(`/purchase/entries/${id}`),
  getStats: () => api.get('/purchase/stats'),
};

// ==================== WAREHOUSE APIs ====================
// Stock lives here: incoming purchases, receipts, stock by location,
// dispatches, returns, adjustments and the movement history.
export const warehouseAPI = {
  getLocations: () => api.get('/warehouse/locations'),
  getStats: (params = {}) => api.get('/warehouse/stats', { params }),
  getIncoming: (params = {}) => api.get('/warehouse/incoming', { params }),
  getIncomingEntry: (id) => api.get(`/warehouse/incoming/${id}`),
  receive: (id, data) => api.post(`/warehouse/incoming/${id}/receive`, data),
  notReceived: (id, data) => api.post(`/warehouse/incoming/${id}/not-received`, data),
  getStock: (params = {}) => api.get('/warehouse/stock', { params }),
  getMovements: (params = {}) => api.get('/warehouse/movements', { params }),
  dispatch: (data) => api.post('/warehouse/dispatches', data),
  returnStock: (data) => api.post('/warehouse/returns', data),
  adjust: (data) => api.post('/warehouse/adjustments', data),
};

// ==================== JOB PROFILES & MIR SHEETS ====================
// Job Profiles (Co-ordination) and Job-based MIR sheets (the Warehouse raises
// them, dispatches and receives returns)
export const jobAPI = {
  getAll: (params = {}) => api.get('/jobs', { params }),
  getById: (id) => api.get(`/jobs/${id}`),
  create: (data) => api.post('/jobs', data),
  update: (id, data) => api.put(`/jobs/${id}`, data),
  checkNumber: (jobNumber) => api.get('/jobs/check-number', { params: { jobNumber } }),
  allocationOptions: () => api.get('/jobs/allocation-options'),
  saveCostSheet: (id, data) => api.put(`/jobs/${id}/cost-sheet`, data),
};

export const mirAPI = {
  getAll: (params = {}) => api.get('/mir', { params }),
  getById: (id) => api.get(`/mir/${id}`),
  availability: (params) => api.get('/mir/availability', { params }),
  masters: () => api.get('/mir/masters'),
  createDispatch: (data) => api.post('/mir/dispatch', data),
  createReturn: (data) => api.post('/mir/return', data),
  confirmDispatch: (id, data) => api.post(`/mir/${id}/confirm-dispatch`, data),
  confirmReturn: (id, data) => api.post(`/mir/${id}/confirm-return`, data),
};

// ==================== RECRUITMENT (HR) APIs ====================
export const recruitmentAPI = {
  getAll: (params = {}) => api.get('/recruitment', { params }),
  getStats: () => api.get('/recruitment/stats'),
  getRecruiters: () => api.get('/recruitment/recruiters'),
  getById: (id) => api.get(`/recruitment/${id}`),
  create: (data) => api.post('/recruitment', data),
  createFromSales: (salesEntryId, data = {}) => api.post(`/recruitment/from-sales/${salesEntryId}`, data),
  update: (id, data) => api.put(`/recruitment/${id}`, data),
  reassign: (id, data) => api.put(`/recruitment/${id}/reassign`, data),
  delete: (id) => api.delete(`/recruitment/${id}`),
};

// ==================== FOLLOW-UP APIs ====================
export const followUpAPI = {
  create: (data) => api.post('/follow-ups', data),
  getMy: (params = {}) => api.get('/follow-ups/my', { params }),
  getBySalesEntry: (salesEntryId) => api.get(`/follow-ups/sales/${salesEntryId}`),
  getById: (id) => api.get(`/follow-ups/${id}`),
  update: (id, data) => api.put(`/follow-ups/${id}`, data),
  delete: (id) => api.delete(`/follow-ups/${id}`),
};

// ==================== NOTIFICATION APIs ====================
export const notificationAPI = {
  getAll: (params = {}) => api.get('/notifications', { params }),
  getUnreadCount: () => api.get('/notifications/unread-count'),
  getReminders: () => api.get('/notifications/reminders'),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/read-all'),
  delete: (id) => api.delete(`/notifications/${id}`),
  clearRead: () => api.delete('/notifications/clear-read'),
  create: (data) => api.post('/notifications', data),
  generateOverdue: () => api.post('/notifications/generate-overdue'),
  // Dismiss endpoints for reminders
  dismissReminder: (id) => api.put(`/notifications/reminders/${id}/dismiss`),
  dismissAllReminders: () => api.put('/notifications/reminders/dismiss-all'),
};

// ==================== DASHBOARD APIs ====================
export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
  getAnalytics: (params = {}) => api.get('/dashboard/analytics', { params }),
  getActivities: () => api.get('/dashboard/activities'),
  getSalespersonPerformance: () => api.get('/dashboard/salesperson-performance'),
};

// ==================== VENDOR APIs ====================
// Vendors are shared between the Purchase and Finance departments — the backend
// deliberately does not department-scope them.
export const vendorAPI = {
  getAll: (params = {}) => api.get('/vendors', { params }),
  getStats: () => api.get('/vendors/stats'),
  getById: (id) => api.get(`/vendors/${id}`),
  create: (data) => api.post('/vendors', data),
  // Generate a KYC link without filling in the Add Vendor form — the vendor
  // supplies their own details. Independent of create() above.
  createKycRequest: (data) => api.post('/vendors/kyc-request', data),
  update: (id, data) => api.put(`/vendors/${id}`, data),
  delete: (id) => api.delete(`/vendors/${id}`),
  // KYC link management (Purchase Manager, Operations, Finance, Admin)
  // Read the link already saved — never mints a new one.
  getSavedKycLink: (id) => api.get(`/vendors/${id}/kyc-link`),
  generateKycLink: (id, data = {}) => api.post(`/vendors/${id}/kyc-link`, data),
  markKycLinkSent: (id, data = {}) => api.post(`/vendors/${id}/kyc-link/sent`, data),
  // KYC review — the backend rejects non-Finance callers with 403
  startKycReview: (id) => api.post(`/vendors/${id}/kyc/review`),
  decideKyc: (id, data) => api.post(`/vendors/${id}/kyc/decision`, data),
  // Correction / resubmission. Finance sends a KYC back; the owning department
  // then generates a Correction KYC Link for the details the vendor must fix.
  requestKycCorrection: (id, data) => api.post(`/vendors/${id}/kyc/correction-request`, data),
  getCorrectionOptions: (id) => api.get(`/vendors/${id}/kyc/correction`),
  generateCorrectionLink: (id, data) => api.post(`/vendors/${id}/kyc/correction-link`, data),
  // Vendor Codes — Finance, admin and director only; the backend refuses everyone else with 403
  checkVendorCode: (code, vendorId) => api.get('/vendors/vendor-codes/check', { params: { code, vendor: vendorId } }),
  assignVendorCode: (id, code) => api.post(`/vendors/${id}/vendor-code`, { code }),
  // Finance department, Admin and Director only
  setAlice: (id, alice) => api.put(`/vendors/${id}/alice`, { alice }),
  changeVendorCode: (id, code, reason) => api.put(`/vendors/${id}/vendor-code`, { code, reason }),
  // KYC documents. Cloudinary assets are authenticated, so the backend issues
  // short-lived signed view/download URLs after checking permissions.
  getDocuments: (id) => api.get(`/vendors/${id}/documents`),
  documentUrl: (id, docId, download = false) =>
    api.get(`/vendors/${id}/documents/${docId}`, { params: { download, format: 'json' } }),
};

// ==================== PURCHASE ORDER APIs ====================
export const purchaseOrderAPI = {
  getAll: (params = {}) => api.get('/purchase-orders', { params }),
  getStats: () => api.get('/purchase-orders/stats'),
  // Terms used on previous POs, offered as suggestions on the next one
  // Pass { q } to search every saved term for matches while typing
  getTermsSuggestions: (params = {}) => api.get('/purchase-orders/terms-suggestions', { params }),
  getById: (id) => api.get(`/purchase-orders/${id}`),
  create: (data) => api.post('/purchase-orders', data),
  update: (id, data) => api.put(`/purchase-orders/${id}`, data),
  setStatus: (id, data) => api.post(`/purchase-orders/${id}/status`, data),
  delete: (id) => api.delete(`/purchase-orders/${id}`),
};

// ==================== RATE COMPARISON APIs ====================
// The approval step that precedes a Purchase Order. Decisions are Director /
// Admin only — the backend rejects anyone else with 403.
export const rateComparisonAPI = {
  getAll: (params = {}) => api.get('/rate-comparisons', { params }),
  getStats: () => api.get('/rate-comparisons/stats'),
  getById: (id) => api.get(`/rate-comparisons/${id}`),
  create: (data) => api.post('/rate-comparisons', data),
  update: (id, data) => api.put(`/rate-comparisons/${id}`, data),
  submit: (id) => api.post(`/rate-comparisons/${id}/submit`),
  decide: (id, data) => api.post(`/rate-comparisons/${id}/decision`, data),
  delete: (id) => api.delete(`/rate-comparisons/${id}`),
};

// ==================== PUBLIC KYC FORM ====================
// The vendor filling this in has no CRM account, so these calls must NOT carry
// the auth token or the department param. A bare axios instance is used so the
// interceptors above never touch them.
const publicApi = axios.create({ baseURL: API_BASE_URL });

// Documents are uploaded in pieces. The hosting (Apache + Passenger) does not
// pass on any request body of 128 KiB or more — such a request never reaches
// the API and never gets an answer — so no request may carry a whole document.
// Must match KYC_CHUNK_BYTES on the server.
const KYC_CHUNK_BYTES = 96 * 1024;
const KYC_PARALLEL_PIECES = 3;
// One piece is at most 96 KiB: a minute is generous even on a very slow
// connection. A piece that fails is retried with a growing pause.
const KYC_PIECE_TIMEOUT_MS = 60000;
const KYC_PIECE_TRIES = 4;
// The final submission carries only the form's text. The server then stores
// the documents (it gives up on its document store after 45 s) and saves, so
// silence beyond this means no reply is coming.
const KYC_SERVER_REPLY_MS = 120000;
const KYC_LOAD_TIMEOUT_MS = 20000;

// Documents fully uploaded during this visit, so submitting again (after fixing
// a field, say) does not send them again: File -> uploadId
const uploadedFiles = new WeakMap();

const randomId = (length) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = globalThis.crypto?.getRandomValues
    ? globalThis.crypto.getRandomValues(new Uint8Array(length))
    : Array.from({ length }, () => Math.floor(Math.random() * 256));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const multipart = { 'Content-Type': 'multipart/form-data' };
// The API has no piece endpoint yet (backend not updated): send the old way
const NO_PIECE_ROUTE = 'kyc-no-piece-route';

export const kycAPI = {
  getForm: (token) => publicApi.get(`/kyc/${token}`, { timeout: KYC_LOAD_TIMEOUT_MS }),
  /**
   * Upload the form's documents in pieces, then submit the form.
   *
   * @param formData the form exactly as built for a single request: text
   *                 fields plus one File per document slot
   * @param onProgress optional (percent:number) => void — share of the
   *                 documents' bytes the server has confirmed
   *
   * When no answer comes back, the rejected error carries
   *   kycPhase:   'upload_stalled' | 'connection_lost' (while sending documents)
   *               | 'no_reply' (documents sent, the submission went unanswered)
   *   kycPercent: how much of the documents had been sent
   * and every rejected error carries kycReference, the attempt's log reference,
   * so the form can say what actually happened.
   */
  submit: async (token, formData, onProgress) => {
    // Tags this attempt in the server log; shown to the vendor if it fails so
    // the attempt can be looked up (no log entry = it never reached the server)
    const reference = randomId(8);
    const params = { attempt: reference };
    const fields = [];
    const documents = [];
    for (const [key, value] of formData.entries()) {
      if (typeof value === 'string') fields.push([key, value]);
      else documents.push({ field: key, file: value });
    }
    const total = documents.reduce((sum, d) => sum + d.file.size, 0);
    let sent = 0;
    const percent = () => (total ? Math.min(100, Math.round((sent * 100) / total)) : 100);
    const report = () => { if (onProgress) onProgress(percent()); };
    const tag = (err, phase) => {
      err.kycPhase = phase;
      err.kycPercent = percent();
      err.kycReference = reference;
      return err;
    };

    // One piece, retried when the connection drops or the server stumbles.
    // A refusal (4xx) is final: the form shows the server's message.
    const sendPiece = async (doc, index) => {
      const start = index * KYC_CHUNK_BYTES;
      const piece = doc.file.slice(start, Math.min(start + KYC_CHUNK_BYTES, doc.file.size));
      const body = new FormData();
      body.append('uploadId', doc.uploadId);
      body.append('field', doc.field);
      body.append('fileName', doc.file.name);
      body.append('mimeType', doc.file.type || 'application/octet-stream');
      body.append('size', String(doc.file.size));
      body.append('chunks', String(doc.chunks));
      body.append('index', String(index));
      body.append('chunk', piece, 'piece');
      for (let attempt = 1; ; attempt += 1) {
        try {
          await publicApi.post(`/kyc/${token}/chunk`, body, { headers: multipart, params, timeout: KYC_PIECE_TIMEOUT_MS });
          sent += piece.size;
          report();
          return;
        } catch (err) {
          const status = err.response?.status;
          if (status === 404 && /not found/i.test(err.response?.data?.message || '')) throw Object.assign(err, { code: NO_PIECE_ROUTE });
          const retry = !status || status >= 500;
          if (!retry || attempt >= KYC_PIECE_TRIES) {
            throw err.response ? tag(err) : tag(err, err.code === 'ECONNABORTED' ? 'upload_stalled' : 'connection_lost');
          }
          await pause(1000 * 2 ** (attempt - 1));
        }
      }
    };

    const send = async () => {
      // 1. The documents, in pieces, a few at a time
      sent = 0;
      const queue = [];
      documents.forEach((doc) => {
        doc.uploadId = uploadedFiles.get(doc.file);
        doc.chunks = Math.max(1, Math.ceil(doc.file.size / KYC_CHUNK_BYTES));
        if (doc.uploadId) { sent += doc.file.size; return; }
        doc.uploadId = randomId(20);
        for (let i = 0; i < doc.chunks; i += 1) queue.push([doc, i]);
      });
      report();
      let failed = false;
      const worker = async () => {
        while (queue.length && !failed) {
          const [doc, index] = queue.shift();
          try { await sendPiece(doc, index); } catch (err) { failed = true; throw err; }
        }
      };
      await Promise.all(Array.from({ length: Math.min(KYC_PARALLEL_PIECES, queue.length) }, worker));
      documents.forEach((doc) => uploadedFiles.set(doc.file, doc.uploadId));

      // 2. The form itself, naming the uploaded documents
      const body = new FormData();
      fields.forEach(([key, value]) => body.append(key, value));
      if (documents.length) {
        body.append('uploads', JSON.stringify(documents.map((d) => ({
          uploadId: d.uploadId, field: d.field, fileName: d.file.name, size: d.file.size,
        }))));
      }
      try {
        return await publicApi.post(`/kyc/${token}`, body, { headers: multipart, params, timeout: KYC_SERVER_REPLY_MS });
      } catch (err) {
        throw err.response ? tag(err) : tag(err, 'no_reply');
      }
    };

    try {
      return await send();
    } catch (err) {
      if (err.code === NO_PIECE_ROUTE) {
        return publicApi.post(`/kyc/${token}`, formData, { headers: multipart, params, timeout: KYC_SERVER_REPLY_MS })
          .catch((e) => { throw e.response ? tag(e) : tag(e, 'no_reply'); });
      }
      // Pieces kept from an earlier attempt had expired: upload everything again, once
      if (err.response?.data?.status === 'upload_incomplete') {
        documents.forEach((doc) => uploadedFiles.delete(doc.file));
        return send();
      }
      throw err;
    }
  },
  /**
   * After a submission whose outcome is unknown, ask whether it was recorded.
   * @returns {Promise<'submitted'|'open'|'unknown'>}
   */
  checkSubmitted: async (token) => {
    try {
      await publicApi.get(`/kyc/${token}`, { timeout: KYC_LOAD_TIMEOUT_MS });
      return 'open';
    } catch (err) {
      return err.response?.status === 409 ? 'submitted' : 'unknown';
    }
  },
};

// ==================== BRANCH APIs ====================
export const branchAPI = {
  getAll: () => api.get('/branches'),
  getById: (id) => api.get(`/branches/${id}`),
  create: (data) => api.post('/branches', data),
  update: (id, data) => api.put(`/branches/${id}`, data),
  delete: (id) => api.delete(`/branches/${id}`),
};

export default api;
