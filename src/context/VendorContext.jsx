import { createContext, useContext, useState, useCallback } from 'react';
import { vendorAPI } from '../services/api';

// Shared vendor + KYC state for both the Purchase and Finance departments.
// Follows the same conventions as the existing contexts: methods resolve to
// { success, data } or { success: false, message } and never throw into a page.

const VendorContext = createContext(null);

export const VendorProvider = ({ children }) => {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchVendors = useCallback(async (params = {}) => {
    setLoading(true);
    try {
      const rowsOf = (res) => {
        const data = res.data.data || res.data;
        return Array.isArray(data) ? data : data.entries || [];
      };
      const res = await vendorAPI.getAll({ limit: 1000, ...params });
      let list = rowsOf(res);
      // The whole register, not just its first page: counts, filters and search
      // on the vendor pages work on this list, so it must be complete
      const pages = res.data.pagination?.totalPages || 1;
      if (pages > 1 && !params.page) {
        const rest = await Promise.all(
          Array.from({ length: pages - 1 }, (_, i) => vendorAPI.getAll({ limit: 1000, ...params, page: i + 2 }))
        );
        // A record added meanwhile can shift a row onto the next page: once each
        list = [...new Map(list.concat(...rest.map(rowsOf)).map((v) => [v._id, v])).values()];
      }
      setVendors(list);
      return list;
    } catch (err) {
      console.error('Error fetching vendors:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await vendorAPI.getStats();
      return res.data.data || null;
    } catch (err) {
      console.error('Error fetching vendor stats:', err);
      return null;
    }
  }, []);

  const getVendor = useCallback(async (id) => {
    try {
      const res = await vendorAPI.getById(id);
      return res.data.data || null;
    } catch (err) {
      console.error('Error fetching vendor:', err);
      return null;
    }
  }, []);

  // Replace one vendor in the list, or prepend it if it is new
  const upsert = (vendor) =>
    setVendors((prev) => {
      const idx = prev.findIndex((v) => v._id === vendor._id);
      if (idx === -1) return [vendor, ...prev];
      const next = [...prev];
      next[idx] = vendor;
      return next;
    });

  const addVendor = useCallback(async (payload) => {
    try {
      const res = await vendorAPI.create(payload);
      const vendor = res.data.data;
      setVendors((prev) => [vendor, ...prev]);
      return { success: true, data: vendor };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'Failed to add vendor',
      };
    }
  }, []);

  // Generate a KYC link without going through the Add Vendor form.
  // Returns { success, data: { kycLink, vendor, ... } } or a duplicate hint.
  const createKycRequest = useCallback(async (payload) => {
    try {
      const res = await vendorAPI.createKycRequest(payload);
      if (res.data.data?.vendor) upsert(res.data.data.vendor);
      return { success: true, data: res.data.data, message: res.data.message };
    } catch (err) {
      const d = err.response?.data;
      return {
        success: false,
        message: d?.message || 'Failed to generate the KYC link',
        requiresConfirmation: !!d?.requiresConfirmation,
        existingVendorId: d?.data?.vendorId || null,
      };
    }
  }, []);

  const updateVendor = useCallback(async (id, payload) => {
    try {
      const res = await vendorAPI.update(id, payload);
      upsert(res.data.data);
      return { success: true, data: res.data.data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to update vendor' };
    }
  }, []);

  const deleteVendor = useCallback(async (id) => {
    try {
      await vendorAPI.delete(id);
      setVendors((prev) => prev.filter((v) => v._id !== id));
      return { success: true };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to delete vendor' };
    }
  }, []);

  // Read the KYC link ALREADY saved against a vendor. Never mints a new one,
  // so an existing link the vendor is holding stays valid.
  const getSavedKycLink = useCallback(async (id) => {
    try {
      const res = await vendorAPI.getSavedKycLink(id);
      return { success: true, data: res.data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Could not load the saved KYC link',
      };
    }
  }, []);

  // Generate (or regenerate) the vendor's public KYC link.
  // Returns { success, data: { kycLink, ... }, requiresConfirmation }
  const generateKycLink = useCallback(async (id, opts = {}) => {
    try {
      const res = await vendorAPI.generateKycLink(id, opts);
      if (res.data.data?.vendor) upsert(res.data.data.vendor);
      return { success: true, data: res.data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to generate KYC link',
        requiresConfirmation: !!err.response?.data?.requiresConfirmation,
      };
    }
  }, []);

  const markKycLinkSent = useCallback(async (id, method) => {
    try {
      const res = await vendorAPI.markKycLinkSent(id, { method });
      upsert(res.data.data);
      return { success: true, data: res.data.data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to record share' };
    }
  }, []);

  const startKycReview = useCallback(async (id) => {
    try {
      const res = await vendorAPI.startKycReview(id);
      upsert(res.data.data);
      return { success: true, data: res.data.data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to start review' };
    }
  }, []);

  // Finance-only. A non-Finance caller gets a 403 from the backend.
  const decideKyc = useCallback(async (id, decision, remarks) => {
    try {
      const res = await vendorAPI.decideKyc(id, { decision, remarks });
      upsert(res.data.data);
      return { success: true, data: res.data.data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to record decision' };
    }
  }, []);

  // Finance-only: send a submitted KYC back to its department for correction
  const requestKycCorrection = useCallback(async (id, remarks) => {
    try {
      const res = await vendorAPI.requestKycCorrection(id, { remarks });
      upsert(res.data.data);
      return { success: true, data: res.data.data, message: res.data.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to send the KYC back for correction' };
    }
  }, []);

  // The details/documents a Correction KYC Link may ask for, plus Finance's remarks
  const getCorrectionOptions = useCallback(async (id) => {
    try {
      const res = await vendorAPI.getCorrectionOptions(id);
      return { success: true, data: res.data.data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Could not load the correction options' };
    }
  }, []);

  const generateCorrectionLink = useCallback(async (id, payload) => {
    try {
      const res = await vendorAPI.generateCorrectionLink(id, payload);
      if (res.data.data?.vendor) upsert(res.data.data.vendor);
      return { success: true, data: res.data.data, message: res.data.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to generate the correction link' };
    }
  }, []);

  // --- Vendor Codes (Finance, admin, director only) --------------------------
  // The list row is patched in place so the new code shows at once
  const setRowCode = (id, data) => setVendors((prev) => prev.map((v) => (v._id === id
    ? { ...v, vendorCode: data.vendorCode, vendorCodeAssignedAt: data.vendorCodeAssignedAt, vendorCodeAssignedByName: data.vendorCodeAssignedByName }
    : v)));

  // The Accounts Team's "Alice" reference: saved on its own, then merged into
  // the row so nothing else on it changes
  const setAlice = useCallback(async (id, value) => {
    try {
      const res = await vendorAPI.setAlice(id, value);
      const d = res.data.data;
      setVendors((prev) => prev.map((v) => (v._id === id
        ? { ...v, alice: d.alice, aliceUpdatedAt: d.aliceUpdatedAt, aliceUpdatedByName: d.aliceUpdatedByName }
        : v)));
      return { success: true, data: d, message: res.data.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Could not save Alice' };
    }
  }, []);

  const checkVendorCode = useCallback(async (code, vendorId) => {
    try {
      const res = await vendorAPI.checkVendorCode(code, vendorId);
      return { success: true, data: res.data.data };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Could not check the Vendor Code' };
    }
  }, []);

  const assignVendorCode = useCallback(async (id, code) => {
    try {
      const res = await vendorAPI.assignVendorCode(id, code);
      setRowCode(id, res.data.data);
      return { success: true, data: res.data.data, message: res.data.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to assign the Vendor Code', status: err.response?.data?.status };
    }
  }, []);

  const changeVendorCode = useCallback(async (id, code, reason) => {
    try {
      const res = await vendorAPI.changeVendorCode(id, code, reason);
      setRowCode(id, res.data.data);
      return { success: true, data: res.data.data, message: res.data.message };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to change the Vendor Code', status: err.response?.data?.status };
    }
  }, []);

  return (
    <VendorContext.Provider
      value={{
        vendors,
        loading,
        fetchVendors,
        setAlice,
        fetchStats,
        getVendor,
        addVendor,
        createKycRequest,
        updateVendor,
        deleteVendor,
        getSavedKycLink,
        generateKycLink,
        markKycLinkSent,
        startKycReview,
        decideKyc,
        requestKycCorrection,
        getCorrectionOptions,
        generateCorrectionLink,
        checkVendorCode,
        assignVendorCode,
        changeVendorCode,
      }}
    >
      {children}
    </VendorContext.Provider>
  );
};

export const useVendors = () => {
  const ctx = useContext(VendorContext);
  if (!ctx) throw new Error('useVendors must be used within a VendorProvider');
  return ctx;
};
