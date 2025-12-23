"use client";

import { useState, Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../../contexts/AuthContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

function AcceptInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { acceptInvitation } = useAuth();
  
  const token = searchParams.get("token");
  
  const [inviteDetails, setInviteDetails] = useState(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteError, setInviteError] = useState(null);
  
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [passwordRequirements, setPasswordRequirements] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false,
  });

  // Load invitation details
  useEffect(() => {
    if (token) {
      loadInvitationDetails();
    } else {
      setLoadingInvite(false);
    }
  }, [token]);
  
  // Check password strength
  useEffect(() => {
    if (password) {
      const requirements = {
        length: password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        lowercase: /[a-z]/.test(password),
        number: /[0-9]/.test(password),
        special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
      };
      setPasswordRequirements(requirements);
      
      const strength = Object.values(requirements).filter(Boolean).length;
      setPasswordStrength(strength);
    } else {
      setPasswordStrength(0);
      setPasswordRequirements({
        length: false,
        uppercase: false,
        lowercase: false,
        number: false,
        special: false,
      });
    }
  }, [password]);
  
  async function loadInvitationDetails() {
    setLoadingInvite(true);
    setInviteError(null);
    
    try {
      const res = await fetch(`${API_BASE}/api/tenant/invitations/verify?token=${token}`, {
        credentials: "include",
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Invalid or expired invitation");
      }
      
      const data = await res.json();
      setInviteDetails(data);
      
      // Pre-fill name if provided in invitation
      if (data.name) {
        setName(data.name);
      }
    } catch (err) {
      setInviteError(err.message);
    } finally {
      setLoadingInvite(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    
    if (passwordStrength < 3) {
      setError("Please choose a stronger password. Include uppercase, lowercase, numbers, and special characters.");
      return;
    }

    setLoading(true);
    setError("");

    const result = await acceptInvitation(token, password, name);

    if (result.success) {
      router.push("/login?message=Account created successfully. Please sign in.");
    } else {
      setError(result.error || "Failed to accept invitation");
    }
    
    setLoading(false);
  }
  
  if (loadingInvite) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-primary)", padding: 24 }}>
        <div className="card" style={{ padding: 40, textAlign: "center", maxWidth: 400 }}>
          <div style={{ marginBottom: 20 }}>
            <div className="spinner" style={{ margin: "0 auto" }}></div>
          </div>
          <p style={{ color: "var(--text-secondary)" }}>Verifying invitation...</p>
        </div>
      </div>
    );
  }

  if (!token || inviteError) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-primary)", padding: 24 }}>
        <div className="card" style={{ padding: 40, textAlign: "center", maxWidth: 400 }}>
          <div style={{ 
            width: "64px", 
            height: "64px", 
            borderRadius: "50%", 
            background: "rgba(239, 68, 68, 0.1)", 
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center",
            margin: "0 auto 20px",
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-red)" strokeWidth="2" width="32" height="32">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <h2 style={{ marginBottom: 12, color: "var(--accent-red)" }}>Invalid Invitation</h2>
          <p style={{ color: "var(--text-secondary)", marginBottom: 20 }}>
            {inviteError || "This invitation link is invalid or has expired."}
          </p>
          <p style={{ color: "var(--text-tertiary)", fontSize: "13px", marginBottom: 20 }}>
            Please contact your administrator for a new invitation.
          </p>
          <a href="/login" className="btn btn-primary">Go to Login</a>
        </div>
      </div>
    );
  }

  const getPasswordStrengthColor = () => {
    if (passwordStrength === 0) return "#94a3b8";
    if (passwordStrength <= 2) return "#ef4444";
    if (passwordStrength === 3) return "#f59e0b";
    if (passwordStrength === 4) return "#3b82f6";
    return "#22c55e";
  };
  
  const getPasswordStrengthText = () => {
    if (passwordStrength === 0) return "Enter a password";
    if (passwordStrength <= 2) return "Weak";
    if (passwordStrength === 3) return "Fair";
    if (passwordStrength === 4) return "Good";
    return "Strong";
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-primary)", padding: 24 }}>
      <div className="card" style={{ padding: "48px 40px", maxWidth: 480, width: "100%" }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ 
            width: "64px", 
            height: "64px", 
            borderRadius: "50%", 
            background: "rgba(59, 130, 246, 0.1)", 
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center",
            margin: "0 auto 16px",
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-blue)" strokeWidth="2" width="32" height="32">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
          </div>
          <h2 style={{ fontSize: "24px", fontWeight: "700", marginBottom: 8, color: "var(--text-primary)" }}>
            You're Invited!
          </h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>
            Join <strong>{inviteDetails?.tenant_name || "the team"}</strong> to collaborate on dashboards and analytics
          </p>
        </div>
        
        {inviteDetails?.inviter_name && (
          <div style={{ 
            padding: "12px 16px", 
            background: "var(--bg-tertiary)", 
            borderRadius: "var(--radius-md)", 
            marginBottom: "24px",
            fontSize: "13px",
          }}>
            <span style={{ color: "var(--text-tertiary)" }}>Invited by:</span>{" "}
            <span style={{ color: "var(--text-primary)", fontWeight: "500" }}>{inviteDetails.inviter_name}</span>
            {inviteDetails.inviter_email && (
              <span style={{ color: "var(--text-tertiary)" }}> ({inviteDetails.inviter_email})</span>
            )}
          </div>
        )}
        
        {inviteDetails?.message && (
          <div style={{ 
            padding: "12px 16px", 
            background: "rgba(59, 130, 246, 0.05)", 
            borderLeft: "3px solid var(--accent-blue)",
            borderRadius: "var(--radius-md)", 
            marginBottom: "24px",
            fontSize: "13px",
            color: "var(--text-secondary)",
            fontStyle: "italic",
          }}>
            "{inviteDetails.message}"
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              type="email"
              className="form-input"
              value={inviteDetails?.email || ""}
              disabled
              style={{ background: "var(--bg-tertiary)", cursor: "not-allowed" }}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a secure password"
              required
              minLength={8}
            />
            
            {/* Password Strength Meter */}
            {password && (
              <div style={{ marginTop: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "500", color: getPasswordStrengthColor() }}>
                    {getPasswordStrengthText()}
                  </span>
                  <span style={{ fontSize: "11px", color: "var(--text-tertiary)" }}>
                    {passwordStrength}/5
                  </span>
                </div>
                <div style={{ 
                  height: "4px", 
                  background: "var(--bg-tertiary)", 
                  borderRadius: "2px", 
                  overflow: "hidden" 
                }}>
                  <div style={{ 
                    height: "100%", 
                    width: `${(passwordStrength / 5) * 100}%`, 
                    background: getPasswordStrengthColor(),
                    transition: "all 0.3s ease",
                  }} />
                </div>
              </div>
            )}
            
            {/* Password Requirements */}
            {password && (
              <div style={{ marginTop: "12px", padding: "12px", background: "var(--bg-tertiary)", borderRadius: "var(--radius-md)" }}>
                <div style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-secondary)", marginBottom: "8px" }}>
                  Password Requirements:
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  {[
                    { key: "length", label: "At least 8 characters" },
                    { key: "uppercase", label: "One uppercase letter" },
                    { key: "lowercase", label: "One lowercase letter" },
                    { key: "number", label: "One number" },
                    { key: "special", label: "One special character" },
                  ].map(req => (
                    <div key={req.key} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px" }}>
                      {passwordRequirements[req.key] ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-green)" strokeWidth="3" width="12" height="12">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2" width="12" height="12">
                          <circle cx="12" cy="12" r="10" />
                        </svg>
                      )}
                      <span style={{ color: passwordRequirements[req.key] ? "var(--accent-green)" : "var(--text-tertiary)" }}>
                        {req.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Confirm Password</label>
            <input
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              required
              minLength={8}
            />
            {confirmPassword && password !== confirmPassword && (
              <div style={{ marginTop: "6px", fontSize: "12px", color: "var(--accent-red)", display: "flex", alignItems: "center", gap: "4px" }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
                Passwords do not match
              </div>
            )}
            {confirmPassword && password === confirmPassword && (
              <div style={{ marginTop: "6px", fontSize: "12px", color: "var(--accent-green)", display: "flex", alignItems: "center", gap: "4px" }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="14" height="14">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Passwords match
              </div>
            )}
          </div>
          
          {inviteDetails?.roles && inviteDetails.roles.length > 0 && (
            <div style={{ 
              padding: "12px 16px", 
              background: "var(--bg-tertiary)", 
              borderRadius: "var(--radius-md)", 
              marginBottom: "20px",
            }}>
              <div style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-secondary)", marginBottom: "8px" }}>
                Assigned Roles:
              </div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {inviteDetails.roles.map((role, idx) => (
                  <span key={idx} className="status-badge status-info">
                    {role}
                  </span>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div style={{ 
              marginBottom: "20px", 
              padding: "12px 16px", 
              background: "rgba(239, 68, 68, 0.1)", 
              border: "1px solid rgba(239, 68, 68, 0.2)", 
              borderRadius: "var(--radius-md)", 
              color: "var(--accent-red)", 
              fontSize: "13px",
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" style={{ flexShrink: 0, marginTop: "1px" }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {error}
            </div>
          )}

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: "100%", justifyContent: "center" }}
            disabled={loading || !password || !confirmPassword || password !== confirmPassword || passwordStrength < 3}
          >
            {loading ? "Creating Account..." : "Accept Invitation & Create Account"}
          </button>
          
          <p style={{ marginTop: "20px", textAlign: "center", fontSize: "12px", color: "var(--text-tertiary)" }}>
            By creating an account, you agree to our Terms of Service and Privacy Policy
          </p>
        </form>
      </div>
    </div>
  );
} (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-primary)", padding: 24 }}>
      <div style={{ maxWidth: 400, width: "100%" }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ width: 64, height: 64, background: "linear-gradient(135deg, var(--accent-blue), var(--accent-purple))", borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" width="32" height="32">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <path d="M20 8v6M23 11h-6" />
            </svg>
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Join Your Team</h1>
          <p style={{ color: "var(--text-secondary)" }}>Complete your account setup to join the organization</p>
        </div>

        <div className="card" style={{ padding: 24 }}>
          {error && (
            <div style={{ padding: 12, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8, color: "var(--accent-red)", fontSize: 13, marginBottom: 20 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Your Name</label>
              <input
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                required
                minLength={8}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <input
                type="password"
                className="form-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
              {loading ? "Creating account..." : "Create Account & Join"}
            </button>
          </form>
        </div>

        <p style={{ textAlign: "center", marginTop: 20, fontSize: 13, color: "var(--text-tertiary)" }}>
          Already have an account? <a href="/login" style={{ color: "var(--accent-blue)" }}>Sign in</a>
        </p>
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>Loading...</div>}>
      <AcceptInviteForm />
    </Suspense>
  );
}


