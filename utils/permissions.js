/**
 * Permission Utilities
 * 
 * Helper functions to check user permissions in the frontend.
 */

/**
 * Check if user has a specific permission
 * @param {Object} user - User object with permissions array
 * @param {string} permission - Permission string (e.g., "query.create", "datasource.view")
 * @returns {boolean}
 */
export function hasPermission(user, permission) {
  if (!user) {
    return false;
  }
  
  // Tenant owners have all permissions
  if (user.isTenantOwner || user.is_tenant_owner) {
    return true;
  }
  
  // Check if user has "admin" role (case-insensitive)
  if (user.roles && Array.isArray(user.roles)) {
    const hasAdminRole = user.roles.some(r => {
      const roleName = typeof r === 'string' ? r : (r.name || r);
      return roleName && roleName.toLowerCase() === 'admin';
    });
    if (hasAdminRole) {
      return true; // Admin role has all permissions
    }
  }
  
  // Check permissions array
  if (!user.permissions || !Array.isArray(user.permissions)) {
    return false;
  }
  
  return user.permissions.includes(permission);
}

/**
 * Check if user has any of the specified permissions
 * @param {Object} user - User object with permissions array
 * @param {string[]} permissions - Array of permission strings
 * @returns {boolean}
 */
export function hasAnyPermission(user, permissions) {
  if (!user || !user.permissions) {
    return false;
  }
  
  // Tenant owners have all permissions
  if (user.isTenantOwner || user.is_tenant_owner) {
    return true;
  }
  
  return permissions.some(perm => user.permissions.includes(perm));
}

/**
 * Check if user has all of the specified permissions
 * @param {Object} user - User object with permissions array
 * @param {string[]} permissions - Array of permission strings
 * @returns {boolean}
 */
export function hasAllPermissions(user, permissions) {
  if (!user || !user.permissions) {
    return false;
  }
  
  // Tenant owners have all permissions
  if (user.isTenantOwner || user.is_tenant_owner) {
    return true;
  }
  
  return permissions.every(perm => user.permissions.includes(perm));
}

/**
 * Permission constants for common actions
 */
export const Permissions = {
  // Query permissions
  QUERY_VIEW: "query.view",
  QUERY_CREATE: "query.create",
  QUERY_EDIT: "query.edit",
  QUERY_DELETE: "query.delete",
  
  // Data source permissions
  DATASOURCE_VIEW: "datasource.view",
  DATASOURCE_CREATE: "datasource.create",
  DATASOURCE_EDIT: "datasource.edit",
  DATASOURCE_DELETE: "datasource.delete",
  
  // Dashboard permissions
  DASHBOARD_VIEW: "dashboard.view",
  DASHBOARD_CREATE: "dashboard.create",
  DASHBOARD_EDIT: "dashboard.edit",
  DASHBOARD_DELETE: "dashboard.delete",
  DASHBOARD_SHARE: "dashboard.share",
  
  // Admin permissions
  ADMIN_USERS: "admin.users",
  ADMIN_ROLES: "admin.roles",
  ADMIN_SETTINGS: "admin.settings",
};

/**
 * Check if user can view queries module
 */
export function canViewQueries(user) {
  return hasPermission(user, Permissions.QUERY_VIEW);
}

/**
 * Check if user can create queries
 */
export function canCreateQuery(user) {
  return hasPermission(user, Permissions.QUERY_CREATE);
}

/**
 * Check if user can edit queries
 */
export function canEditQuery(user) {
  return hasPermission(user, Permissions.QUERY_EDIT);
}

/**
 * Check if user can delete queries
 */
export function canDeleteQuery(user) {
  return hasPermission(user, Permissions.QUERY_DELETE);
}

/**
 * Check if user can view data sources module
 */
export function canViewDataSources(user) {
  return hasPermission(user, Permissions.DATASOURCE_VIEW);
}

/**
 * Check if user can create data sources
 */
export function canCreateDataSource(user) {
  return hasPermission(user, Permissions.DATASOURCE_CREATE);
}

/**
 * Check if user can edit data sources
 */
export function canEditDataSource(user) {
  return hasPermission(user, Permissions.DATASOURCE_EDIT);
}

/**
 * Check if user can delete data sources
 */
export function canDeleteDataSource(user) {
  return hasPermission(user, Permissions.DATASOURCE_DELETE);
}

/**
 * Check if user can view dashboards module
 */
export function canViewDashboards(user) {
  return hasPermission(user, Permissions.DASHBOARD_VIEW);
}

/**
 * Check if user can create dashboards
 */
export function canCreateDashboard(user) {
  return hasPermission(user, Permissions.DASHBOARD_CREATE);
}

/**
 * Check if user can edit dashboards
 */
export function canEditDashboard(user) {
  return hasPermission(user, Permissions.DASHBOARD_EDIT);
}

/**
 * Check if user can delete dashboards
 */
export function canDeleteDashboard(user) {
  return hasPermission(user, Permissions.DASHBOARD_DELETE);
}

/**
 * Check if user can access admin features
 */
export function canAccessAdmin(user) {
  return hasAnyPermission(user, [
    Permissions.ADMIN_USERS,
    Permissions.ADMIN_ROLES,
    Permissions.ADMIN_SETTINGS
  ]);
}

