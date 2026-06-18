import { useEffect, useRef } from "react";
import { useLocation, useNavigation } from "react-router-dom";
import NProgress from "nprogress";

NProgress.configure({ showSpinner: false, trickleSpeed: 120, minimum: 0.12 });

/**
 * Global top progress bar.
 * - Animates on every route change.
 * - Also drives off fetch() so live data requests show progress.
 */
export function TopProgress() {
  const location = useLocation();
  // useNavigation is data-router only; guard against errors
  let navState: string | undefined;
  try {
    const fn = useNavigation as unknown as (() => { state?: string }) | undefined;
    navState = fn?.()?.state;
  } catch { /* not a data router */ }

  // Route change pulse
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    NProgress.start();
    const t = setTimeout(() => NProgress.done(), 450);
    return () => clearTimeout(t);
  }, [location.pathname, location.search]);

  // React Router data-router transitions
  useEffect(() => {
    if (!navState) return;
    if (navState === "loading" || navState === "submitting") NProgress.start();
    else NProgress.done();
  }, [navState]);

  // Patch fetch to track in-flight requests
  useEffect(() => {
    const orig = window.fetch;
    let inflight = 0;
    const start = () => { inflight++; if (inflight === 1) NProgress.start(); };
    const stop = () => { inflight = Math.max(0, inflight - 1); if (inflight === 0) NProgress.done(); };
    window.fetch = async (...args) => {
      start();
      try { return await orig(...args); }
      finally { stop(); }
    };
    return () => { window.fetch = orig; };
  }, []);

  return null;
}
