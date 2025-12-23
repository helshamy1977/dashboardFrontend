"use client";

import { useState, Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../../../contexts/AuthContext";
import styles from "../login/login.module.css";

function RegisterForm() {
  const router = useRouter();
  const { register, isAuthenticated, loading: authLoading } = useAuth();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    company: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(1);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.push("/projects");
    }
  }, [authLoading, isAuthenticated, router]);

  function handleChange(e) {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  }

  function validateStep1() {
    if (!formData.name.trim()) {
      setError("Name is required");
      return false;
    }
    if (!formData.email.trim()) {
      setError("Email is required");
      return false;
    }
    if (!formData.company.trim()) {
      setError("Company/Organization name is required");
      return false;
    }
    setError("");
    return true;
  }

  function validateStep2() {
    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters");
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return false;
    }
    setError("");
    return true;
  }

  function handleNext() {
    if (validateStep1()) {
      setStep(2);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    
    if (!validateStep2()) return;

    setLoading(true);
    setError("");

    const result = await register(
      formData.email,
      formData.password,
      formData.name,
      formData.company
    );

    if (result.success) {
      router.push("/onboarding");
    } else {
      setError(result.error || "Registration failed");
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
        <div className={styles.authBranding} style={{ background: "linear-gradient(135deg, #065f46 0%, #047857 50%, #10b981 100%)" }}>
          <div className={styles.brandingContent}>
            <div className={styles.logo}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="40" height="40">
                <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
              </svg>
            </div>
            <h1 className={styles.title}>Dashboard Engine</h1>
            <p className={styles.subtitle}>
              Start building powerful dashboards in minutes
            </p>
            <div className={styles.features}>
              <div className={styles.feature}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                <span>Free tier available</span>
              </div>
              <div className={styles.feature}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                <span>Your own isolated workspace</span>
              </div>
              <div className={styles.feature}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                <span>Invite your team members</span>
              </div>
              <div className={styles.feature}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                  <path d="M22 4L12 14.01l-3-3" />
                </svg>
                <span>Enterprise-grade security</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Registration Form */}
        <div className={styles.formContainer}>
          <div className={styles.formWrapper}>
            <div className={styles.formHeader}>
              <h2>Create your account</h2>
              <p>Start your free trial today</p>
            </div>

            {/* Progress indicator */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "24px", gap: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", opacity: step >= 1 ? 1 : 0.5 }}>
                <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: step >= 1 ? "var(--accent-blue)" : "var(--bg-tertiary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "600", color: step >= 1 ? "white" : "var(--text-secondary)" }}>1</span>
                <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Your Info</span>
              </div>
              <div style={{ width: "40px", height: "2px", background: "var(--border-subtle)" }}></div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", opacity: step >= 2 ? 1 : 0.5 }}>
                <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: step >= 2 ? "var(--accent-blue)" : "var(--bg-tertiary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "600", color: step >= 2 ? "white" : "var(--text-secondary)" }}>2</span>
                <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Password</span>
              </div>
            </div>

            {error && (
              <div className={styles.error}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M15 9l-6 6M9 9l6 6" />
                </svg>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className={styles.form}>
              {step === 1 && (
                <>
                  <div className="form-group">
                    <label className="form-label">Your name</label>
                    <input
                      type="text"
                      name="name"
                      className="form-input"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="John Doe"
                      required
                      autoFocus
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Work email</label>
                    <input
                      type="email"
                      name="email"
                      className="form-input"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="you@company.com"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Company / Organization</label>
                    <input
                      type="text"
                      name="company"
                      className="form-input"
                      value={formData.company}
                      onChange={handleChange}
                      placeholder="Acme Corp"
                      required
                    />
                    <p style={{ fontSize: "12px", color: "var(--text-tertiary)", marginTop: "4px" }}>This will be your workspace name</p>
                  </div>

                  <button
                    type="button"
                    className={`btn btn-primary ${styles.submitBtn}`}
                    onClick={handleNext}
                  >
                    Continue
                  </button>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="form-group">
                    <label className="form-label">Password</label>
                    <input
                      type="password"
                      name="password"
                      className="form-input"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="At least 8 characters"
                      required
                      minLength={8}
                      autoFocus
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Confirm password</label>
                    <input
                      type="password"
                      name="confirmPassword"
                      className="form-input"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Confirm your password"
                      required
                    />
                  </div>

                  <div style={{ display: "flex", gap: "12px" }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setStep(1)}
                      disabled={loading}
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className={`btn btn-primary ${styles.submitBtn}`}
                      disabled={loading}
                    >
                      {loading ? "Creating account..." : "Create account"}
                    </button>
                  </div>
                </>
              )}
            </form>

            <div className={styles.divider}>
              <span>or</span>
            </div>

            <div className={styles.footer}>
              <p>
                Already have an account?{" "}
                <Link href="/login" className={styles.link}>
                  Sign in
                </Link>
              </p>
            </div>

            <p style={{ textAlign: "center", fontSize: "12px", color: "var(--text-tertiary)", marginTop: "24px", lineHeight: "1.6" }}>
              By creating an account, you agree to our{" "}
              <a href="#" className={styles.link}>Terms of Service</a> and{" "}
              <a href="#" className={styles.link}>Privacy Policy</a>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0e14" }}>
        <div style={{ color: "#8b949e" }}>Loading...</div>
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
