"use client";

import { useState, Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../../../contexts/AuthContext";
import styles from "./login.module.css";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated, loading: authLoading } = useAuth();
  
  const callbackUrl = searchParams.get("callbackUrl") || "/projects";
  const errorParam = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(errorParam ? "Invalid credentials" : "");

  // Redirect if already authenticated
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.push(callbackUrl);
    }
  }, [authLoading, isAuthenticated, router, callbackUrl]);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");

    const result = await login(email, password);

    if (result.success) {
      if (result.data.user?.must_change_password) {
        router.push("/change-password?required=true");
      } else if (!result.data.user?.onboarding_complete && result.data.user?.is_tenant_owner) {
        router.push("/onboarding");
      } else if (result.data.projects?.length === 0) {
        router.push("/projects/new");
      } else {
        router.push(callbackUrl);
      }
    } else {
      setErrorMessage(result.error || "Login failed");
    }
    
    setLoading(false);
  }

  if (authLoading) {
    return (
      <div className={styles.authPage}>
        <div className={styles.loadingContainer}>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.authPage}>
      <div className={styles.authContainer}>
        {/* Left side - Branding */}
        <div className={styles.authBranding}>
          <div className={styles.brandingContent}>
            <div className={styles.logo}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="40" height="40">
                <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
              </svg>
            </div>
            <h1 className={styles.title}>Dashboard Engine</h1>
            <p className={styles.subtitle}>
              Enterprise-grade BI platform with AI-powered analytics
            </p>
            <div className={styles.features}>
              <div className={styles.feature}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                <span>Multi-tenant workspace isolation</span>
              </div>
              <div className={styles.feature}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                <span>Connect to Trino, PostgreSQL & more</span>
              </div>
              <div className={styles.feature}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                <span>AI-powered chat with your data</span>
              </div>
              <div className={styles.feature}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                <span>Role-based access control</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Login Form */}
        <div className={styles.formContainer}>
          <div className={styles.formWrapper}>
            <div className={styles.formHeader}>
              <h2>Welcome back</h2>
              <p>Sign in to your account to continue</p>
            </div>

            {errorMessage && (
              <div className={styles.error}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M15 9l-6 6M9 9l6 6" />
                </svg>
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className={styles.form}>
              <div className="form-group">
                <label className="form-label">Email address</label>
                <input
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                  autoFocus
                />
              </div>

              <div className="form-group">
                <div className={styles.passwordHeader}>
                  <label className="form-label">Password</label>
                  <Link href="/forgot-password" className={styles.link}>
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              <button
                type="submit"
                className={`btn btn-primary ${styles.submitBtn}`}
                disabled={loading}
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>

            <div className={styles.divider}>
              <span>or</span>
            </div>

            <div className={styles.footer}>
              <p>
                Don't have an account?{" "}
                <Link href="/register" className={styles.link}>
                  Create one
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0e14" }}>
        <div style={{ color: "#8b949e" }}>Loading...</div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
