import { trackSchema, trackTokenSchema } from "@/lib/validation";
import type { GiftRibbon, OrderStatus, PaymentStatus, ReturnStatus } from "@/lib/cms-validation";
import {
  extractBusinessProfile,
  getDB,
  getStoreSettings,
  jsonError,
  type PublicOrderDTO,
} from "@/lib/db";
import { formatDhakaDate } from "@/lib/format";
import { maskAddress, maskBDPhone } from "@/lib/privacy";
import {
  checkAndConsumeRateLimit,
  getRateLimitClientIp,
  hashIdentifier,
  rateLimitErrorResponse,
} from "@/lib/rate-limit";

const TRACK_TOKEN_LIMIT = 60;
const TRACK_LOOKUP_LIMIT = 15;
const TRACK_PHONE_HOURLY_LIMIT = 20;
const TRACK_WINDOW_MS = 10 * 60 * 1000;
const TRACK_PHONE_WINDOW_MS = 60 * 60 * 1000;

const PRIVATE_NOINDEX_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

interface PublicOrderTrackRow {
  id: number;
  order_no: string;
  invoice_no: string | null;
  access_token: string | null;
  status: OrderStatus;
  payment_status: PaymentStatus;
  return_status: ReturnStatus;
  customer_name: string;
  phone: string;
  address: string;
  area: "in" | "out";
  payment_method: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  gift_ribbon: GiftRibbon;
  gift_note: string;
  created_at: string;
}

export async function GET(req: Request) {
  try {
    const db = await getDB();
    const url = new URL(req.url);
    const rawToken = url.searchParams.get("token")?.trim() ?? "";
    const clientIp = getRateLimitClientIp(req);
    const ipHash = await hashIdentifier(clientIp);

    let order: PublicOrderTrackRow | null = null;

    if (rawToken !== "") {
      const rl = await checkAndConsumeRateLimit(db, {
        key: `track-token:${ipHash}`,
        limit: TRACK_TOKEN_LIMIT,
        windowMs: TRACK_WINDOW_MS,
      });
      if (!rl.allowed) {
        return rateLimitErrorResponse(
          "Too many tracking requests. Please wait and try again.",
          rl.retryAfterSeconds
        );
      }

      const parsedToken = trackTokenSchema.safeParse(rawToken);
      if (!parsedToken.success) {
        return jsonError("Invalid order tracking link", 400);
      }

      order = await db
        .prepare(
          `SELECT id, order_no, invoice_no, access_token, status, payment_status, return_status, customer_name, phone, address, area, payment_method, subtotal, delivery_fee, total, gift_ribbon, gift_note, created_at
           FROM orders WHERE access_token = ? LIMIT 1`
        )
        .bind(parsedToken.data)
        .first<PublicOrderTrackRow>();
    } else {
      const rl = await checkAndConsumeRateLimit(db, {
        key: `track-lookup:${ipHash}`,
        limit: TRACK_LOOKUP_LIMIT,
        windowMs: TRACK_WINDOW_MS,
      });
      if (!rl.allowed) {
        return rateLimitErrorResponse(
          "Too many tracking lookups. Please wait and try again.",
          rl.retryAfterSeconds
        );
      }

      const parsed = trackSchema.safeParse({
        orderNo: url.searchParams.get("no") ?? "",
        phone: url.searchParams.get("phone") ?? "",
      });
      if (!parsed.success) {
        return jsonError(parsed.error.issues[0]?.message || "Check both fields", 400);
      }

      const phoneHash = await hashIdentifier(parsed.data.phone);
      const phoneRl = await checkAndConsumeRateLimit(db, {
        key: `track-phone:${phoneHash}`,
        limit: TRACK_PHONE_HOURLY_LIMIT,
        windowMs: TRACK_PHONE_WINDOW_MS,
      });
      if (!phoneRl.allowed) {
        return rateLimitErrorResponse(
          "Too many lookup attempts for this mobile number. Please try again later.",
          phoneRl.retryAfterSeconds
        );
      }

      order = await db
        .prepare(
          `SELECT id, order_no, invoice_no, access_token, status, payment_status, return_status, customer_name, phone, address, area, payment_method, subtotal, delivery_fee, total, gift_ribbon, gift_note, created_at
           FROM orders WHERE order_no = ? AND phone = ? LIMIT 1`
        )
        .bind(parsed.data.orderNo, parsed.data.phone)
        .first<PublicOrderTrackRow>();
    }

    if (!order) {
      return jsonError("No order matches those details", 404);
    }

    const [{ results: items }, { results: events }, settings] = await Promise.all([
      db
        .prepare(
          "SELECT product_id, product_name, size, qty, unit_price, is_gift FROM order_items WHERE order_id = ? ORDER BY id ASC"
        )
        .bind(order.id)
        .all<{
          product_id: number | null;
          product_name: string;
          size: string;
          qty: number;
          unit_price: number;
          is_gift: number;
        }>(),
      db
        .prepare("SELECT status, note, created_at FROM order_events WHERE order_id = ? ORDER BY created_at ASC, id ASC")
        .bind(order.id)
        .all<{ status: string; note: string; created_at: string }>(),
      getStoreSettings(db),
    ]);

    const dto: PublicOrderDTO = {
      no: order.order_no,
      invoiceNo: order.invoice_no ?? undefined,
      ...(rawToken === "" && order.access_token
        ? { invoicePath: `/order/${encodeURIComponent(order.access_token)}/invoice` }
        : {}),
      status: order.status,
      paymentStatus: order.payment_status,
      returnStatus: order.return_status,
      name: order.customer_name,
      phone: maskBDPhone(order.phone),
      addr: maskAddress(order.address),
      area: order.area,
      pay: order.payment_method,
      sub: order.subtotal,
      delivery: order.delivery_fee,
      total: order.total,
      giftRibbon: order.gift_ribbon ?? "",
      giftNote: order.gift_note,
      date: formatDhakaDate(order.created_at),
      items: (items ?? []).map((it) => ({
        id: it.product_id ?? 0,
        name: it.product_name,
        size: it.size,
        qty: it.qty,
        price: it.unit_price,
        isGift: it.is_gift === 1,
      })),
      events: (events ?? []).map((ev) => ({
        status: ev.status,
        note: ev.note,
        at: ev.created_at,
      })),
    };

    return Response.json(
      { order: dto, business: extractBusinessProfile(settings) },
      { headers: PRIVATE_NOINDEX_HEADERS }
    );
  } catch (err) {
    console.error("GET /api/orders/track failed:", err);
    return jsonError("Could not look up order", 500);
  }
}
