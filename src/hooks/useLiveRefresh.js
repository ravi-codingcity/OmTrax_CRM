import { useEffect, useRef } from 'react';

// Keep a screen's data current without a manual reload. Vendor KYC forms are
// submitted from outside the CRM, so a Vendors page or dashboard left open
// would otherwise keep showing the list as it was when it was opened (e.g. a
// submitted KYC still listed under its request name as "Link sent").
//
// Calls `load` again:
//   - when the tab or app comes back into view, or the window regains focus;
//   - every `intervalMs` while it is visible.
// Never two at once, and not again within `minGapMs` of the last call.
const useLiveRefresh = (load, { intervalMs = 60000, minGapMs = 10000 } = {}) => {
  const latest = useRef(load);
  latest.current = load;

  useEffect(() => {
    let running = false;
    let last = Date.now(); // the screen's own first load has just started

    const refresh = async () => {
      if (running || document.visibilityState === 'hidden' || Date.now() - last < minGapMs) return;
      running = true;
      last = Date.now();
      try {
        await latest.current();
      } catch (err) {
        console.error('Background refresh failed:', err);
      } finally {
        running = false;
      }
    };

    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    const timer = setInterval(refresh, intervalMs);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refresh);
    };
  }, [intervalMs, minGapMs]);
};

export default useLiveRefresh;
