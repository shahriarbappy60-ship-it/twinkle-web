import { getDB, jsonError } from "@/lib/db";

const SAFE_IMAGE_MIMES = new Set(["image/webp", "image/jpeg", "image/png"]);

interface MediaRow {
  mime_type: string;
  bytes: ArrayBuffer | Uint8Array | number[];
  size_bytes: number;
}

function toUint8Array(value: ArrayBuffer | Uint8Array | number[]): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return new Uint8Array(value);
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    let clean = "";
    try {
      clean = decodeURIComponent(id).trim();
    } catch {
      return jsonError("Invalid media ID", 400);
    }
    if (!/^[a-zA-Z0-9._-]{8,80}$/.test(clean)) {
      return jsonError("Invalid media ID", 400);
    }

    const db = await getDB();
    const row = await db
      .prepare("SELECT mime_type, bytes, size_bytes FROM media WHERE id = ? LIMIT 1")
      .bind(clean)
      .first<MediaRow>();

    if (!row || !SAFE_IMAGE_MIMES.has(row.mime_type.toLowerCase())) {
      return jsonError("Image not found", 404);
    }

    const binary = toUint8Array(row.bytes);
    const body = binary.buffer.slice(
      binary.byteOffset,
      binary.byteOffset + binary.byteLength
    ) as ArrayBuffer;

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": row.mime_type,
        "Content-Length": String(binary.byteLength),
        "Content-Disposition": "inline",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("GET /api/media/[id] failed:", err);
    return jsonError("Could not load image", 500);
  }
}
