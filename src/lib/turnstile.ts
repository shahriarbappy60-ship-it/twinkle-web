import { getRuntimeEnv } from "./db";

export interface TurnstileVerifyResult {
  ok: boolean;
  status: number;
  error?: string;
}

interface SiteverifyPayload {
  success?: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

export async function verifyTurnstileToken(options: {
  token: string | undefined | null;
  expectedAction: string;
  remoteIp?: string;
}): Promise<TurnstileVerifyResult> {
  const env = await getRuntimeEnv();
  const secret = env.TURNSTILE_SECRET?.trim() || "";
  const allowedHostnames = new Set(
    (env.TURNSTILE_HOSTNAMES ?? "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );

  if (!secret || allowedHostnames.size === 0) {
    return {
      ok: false,
      status: 503,
      error: "Checkout verification is not configured on the server.",
    };
  }

  const token = typeof options.token === "string" ? options.token.trim() : "";
  if (token.length === 0 || token.length > 2048) {
    return {
      ok: false,
      status: 403,
      error: "Please complete the human verification check.",
    };
  }

  const body = new URLSearchParams({
    secret,
    response: token,
  });
  if (options.remoteIp && options.remoteIp !== "local") {
    body.set("remoteip", options.remoteIp);
  }

  let data: SiteverifyPayload | null = null;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body,
    });
    if (!res.ok) {
      console.warn(JSON.stringify({ event: "turnstile_http_error", status: res.status }));
      return {
        ok: false,
        status: 403,
        error: "Verification check failed. Please retry.",
      };
    }
    data = (await res.json().catch(() => null)) as SiteverifyPayload | null;
  } catch {
    console.warn(JSON.stringify({ event: "turnstile_network_error" }));
    return {
      ok: false,
      status: 403,
      error: "Verification service unreachable. Please retry.",
    };
  }

  const hostname = typeof data?.hostname === "string" ? data.hostname.trim().toLowerCase() : "";
  if (
    !data ||
    data.success !== true ||
    data.action !== options.expectedAction ||
    !allowedHostnames.has(hostname)
  ) {
    console.warn(
      JSON.stringify({
        event: "turnstile_rejected",
        success: data?.success ?? false,
        actionMatch: data?.action === options.expectedAction,
        hostnameAllowed: allowedHostnames.has(hostname),
        errorCodes: data?.["error-codes"] ?? [],
      })
    );
    return {
      ok: false,
      status: 403,
      error: "Verification expired or invalid. Please retry.",
    };
  }

  return { ok: true, status: 200 };
}
