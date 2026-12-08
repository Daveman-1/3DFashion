import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import type { PersonalizedAvatarProfile } from "@atelier3d/shared";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_FILE = path.join(DATA_DIR, "personalized-avatar.json");

function isValidMeasurements(m: unknown): boolean {
  if (!m || typeof m !== "object") return false;
  const obj = m as Record<string, unknown>;
  const keys = [
    "heightCm",
    "weightKg",
    "chestCm",
    "waistCm",
    "hipsCm",
    "shoulderWidthCm",
    "inseamCm",
  ];
  return keys.every(
    (k) => typeof obj[k] === "number" && Number.isFinite(obj[k]) && (obj[k] as number) > 0
  );
}

/**
 * GET /api/avatars
 * Returns the saved personalized avatar profile (local dev store; swap to PostgreSQL in Phase 2+).
 */
export async function GET() {
  try {
    const raw = await fs.readFile(STORE_FILE, "utf8");
    const avatar = JSON.parse(raw) as PersonalizedAvatarProfile;
    return NextResponse.json({ avatar });
  } catch {
    return NextResponse.json({ avatar: null });
  }
}

/**
 * POST /api/avatars
 * Saves numeric body measurements and appearance profile. Raw photos are never stored.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<PersonalizedAvatarProfile>;

    if (
      (body.gender !== "female" && body.gender !== "male") ||
      !isValidMeasurements(body.measurements)
    ) {
      return NextResponse.json(
        { error: "Invalid avatar profile or measurement payload." },
        { status: 400 }
      );
    }

    const sanitized: PersonalizedAvatarProfile = {
      id: typeof body.id === "string" ? body.id : "customer-avatar-1",
      name:
        typeof body.name === "string" && body.name.trim().length > 0
          ? body.name.trim().slice(0, 48)
          : "My 3D Avatar",
      gender: body.gender,
      presentation: body.presentation === "studio" ? "studio" : "base",
      sourceProvider: body.sourceProvider ?? "mediapipe",
      customGlbUrl:
        typeof body.customGlbUrl === "string" &&
        (body.customGlbUrl.startsWith("/models/custom/") ||
          body.customGlbUrl.startsWith("https://"))
          ? body.customGlbUrl
          : null,
      avaturnAvatarId:
        typeof body.avaturnAvatarId === "string" ? body.avaturnAvatarId : null,
      customerRefUrl:
        typeof body.customerRefUrl === "string" &&
        body.customerRefUrl.startsWith("/models/custom/")
          ? body.customerRefUrl
          : null,
      studioBaseUrl:
        typeof body.studioBaseUrl === "string" &&
        body.studioBaseUrl.startsWith("/models/custom/")
          ? body.studioBaseUrl
          : null,
      measurements: body.measurements!,
      appearance: {
        skinToneHex:
          typeof body.appearance?.skinToneHex === "string"
            ? body.appearance.skinToneHex
            : null,
        hairColorHex:
          typeof body.appearance?.hairColorHex === "string"
            ? body.appearance.hairColorHex
            : null,
        faceProportions: {
          cheekWidth: Number(body.appearance?.faceProportions?.cheekWidth ?? 0),
          jawWidth: Number(body.appearance?.faceProportions?.jawWidth ?? 0),
        },
      },
      reconstruction: body.reconstruction ?? {
        mode: "manual",
        confidence: 1,
        poseLandmarksDetected: 0,
        faceLandmarksDetected: 0,
        notes: [],
        createdAt: new Date().toISOString(),
      },
    };

    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(STORE_FILE, JSON.stringify(sanitized, null, 2), "utf8");

    return NextResponse.json({ avatar: sanitized }, { status: 200 });
  } catch (err) {
    console.error("POST /api/avatars error:", err);
    return NextResponse.json(
      { error: "Failed to persist avatar profile." },
      { status: 500 }
    );
  }
}
