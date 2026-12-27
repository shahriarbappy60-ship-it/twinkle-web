import { assertSameOrigin, requireAdmin } from "@/lib/auth";
import { getDB, jsonError } from "@/lib/db";

const ALLOWED_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_BYTES = 1_572_864; // 1.5 MB

function matchesImageSignature(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;
  if (mime === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mime === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/webp") {
    // RIFF....WEBP
    return (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    );
  }
  return false;
}

export async function POST(req: Request) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const form = await req.formData().catch(() => null);
    if (!form) return jsonError("Expected multipart form data", 400);

    const file = form.get("file");
    if (!(file instanceof File)) {
      return jsonError("Please choose an image file", 400);
    }

    const mime = file.type.toLowerCase();
    if (!ALLOWED_TYPES.has(mime)) {
      return jsonError("Only WebP, JPEG, and PNG images are allowed", 400);
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      return jsonError("Image must be under 1.5 MB after compression", 400);
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    if (buffer.byteLength <= 0 || buffer.byteLength > MAX_BYTES) {
      return jsonError("Image must be under 1.5 MB after compression", 400);
    }
    if (!matchesImageSignature(buffer, mime)) {
      return jsonError("Invalid image file", 400);
    }

    const ext = mime === "image/webp" ? "webp" : mime === "image/png" ? "png" : "jpg";
    const id = `${crypto.randomUUID()}.${ext}`;

    const db = await getDB();
    await db
      .prepare("INSERT INTO media (id, mime_type, bytes, size_bytes) VALUES (?, ?, ?, ?)")
      .bind(id, mime, buffer, buffer.byteLength)
      .run();

    return Response.json(
      {
        id,
        url: `/api/media/${id}`,
        mimeType: mime,
        sizeBytes: buffer.byteLength,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("POST /api/admin/upload failed:", err);
    return jsonError("Could not upload image", 500);
  }
}
