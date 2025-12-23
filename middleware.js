import { NextResponse } from "next/server";

// Routes that don't require authentication
const publicRoutes = ["/login", "/register", "/api/auth", "/platform/login", "/forgot-password", "/accept-invite", "/demo"];

// Routes that require authentication but skip onboarding check
const skipOnboardingRoutes = ["/onboarding", "/api"];

// Routes that skip password change check
const skipPasswordChangeRoutes = ["/change-password", "/api", "/logout"];

// Embed routes - these use token-based auth, not session auth
// They handle their own authentication via ?token= parameter
const embedRoutes = ["/embed"];

// Platform admin routes - use separate JWT auth, not next-auth session
const platformRoutes = ["/platform"];

// Admin-only routes
const adminRoutes = ["/admin"];

export default function middleware(req) {
  const { pathname } = req.nextUrl;

  // Allow public routes
  if (publicRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Allow embed routes (they handle their own token-based auth)
  if (embedRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Allow platform admin routes (they use separate JWT auth)
  if (platformRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Allow static files
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Note: We can't check localStorage in middleware (server-side)
  // So we'll let the client-side AuthContext handle authentication
  // For now, skip authentication check in middleware and rely on client-side
  // TODO: Implement proper JWT verification in middleware if needed
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    "/((?!_next/static|_next/image|favicon.ico|public).*)",
  ],
};

