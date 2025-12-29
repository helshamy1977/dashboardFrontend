"use client";

import { useEffect, useState } from "react";

/**
 * Simple toast notification component
 * Usage: showToast("Success message", "success") or showToast("Error message", "error")
 */
let toastId = 0;
const toasts = new Map();
const listeners = new Set();

function showToast(message, type = "success", duration = 3000) {
  // Only work on client side
  if (typeof window === "undefined") return;
  
  const id = toastId++;
  const toast = { id, message, type, duration };
  toasts.set(id, toast);
  listeners.forEach((listener) => listener(toasts));
  
  setTimeout(() => {
    toasts.delete(id);
    listeners.forEach((listener) => listener(toasts));
  }, duration);
  
  return id;
}

export function useToast() {
  const [toastList, setToastList] = useState([]);
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
    const listener = (newToasts) => {
      setToastList(Array.from(newToasts.values()));
    };
    listeners.add(listener);
    listener(toasts);
    
    return () => {
      listeners.delete(listener);
    };
  }, []);
  
  return { toasts: mounted ? toastList : [], showToast };
}

export default function ToastContainer() {
  const { toasts } = useToast();
  const [mounted, setMounted] = useState(false);
  
  // Only render on client to avoid hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);
  
  if (!mounted) {
    return null;
  }
  
  return (
    <div
      style={{
        position: "fixed",
        bottom: "24px",
        right: "24px",
        zIndex: 10000,
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        pointerEvents: "none",
      }}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          style={{
            padding: "16px 20px",
            background: toast.type === "success" ? "#10b981" : toast.type === "error" ? "#ef4444" : "#3b82f6",
            color: "white",
            borderRadius: "8px",
            boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
            display: "flex",
            alignItems: "center",
            gap: "12px",
            minWidth: "300px",
            maxWidth: "500px",
            pointerEvents: "auto",
            animation: "slideInRight 0.3s ease-out",
          }}
        >
          {toast.type === "success" && (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
              <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
              <path d="M22 4L12 14.01l-3-3" />
            </svg>
          )}
          {toast.type === "error" && (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          )}
          <span style={{ flex: 1, fontSize: "14px", lineHeight: "1.5" }}>{toast.message}</span>
        </div>
      ))}
      <style jsx>{`
        @keyframes slideInRight {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}

export { showToast };

