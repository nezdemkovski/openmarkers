import { createAuthClient } from "@nezdemkovski/auth/client";

type AuthResult = {
  data?: unknown;
  error?: {
    message?: string;
  } | null;
};

const sdk = createAuthClient({
  issuer: import.meta.env.VITE_AUTH_ISSUER,
  clientId: import.meta.env.VITE_AUTH_CLIENT_ID,
});

let initialization: Promise<Awaited<ReturnType<typeof sdk.initialize>>> | null =
  null;

const initialize = () => {
  if (!initialization) {
    initialization =
      window.location.pathname === "/auth/callback"
        ? sdk.handleCallback()
        : sdk.initialize();
  }
  return initialization;
};

async function getSession() {
  const session = await initialize();
  if (!session) {
    return { data: null, error: null };
  }

  return {
    data: {
      session: true,
      user: session.user,
    },
    error: null
  };
}

export const authClient = {
  getSession,
  signIn: {
    email: async (): Promise<AuthResult> => {
      await sdk.signIn({ returnTo: "/dashboard" });
      return { data: null, error: null };
    },
  },
  signUp: {
    email: async (): Promise<AuthResult> => {
      await sdk.signIn({ returnTo: "/dashboard" });
      return { data: null, error: null };
    },
  },
  signOut: async (): Promise<AuthResult> => {
    await sdk.signOut();
    initialization = null;
    return { data: { ok: true }, error: null };
  },
  changeEmail: async (): Promise<AuthResult> => {
    throw new Error("Email changes are managed by the hosted auth service.");
  },
  changePassword: async (): Promise<AuthResult> => {
    throw new Error("Password changes are managed by the hosted auth service.");
  }
};

export async function getAuthToken(): Promise<string | null> {
  await initialize();
  return sdk.getAccessToken();
}
