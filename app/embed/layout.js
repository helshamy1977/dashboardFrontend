"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Inner component that uses useSearchParams
 */
function EmbedLayoutInner({ children }) {
  const searchParams = useSearchParams();
  const theme = searchParams.get("theme");
  const [mounted, setMounted] = useState(false);

  // Wait for client mount to avoid hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Apply theme from URL parameter
  useEffect(() => {
    if (mounted && (theme === "light" || theme === "dark")) {
      document.documentElement.setAttribute("data-theme", theme);
    }
  }, [theme, mounted]);

  return (
    <div className="embed-container">
      {children}
    </div>
  );
}

/**
 * Minimal layout for embedded dashboards and widgets.
 * No sidebar, topbar, or navigation - just the content.
 */
export default function EmbedLayout({ children }) {
  return (
    <Suspense fallback={<div className="embed-container" style={{ minHeight: "100vh", background: "#0a0e14" }} />}>
      <EmbedLayoutInner>{children}</EmbedLayoutInner>
    </Suspense>
  );
}
