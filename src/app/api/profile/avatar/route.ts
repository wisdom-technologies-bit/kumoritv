import { NextRequest, NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { auth } from "@/auth";
import { isSameOriginMutation } from "@/lib/api-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_AVATAR_BYTES = 256 * 1024;
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

const MIME_SIGNATURES: Record<string, number[]> = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/webp": [0x52, 0x49, 0x46, 0x46],
  "image/gif": [0x47, 0x49, 0x46, 0x38]
};

async function currentUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return NextResponse.json({ error: "Avatar storage is unavailable until Neon is configured." }, { status: 503 });
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to update your avatar." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose a valid image file." }, { status: 400 });
  }

  const file = form.get("avatar");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image file." }, { status: 400 });
  if (file.size < 1 || file.size > MAX_AVATAR_BYTES) {
    return NextResponse.json({ error: "Avatar images must be smaller than 256 KB." }, { status: 413 });
  }

  const signature = MIME_SIGNATURES[file.type];
  if (!signature) return NextResponse.json({ error: "Use a JPEG, PNG, WebP or GIF image." }, { status: 415 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!signature.every((byte, index) => bytes[index] === byte)) {
    return NextResponse.json({ error: "The image content does not match its file type." }, { status: 415 });
  }
  if (file.type === "image/webp" &&
      (bytes.length < 12 || String.fromCharCode(...bytes.slice(8, 12)) !== "WEBP")) {
    return NextResponse.json({ error: "The WebP image is invalid." }, { status: 415 });
  }

  const image = `data:${file.type};base64,${Buffer.from(bytes).toString("base64")}`;
  try {
    await pool.query('UPDATE users SET image = $1 WHERE id = $2', [image, userId]);
    return NextResponse.json({ image }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not save your avatar. Check the Neon schema and try again." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!pool) return NextResponse.json({ error: "Avatar storage is unavailable until Neon is configured." }, { status: 503 });
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to update your avatar." }, { status: 401 });
  try {
    await pool.query('UPDATE users SET image = NULL WHERE id = $1', [userId]);
    return NextResponse.json({ success: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not remove your avatar." }, { status: 500 });
  }
}
