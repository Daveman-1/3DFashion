import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";

const UPLOAD_DIR = path.join(
  process.cwd(),
  "public",
  "images",
  "products",
  "merchant"
);
const MAX_BYTES = 12 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing garment image file." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Please upload a JPG, PNG, or WebP garment photo." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be between 1B and 12MB." },
        { status: 400 }
      );
    }

    const ext = file.type.includes("png")
      ? "png"
      : file.type.includes("webp")
        ? "webp"
        : "jpg";

    const safeBase = (file.name || "garment")
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 32) || "garment";

    const fileName = `${safeBase}-${Date.now()}.${ext}`;
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, fileName), buffer);

    return NextResponse.json({
      imageUrl: `/images/products/merchant/${fileName}`,
      bytes: buffer.length,
    });
  } catch (err) {
    console.error("POST /api/merchant/upload-cloth error:", err);
    return NextResponse.json(
      { error: "Failed to upload garment image." },
      { status: 500 }
    );
  }
}
