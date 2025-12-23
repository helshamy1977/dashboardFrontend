import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export const authOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Please enter email and password");
        }

        try {
          // Call your backend login API
          const res = await fetch(`${API_BASE}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
            }),
          });

          const data = await res.json();

          if (!res.ok) {
            throw new Error(data.error || "Invalid credentials");
          }

          if (data.user) {
            return {
              id: data.user.id,
              email: data.user.email,
              name: data.user.name,
              tenantId: data.user.tenant_id,
              roles: data.user.roles || [],
              onboardingCompleted: data.user.onboarding_completed,
              mustChangePassword: data.user.must_change_password || false,
              token: data.token,
            };
          }

          throw new Error("Invalid response from server");
        } catch (error) {
          console.error("Auth error:", error);
          throw new Error(error.message || "Authentication failed");
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // Initial sign in
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.tenantId = user.tenantId;
        token.roles = user.roles;
        token.onboardingCompleted = user.onboardingCompleted;
        token.mustChangePassword = user.mustChangePassword;
        token.accessToken = user.token;
      }

      // Handle session update (e.g., after onboarding or password change)
      if (trigger === "update" && session) {
        if (session.onboardingCompleted !== undefined) {
          token.onboardingCompleted = session.onboardingCompleted;
        }
        if (session.mustChangePassword !== undefined) {
          token.mustChangePassword = session.mustChangePassword;
        }
      }

      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.email = token.email;
      session.user.name = token.name;
      session.user.tenantId = token.tenantId;
      session.user.roles = token.roles;
      session.user.onboardingCompleted = token.onboardingCompleted;
      session.user.mustChangePassword = token.mustChangePassword;
      session.accessToken = token.accessToken;
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.NEXTAUTH_SECRET || "your-super-secret-key-change-in-production",
};

export const { handlers, auth, signIn, signOut } = NextAuth(authOptions);

