"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function PlatformLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Skip auth check on login page
    if (pathname === "/platform/login") {
      setLoading(false);
      return;
    }
    checkPlatformAuth();
  }, [pathname]);

  async function checkPlatformAuth() {
    try {
      const token = localStorage.getItem("platformAdminToken");
      const headers = token ? { "Authorization": `Bearer ${token}` } : {};
      
      const res = await fetch(`${API_BASE}/api/platform/auth/me`, {
        credentials: "include",
        headers,
      });

      if (!res.ok) {
        router.push("/platform/login");
        return;
      }

      const data = await res.json();
      setAdmin(data.admin || data);
    } catch {
      router.push("/platform/login");
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    try {
      await fetch(`${API_BASE}/api/platform/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Ignore
    }
    router.push("/platform/login");
  }

  // Show loading state only for non-login pages
  if (loading && pathname !== "/platform/login") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f172a" }}>
        <p style={{ color: "#94a3b8" }}>Loading...</p>
      </div>
    );
  }

  // Login page - render without sidebar
  if (pathname === "/platform/login") {
    return <>{children}</>;
  }

  const navItems = [
    { path: "/platform", label: "Dashboard", icon: "dashboard" },
    { path: "/platform/tenants", label: "Tenants", icon: "building" },
    { path: "/platform/users", label: "Users", icon: "users" },
    { path: "/platform/admins", label: "Admins", icon: "shield" },
    { path: "/platform/audit-log", label: "Audit Log", icon: "history" },
  ];

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0f172a" }}>
      {/* Sidebar */}
      <aside style={{ width: "240px", background: "#1e293b", borderRight: "1px solid #334155", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "20px", borderBottom: "1px solid #334155" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "40px", height: "40px", background: "linear-gradient(135deg, #dc2626, #f97316)", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="20" height="20">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: "600", color: "white", fontSize: "14px" }}>Platform Admin</div>
              <div style={{ fontSize: "11px", color: "#94a3b8" }}>Super Admin Console</div>
            </div>
          </div>
        </div>

        <nav style={{ padding: "16px 12px", flex: 1 }}>
          {navItems.map((item) => (
            <Link
              key={item.path}
              href={item.path}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "10px 12px",
                borderRadius: "8px",
                marginBottom: "4px",
                color: pathname === item.path ? "white" : "#94a3b8",
                background: pathname === item.path ? "#334155" : "transparent",
                textDecoration: "none",
                fontSize: "13px",
                fontWeight: pathname === item.path ? "500" : "400",
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div style={{ padding: "16px", borderTop: "1px solid #334155" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
            <div style={{ width: "32px", height: "32px", background: "#334155", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "12px", fontWeight: "600" }}>
              {admin?.name?.[0]?.toUpperCase() || "A"}
            </div>
            <div>
              <div style={{ fontSize: "13px", color: "white", fontWeight: "500" }}>{admin?.name || "Admin"}</div>
              <div style={{ fontSize: "11px", color: "#64748b" }}>{admin?.email}</div>
            </div>
          </div>
          <button
            onClick={logout}
            style={{
              width: "100%",
              padding: "8px",
              background: "transparent",
              border: "1px solid #334155",
              borderRadius: "6px",
              color: "#94a3b8",
              fontSize: "12px",
              cursor: "pointer",
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, overflow: "auto" }}>
        {children}
      </main>
    </div>
  );
}

