import {
  createBillingClient,
  createBillingService,
  type BillingService,
} from "@nezdemkovski/auth/billing";
import { extractBearerToken } from "@nezdemkovski/auth/server";
import { z } from "zod";

import { error, isResponse, json, parseBody } from "./_shared.ts";

const AI_REQUESTS_PRODUCT_SLUG = "ai-requests-50";
const AI_REQUESTS_BENEFIT_KEY = "ai_requests";

const checkoutSchema = z.object({
  slug: z.string().min(1).default(AI_REQUESTS_PRODUCT_SLUG),
  returnTo: z.string().min(1).optional(),
});

type AiRequestUsage = {
  used: number;
  limit: number;
  remaining: number;
  totalRemaining: number;
  unlimited: boolean;
};

type AiRequestReservation = {
  id: string;
};

const requiredEnv = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} environment variable is required`);
  return value;
};

const emptyAiRequestUsage = (): AiRequestUsage => ({
  used: 0,
  limit: 0,
  remaining: 0,
  totalRemaining: 0,
  unlimited: false,
});

const userBilling = (req: Request) => {
  const token = extractBearerToken(req.headers.get("authorization"));
  return createBillingClient({
    issuer: requiredEnv("AUTH_ISSUER"),
    auth: {
      getAccessToken: async () => token,
      invalidateAccessToken: () => undefined,
    },
  });
};

let serviceBilling: BillingService | null = null;

const billingService = () => {
  if (!serviceBilling) {
    serviceBilling = createBillingService({
      issuer: requiredEnv("AUTH_ISSUER"),
      clientId: requiredEnv("AUTH_SERVICE_CLIENT_ID"),
      clientSecret: requiredEnv("AUTH_SERVICE_CLIENT_SECRET"),
    });
  }
  return serviceBilling;
};

export async function getAiRequestUsage(req: Request): Promise<AiRequestUsage> {
  try {
    const summary = await userBilling(req).getUsageSummary(
      AI_REQUESTS_BENEFIT_KEY,
    );
    return {
      ...summary,
      totalRemaining: summary.remaining,
    };
  } catch {
    return emptyAiRequestUsage();
  }
}

export async function reserveAiRequest(
  userId: string,
): Promise<AiRequestReservation | null> {
  const result = await billingService().reserveUsage({
    subject: userId,
    key: AI_REQUESTS_BENEFIT_KEY,
    amount: 1,
    idempotencyKey: `extract:${crypto.randomUUID()}`,
  });
  return result.allowed && result.reservationId
    ? { id: result.reservationId }
    : null;
}

export async function commitAiRequest(
  userId: string,
  reservation: AiRequestReservation,
): Promise<boolean> {
  const result = await billingService().commitUsage({
    subject: userId,
    reservationId: reservation.id,
  });
  return result.allowed;
}

export async function releaseAiRequest(
  userId: string,
  reservation: AiRequestReservation,
): Promise<boolean> {
  const result = await billingService().releaseUsage({
    subject: userId,
    reservationId: reservation.id,
  });
  return result.released;
}

export async function handleBillingCheckout(req: Request): Promise<Response> {
  const body = await parseBody(req, checkoutSchema);
  if (isResponse(body)) return body;

  try {
    return json({ url: await userBilling(req).createCheckout(body.slug) });
  } catch {
    return error("Could not create checkout", 502);
  }
}
