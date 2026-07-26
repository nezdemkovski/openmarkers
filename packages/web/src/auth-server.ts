import { createAuthServer } from "@nezdemkovski/auth/server";

export type AuthenticatedUser = {
  userId: string;
  email: string;
};

const requiredEnv = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} environment variable is required`);
  return value;
};

const issuer = requiredEnv("AUTH_ISSUER");

const applicationAuth = createAuthServer({
  issuer,
  clientId: requiredEnv("AUTH_CLIENT_ID"),
});

const mcpAuth = createAuthServer({
  issuer,
  resource: requiredEnv("AUTH_MCP_RESOURCE"),
});

const verifyRequest = async (
  server: typeof applicationAuth,
  request: Request,
): Promise<AuthenticatedUser | null> => {
  try {
    const identity = await server.verifyRequest(request);
    return {
      userId: identity.subject,
      email: identity.email ?? "",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[auth] Access token verification failed:", message);
    return null;
  }
};

export const verifyApplicationRequest = (request: Request) =>
  verifyRequest(applicationAuth, request);

export const verifyMcpRequest = (request: Request) =>
  verifyRequest(mcpAuth, request);
