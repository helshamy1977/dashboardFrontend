"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const router = useRouter();
  
  // User state
  const [user, setUser] = useState(null);
  const [tenant, setTenant] = useState(null);
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load user on mount
  useEffect(() => {
    loadUser();
  }, []);

  // Load current project from localStorage
  useEffect(() => {
    if (projects.length > 0 && !currentProject) {
      const savedProjectId = localStorage.getItem("currentProjectId");
      const project = projects.find(p => p.id === savedProjectId) || projects[0];
      setCurrentProject(project);
    }
  }, [projects, currentProject]);

  // Save current project to localStorage
  useEffect(() => {
    if (currentProject) {
      localStorage.setItem("currentProjectId", currentProject.id);
    }
  }, [currentProject]);

  // Load user from V2 auth endpoint
  async function loadUser() {
    setLoading(true);
    setError(null);
    
    try {
      // Include token if available
      const token = localStorage.getItem("authToken");
      const headers = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        credentials: "include",
        headers,
      });

      if (res.ok) {
        const data = await res.json();
        
        if (data.user) {
          console.log("[AuthContext] User data received:", data.user);
          console.log("[AuthContext] User permissions:", data.user.permissions);
          console.log("[AuthContext] User roles:", data.user?.roles || data.user?.roles);
          
          // Ensure permissions is always an array
          const permissions = Array.isArray(data.user.permissions) 
            ? data.user.permissions 
            : (data.user.permissions ? [data.user.permissions] : []);
          
          const userObj = {
            id: data.user.id,
            email: data.user.email,
            name: data.user.name,
            isTenantOwner: data.user.is_tenant_owner || data.user.isTenantOwner,
            roles: data.user.roles || [],
            permissions: permissions,  // Always an array
            mustChangePassword: data.user.must_change_password,
            onboardingComplete: data.user.onboarding_completed || data.user.onboarding_complete,
          };
          
          console.log("[AuthContext] Setting user object:", userObj);
          console.log("[AuthContext] User permissions array (final):", userObj.permissions);
          setUser(userObj);
          
          if (data.tenant) {
            setTenant({
              id: data.tenant.id,
              name: data.tenant.name,
              slug: data.tenant.slug,
              plan: data.tenant.plan,
            });
          }
          
          if (data.projects) {
            setProjects(data.projects);
          }
          
          return;
        }
      }
      
      // Not authenticated - this is normal for new users
      setUser(null);
      setTenant(null);
      setProjects([]);
    } catch (err) {
      // Network errors or backend not running - expected during initial load
      // Only log if it's not a typical "not authenticated" scenario
      if (!err.message?.includes("Load failed") && !err.message?.includes("fetch")) {
        console.warn("Auth check failed:", err.message);
      }
      setUser(null);
      setTenant(null);
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }

  // Login
  async function login(email, password) {
    setError(null);
    
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      // Check if response is JSON before parsing
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await res.text();
        throw new Error(`Server error: ${res.status} ${res.statusText}. ${text.substring(0, 200)}`);
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Login failed: ${res.status} ${res.statusText}`);
      }
      
      // Store token if provided
      if (data.token) {
        localStorage.setItem("authToken", data.token);
      }

      // Ensure permissions is always an array
      const permissions = Array.isArray(data.user.permissions) 
        ? data.user.permissions 
        : (data.user.permissions ? [data.user.permissions] : []);

      // Set user data
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.name,
        isTenantOwner: data.user.is_tenant_owner,
        roles: data.user.roles || [],
        permissions: permissions,  // Always an array
        mustChangePassword: data.user.must_change_password,
        onboardingComplete: data.user.onboarding_completed || data.user.onboarding_complete,
      });

      if (data.tenant) {
        setTenant({
          id: data.tenant.id,
          name: data.tenant.name,
          slug: data.tenant.slug,
          plan: data.tenant.plan,
        });
      }

      if (data.projects && data.projects.length > 0) {
        setProjects(data.projects);
        setCurrentProject(data.projects[0]);
      } else {
        // If no projects returned, set empty array
        setProjects([]);
      }

      // Store token if provided
      if (data.token) {
        localStorage.setItem("authToken", data.token);
      }

      return { success: true, data: { ...data, projects: data.projects || [] } };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  }

  // Register (creates new tenant)
  async function register(email, password, name, companyName) {
    setError(null);
    
    try {
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ 
          email, 
          password, 
          name,
          organization_name: companyName,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Registration failed");
      }
      
      // Store token if provided
      if (data.token) {
        localStorage.setItem("authToken", data.token);
      }

      // Set user data
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.name,
        isTenantOwner: data.user.is_tenant_owner,
        roles: data.user.roles || ["admin"],
        mustChangePassword: data.user.must_change_password || false,
        onboardingComplete: data.user.onboarding_completed || false,
      });

      if (data.tenant) {
        setTenant({
          id: data.tenant.id,
          name: data.tenant.name,
          slug: data.tenant.slug,
          plan: data.tenant.plan || "free",
        });
      }

      if (data.token) {
        localStorage.setItem("authToken", data.token);
      }

      return { success: true, data };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  }

  // Logout
  async function logout() {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Ignore logout errors
    }

    localStorage.removeItem("authToken");
    localStorage.removeItem("currentProjectId");
    setUser(null);
    setTenant(null);
    setProjects([]);
    setCurrentProject(null);
    router.push("/login");
  }

  // Accept invitation
  async function acceptInvitation(token, password, name) {
    setError(null);
    
    try {
      const res = await fetch(`${API_BASE}/api/v2/auth/accept-invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token, password, name }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to accept invitation");
      }
      
      // Store token if provided
      if (data.token) {
        localStorage.setItem("authToken", data.token);
      }
      
      // Set user and tenant from response
      if (data.user) {
        setUser({
          id: data.user.id,
          email: data.user.email,
          name: data.user.name,
          isTenantOwner: data.user.is_tenant_owner,
          roles: data.user.roles || [],
          mustChangePassword: data.user.must_change_password,
          onboardingComplete: data.user.onboarding_completed || data.user.onboarding_complete,
        });
      }
      
      if (data.tenant) {
        setTenant({
          id: data.tenant.id,
          name: data.tenant.name,
          slug: data.tenant.slug,
          plan: data.tenant.plan,
        });
      }

      return { success: true, data };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  }

  // Change password
  async function changePassword(currentPassword, newPassword) {
    try {
      const res = await authFetch(`${API_BASE}/api/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          current_password: currentPassword, 
          new_password: newPassword 
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to change password");
      }

      // Update user state
      if (user) {
        setUser({ ...user, mustChangePassword: false });
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // Get auth headers for API calls
  // Only use JWT token - custom headers cause CORS issues
  const getAuthHeaders = useCallback(() => {
    const headers = {};
    const token = localStorage.getItem("authToken");
    
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    
    return headers;
  }, []);

  // Authenticated fetch wrapper
  const authFetch = useCallback(async (url, options = {}) => {
    const authHeaders = getAuthHeaders();
    const mergedOptions = {
      ...options,
      credentials: "include",
      headers: {
        ...authHeaders,
        ...options.headers,
      },
    };
    return fetch(url, mergedOptions);
  }, [getAuthHeaders]);

  // Check if user has a specific role
  function hasRole(roleName) {
    if (!user || !user.roles) return false;
    return user.roles.some(
      (r) => (typeof r === "string" ? r : r.name)?.toLowerCase() === roleName.toLowerCase()
    );
  }

  // Check if user has any of the given roles
  function hasAnyRole(roleNames) {
    if (!user || !user.roles) return false;
    return roleNames.some((roleName) => hasRole(roleName));
  }

  // Check if user is an admin
  function isAdmin() {
    return user?.isTenantOwner || hasAnyRole(["admin", "Admin", "tenant_admin"]);
  }

  // Check if user is tenant owner
  function isTenantOwner() {
    return user?.isTenantOwner === true;
  }

  // Switch current project
  function switchProject(projectId) {
    const project = projects.find(p => p.id === projectId);
    if (project) {
      setCurrentProject(project);
    }
  }

  // Refresh user data
  async function refreshUser() {
    await loadUser();
  }

  // Refresh projects list
  async function refreshProjects() {
    try {
      const res = await authFetch(`${API_BASE}/api/projects`);
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || data || []);
      }
    } catch (err) {
      console.error("Failed to refresh projects:", err);
    }
  }

  const value = {
    // State
    user,
    tenant,
    projects,
    currentProject,
    loading,
    error,
    isAuthenticated: !!user,
    
    // Auth methods
    login,
    register,
    logout,
    acceptInvitation,
    changePassword,
    refreshUser,
    
    // Project methods
    switchProject,
    refreshProjects,
    
    // Role checks
    hasRole,
    hasAnyRole,
    isAdmin,
    isTenantOwner,
    
    // API helpers
    getAuthHeaders,
    authFetch,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export default AuthContext;
