"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function ChangePasswordPage() {
  const { data: session, update } = useSession();
  const router = useRouter();
  
  const [formData, setFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Password strength indicators
  const passwordStrength = {
    minLength: formData.newPassword.length >= 8,
    hasUppercase: /[A-Z]/.test(formData.newPassword),
    hasLowercase: /[a-z]/.test(formData.newPassword),
    hasNumber: /[0-9]/.test(formData.newPassword),
    hasSpecial: /[!@#$%^&*(),.?":{}|<>]/.test(formData.newPassword),
  };
  
  const strengthScore = Object.values(passwordStrength).filter(Boolean).length;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    // Validation
    if (formData.newPassword !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (formData.newPassword.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    if (strengthScore < 3) {
      setError("Password is too weak. Please include more character types.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/auth/change-password`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`,
        },
        credentials: "include",
        body: JSON.stringify({
          current_password: formData.currentPassword,
          new_password: formData.newPassword,
          user_id: session?.user?.id,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to change password");
      }

      // Update session to remove must_change_password flag
      await update({ mustChangePassword: false });
      
      // Redirect to dashboards
      router.push("/dashboards");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function getStrengthColor() {
    if (strengthScore <= 2) return "var(--accent-red)";
    if (strengthScore <= 3) return "var(--accent-amber)";
    return "var(--accent-green)";
  }

  function getStrengthLabel() {
    if (strengthScore <= 2) return "Weak";
    if (strengthScore <= 3) return "Fair";
    if (strengthScore <= 4) return "Good";
    return "Strong";
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--bg-primary)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "20px",
    }}>
      <div style={{
        width: "100%",
        maxWidth: "440px",
        background: "var(--bg-secondary)",
        borderRadius: "var(--radius-xl)",
        border: "1px solid var(--border-subtle)",
        padding: "40px",
      }}>
        {/* Icon */}
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <div style={{
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            background: "rgba(251, 191, 36, 0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-amber)" strokeWidth="2" width="32" height="32">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 8px" }}>
            Change Your Password
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "14px", margin: 0 }}>
            {session?.user?.mustChangePassword 
              ? "For security, you must change your password before continuing."
              : "Update your password to keep your account secure."
            }
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Current Password */}
          <div className="form-group">
            <label className="form-label">Current Password</label>
            <div style={{ position: "relative" }}>
              <input
                type={showCurrentPassword ? "text" : "password"}
                className="form-input"
                value={formData.currentPassword}
                onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                placeholder="Enter your current password"
                required
                style={{ paddingRight: "40px" }}
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                style={{
                  position: "absolute",
                  right: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--text-tertiary)",
                  padding: "4px",
                }}
              >
                {showCurrentPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div className="form-group">
            <label className="form-label">New Password</label>
            <div style={{ position: "relative" }}>
              <input
                type={showNewPassword ? "text" : "password"}
                className="form-input"
                value={formData.newPassword}
                onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                placeholder="Enter new password"
                required
                minLength={8}
                style={{ paddingRight: "40px" }}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                style={{
                  position: "absolute",
                  right: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--text-tertiary)",
                  padding: "4px",
                }}
              >
                {showNewPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            {/* Password Strength Indicator */}
            {formData.newPassword && (
              <div style={{ marginTop: "12px" }}>
                <div style={{ display: "flex", gap: "4px", marginBottom: "8px" }}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        height: "4px",
                        borderRadius: "2px",
                        background: i <= strengthScore ? getStrengthColor() : "var(--bg-tertiary)",
                        transition: "background 0.2s",
                      }}
                    />
                  ))}
                </div>
                <div style={{ fontSize: "12px", color: getStrengthColor(), marginBottom: "8px" }}>
                  Password strength: {getStrengthLabel()}
                </div>
                <div style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px" }}>
                    <span style={{ color: passwordStrength.minLength ? "var(--accent-green)" : "var(--text-tertiary)" }}>
                      {passwordStrength.minLength ? "✓" : "○"} 8+ characters
                    </span>
                    <span style={{ color: passwordStrength.hasUppercase ? "var(--accent-green)" : "var(--text-tertiary)" }}>
                      {passwordStrength.hasUppercase ? "✓" : "○"} Uppercase
                    </span>
                    <span style={{ color: passwordStrength.hasLowercase ? "var(--accent-green)" : "var(--text-tertiary)" }}>
                      {passwordStrength.hasLowercase ? "✓" : "○"} Lowercase
                    </span>
                    <span style={{ color: passwordStrength.hasNumber ? "var(--accent-green)" : "var(--text-tertiary)" }}>
                      {passwordStrength.hasNumber ? "✓" : "○"} Number
                    </span>
                    <span style={{ color: passwordStrength.hasSpecial ? "var(--accent-green)" : "var(--text-tertiary)" }}>
                      {passwordStrength.hasSpecial ? "✓" : "○"} Special char
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Confirm Password */}
          <div className="form-group">
            <label className="form-label">Confirm New Password</label>
            <input
              type="password"
              className="form-input"
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              placeholder="Confirm new password"
              required
            />
            {formData.confirmPassword && formData.newPassword !== formData.confirmPassword && (
              <span style={{ fontSize: "12px", color: "var(--accent-red)", marginTop: "4px", display: "block" }}>
                Passwords do not match
              </span>
            )}
          </div>

          {error && (
            <div style={{
              padding: "12px",
              background: "rgba(239, 68, 68, 0.1)",
              border: "1px solid rgba(239, 68, 68, 0.2)",
              borderRadius: "var(--radius-md)",
              color: "var(--accent-red)",
              fontSize: "13px",
              marginBottom: "16px",
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !formData.currentPassword || !formData.newPassword || formData.newPassword !== formData.confirmPassword}
            style={{ width: "100%", marginTop: "8px" }}
          >
            {loading ? "Changing Password..." : "Change Password"}
          </button>
        </form>

        {!session?.user?.mustChangePassword && (
          <div style={{ textAlign: "center", marginTop: "20px" }}>
            <button
              onClick={() => router.back()}
              style={{
                background: "none",
                border: "none",
                color: "var(--accent-blue)",
                cursor: "pointer",
                fontSize: "14px",
              }}
            >
              Cancel and go back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

