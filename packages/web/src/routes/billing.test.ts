import { beforeEach, describe, expect, mock, test } from "bun:test";

const fetchMock = mock(async (_url: string | URL | Request, init?: RequestInit) =>
  Response.json({
    url: "https://checkout.test/session",
    received: init?.body ? JSON.parse(String(init.body)) : null,
  }),
);

const { handleBillingCheckout } = await import("./billing.ts");

const checkoutRequest = (body: unknown) =>
  new Request("https://openmarkers.test/api/billing/checkout", {
    method: "POST",
    headers: {
      Authorization: "Bearer user-access-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

describe("billing checkout route", () => {
  beforeEach(() => {
    process.env.AUTH_ISSUER = "https://auth.test/api/openmarkers";
    fetchMock.mockClear();
    globalThis.fetch = fetchMock;
  });

  test("creates checkout through the authenticated realm client", async () => {
    const response = await handleBillingCheckout(
      checkoutRequest({
        slug: "ai-requests-50",
        returnTo: "/dashboard/settings",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      url: "https://checkout.test/session",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      "https://auth.test/api/openmarkers/billing/checkout",
    );
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer user-access-token",
    );
    expect(JSON.parse(String(init?.body))).toEqual({ slug: "ai-requests-50" });
  });
});
