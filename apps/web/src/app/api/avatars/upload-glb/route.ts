import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";

const CUSTOM_MODELS_DIR = path.join(
  process.cwd(),
  "public",
  "models",
  "custom"
);

const MAX_GLB_BYTES = 45 * 1024 * 1024; // 45 MB cap

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  return cleaned || `avatar-${Date.now()}`;
}

function assertValidGlb(buffer: Buffer): void {
  if (buffer.length < 20) {
    throw new Error("Uploaded file is too small to be a valid GLB.");
  }
  if (buffer.length > MAX_GLB_BYTES) {
    throw new Error("GLB exceeds 45 MB limit.");
  }
  const magic = buffer.subarray(0, 4).toString("utf8");
  if (magic !== "glTF") {
    throw new Error("Invalid binary glTF header — file must be a .glb model.");
  }
}

/**
 * POST /api/avatars/upload-glb
 * Persists a customer's exported Avaturn or custom .glb model into local public storage
 * (cleanly replaceable with S3 / Cloudflare R2 presigned uploads in production).
 */
export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let glbBuffer: Buffer;
    let fileId = `avatar-${Date.now()}`;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      const rawId = form.get("avatarId");
      if (typeof rawId === "string" && rawId.trim()) {
        fileId = sanitizeId(rawId);
      }
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Missing .glb file in multipart upload." },
          { status: 400 }
        );
      }
      const arrBuf = await file.arrayBuffer();
      glbBuffer = Buffer.from(arrBuf);
    } else {
      const body = (await request.json()) as {
        dataUrl?: string;
        httpUrl?: string;
        avatarId?: string;
      };
      if (body.avatarId) {
        fileId = sanitizeId(body.avatarId);
      }

      if (body.dataUrl && body.dataUrl.includes(",")) {
        const base64 = body.dataUrl.slice(body.dataUrl.indexOf(",") + 1);
        glbBuffer = Buffer.from(base64, "base64");
      } else if (body.httpUrl && /^https:\/\//i.test(body.httpUrl)) {
        const remote = await fetch(body.httpUrl);
        if (!remote.ok) {
          return NextResponse.json(
            { error: `Failed to fetch exported GLB (${remote.status})` },
            { status: 502 }
          );
        }
        glbBuffer = Buffer.from(await remote.arrayBuffer());
      } else {
        return NextResponse.json(
          { error: "Provide dataUrl, httpUrl, or multipart file." },
          { status: 400 }
        );
      }
    }

    assertValidGlb(glbBuffer);

    await fs.mkdir(CUSTOM_MODELS_DIR, { recursive: true });
    const fileName = `${fileId}.glb`;
    const filePath = path.join(CUSTOM_MODELS_DIR, fileName);
    await fs.writeFile(filePath, glbBuffer);

    return NextResponse.json({
      glbUrl: `/models/custom/${fileName}`,
      bytes: glbBuffer.length,
    });
  } catch (err) {
    console.error("POST /api/avatars/upload-glb error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save custom GLB.",
      },
      { status: 400 }
    );
  }
}
