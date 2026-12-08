import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import {
  readTryOnCacheEntry,
  upsertTryOnCacheEntry,
} from "@/lib/tryon-cache-server";

const REFS_DIR = path.join(process.cwd(), "public", "models", "custom", "refs");

function makeRefKey(seed?: string): string {
  const clean = (seed || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "")
    .slice(0, 32);
  return clean || `av-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const GEMINI_IMAGE_MODELS = [
  "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
];

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid base64 image data URL.");
  }
  return { mimeType: match[1], data: match[2] };
}

async function readLocalImageAsInlinePart(
  publicPath: string
): Promise<{ mimeType: string; data: string }> {
  const clean = publicPath.replace(/^\/+/, "");
  if (
    !clean.startsWith("images/products/") &&
    !clean.startsWith("models/custom/")
  ) {
    throw new Error(`Disallowed local image path: ${publicPath}`);
  }
  const fullPath = path.join(process.cwd(), "public", clean);
  const buf = await fs.readFile(fullPath);
  const mimeType = clean.endsWith(".png")
    ? "image/png"
    : clean.endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";
  return { mimeType, data: buf.toString("base64") };
}

/**
 * Primary engine: Meshy Image-to-Image API (nano-banana-2 primary, nano-banana-pro fallback)
 * using funded MESHY_API_KEY. Preserves exact facial likeness, hair, and natural body build.
 */
async function callMeshyImageToImage(
  meshyKey: string,
  referenceDataUrls: string[],
  prompt: string
): Promise<{ mimeType: string; data: string; remoteUrl?: string; modelUsed: string }> {
  const modelsToTry = ["nano-banana-2", "nano-banana-pro"];
  let lastError = "Meshy image-to-image failed.";

  for (const aiModel of modelsToTry) {
    const createRes = await fetch("https://api.meshy.ai/openapi/v1/image-to-image", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${meshyKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ai_model: aiModel,
        prompt,
        reference_image_urls: referenceDataUrls.slice(0, 5),
        generate_multi_view: false,
      }),
    });

    const createJson = (await createRes.json()) as {
      result?: string;
      message?: string;
    };
    if (!createRes.ok || !createJson.result) {
      lastError =
        createJson.message || `Meshy ${aiModel} failed (${createRes.status})`;
      continue;
    }

    const taskId = createJson.result;
    for (let attempt = 0; attempt < 90; attempt++) {
      await new Promise((r) => setTimeout(r, 1000));
      const pollRes = await fetch(
        `https://api.meshy.ai/openapi/v1/image-to-image/${encodeURIComponent(taskId)}`,
        { headers: { Authorization: `Bearer ${meshyKey}` } }
      );
      const poll = (await pollRes.json()) as {
        status?: string;
        output?: { image_urls?: string[] };
        image_urls?: string[];
        task_error?: { message?: string };
      };

      if (poll.status === "SUCCEEDED") {
        const urls = poll.output?.image_urls ?? poll.image_urls ?? [];
        const firstUrl = urls[0];
        if (!firstUrl) {
          lastError = `Meshy ${aiModel} succeeded without an output URL.`;
          break;
        }
        const imgRes = await fetch(firstUrl);
        if (!imgRes.ok) {
          lastError = `Failed to fetch generated image (${imgRes.status})`;
          break;
        }
        const contentType = imgRes.headers.get("content-type") || "image/png";
        const buf = Buffer.from(await imgRes.arrayBuffer());
        return {
          mimeType: contentType.split(";")[0],
          data: buf.toString("base64"),
          remoteUrl: firstUrl,
          modelUsed: `meshy-${aiModel}`,
        };
      }

      if (poll.status === "FAILED" || poll.status === "CANCELED") {
        lastError =
          poll.task_error?.message || `Meshy ${aiModel} status: ${poll.status}`;
        break;
      }
    }
  }

  throw new Error(lastError);
}

/**
 * Fallback engine: Direct Google Gemini API (when billing is enabled on GEMINI_API_KEY).
 */
async function callGeminiImageModel(
  apiKey: string,
  parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  >
): Promise<{ mimeType: string; data: string; modelUsed: string }> {
  let lastError = "Gemini image generation returned no image.";

  for (const model of GEMINI_IMAGE_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseModalities: ["IMAGE", "TEXT"],
        },
      }),
    });

    const json = (await res.json()) as {
      error?: { message?: string };
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            inlineData?: { mimeType?: string; data?: string };
            inline_data?: { mime_type?: string; data?: string };
          }>;
        };
      }>;
    };

    if (!res.ok) {
      lastError = json.error?.message || `Gemini ${model} failed (${res.status})`;
      continue;
    }

    const outParts = json.candidates?.[0]?.content?.parts ?? [];
    for (const p of outParts) {
      const img =
        p.inlineData ??
        (p.inline_data
          ? { mimeType: p.inline_data.mime_type, data: p.inline_data.data }
          : undefined);
      if (img?.data) {
        return {
          mimeType: img.mimeType || "image/jpeg",
          data: img.data,
          modelUsed: model,
        };
      }
    }

    lastError = `Gemini ${model} responded without an image part.`;
  }

  throw new Error(lastError);
}

async function generateTryOnImage(
  referenceParts: Array<{ mimeType: string; data: string }>,
  prompt: string
): Promise<{ mimeType: string; data: string; remoteUrl?: string; modelUsed: string }> {
  const meshyKey = process.env.MESHY_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (meshyKey) {
    try {
      const dataUrls = referenceParts.map(
        (p) => `data:${p.mimeType};base64,${p.data}`
      );
      return await callMeshyImageToImage(meshyKey, dataUrls, prompt);
    } catch (meshyErr) {
      if (!geminiKey) throw meshyErr;
      console.warn(
        "Meshy image-to-image failed, attempting direct Gemini fallback:",
        meshyErr
      );
    }
  }

  if (geminiKey) {
    const parts = [
      ...referenceParts.map((inlineData) => ({ inlineData })),
      { text: prompt },
    ];
    return await callGeminiImageModel(geminiKey, parts);
  }

  throw new Error(
    "Configure MESHY_API_KEY or GEMINI_API_KEY in apps/web/.env.local."
  );
}

/**
 * GET /api/ai/try-on-image
 */
export async function GET() {
  const hasImageEngine = Boolean(
    process.env.MESHY_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim()
  );
  return NextResponse.json({
    hasGeminiKey: hasImageEngine,
  });
}

/**
 * POST /api/ai/try-on-image
 *
 * Modes:
 * 1. "register-ref": Isolates and stores a fresh customer photo under a unique per-avatar key.
 * 2. "studio-base": Converts any normal clothed photo into a modest, form-fitting neutral studio activewear A-pose under its own isolated key.
 * 3. "garment-tryon": Completely replaces original clothes with the selected Marketplace garment(s) using ONLY this avatar's locked references.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      mode?: "register-ref" | "studio-base" | "garment-tryon";
      personImageDataUrl?: string;
      customerRefUrl?: string | null;
      studioBaseUrl?: string | null;
      avatarRefKey?: string;
      cacheKey?: string;
      gender?: "female" | "male";
      garments?: Array<{
        name: string;
        imageUrl: string;
        colorwayName?: string;
        slot?: string;
      }>;
    };

    const refKey = makeRefKey(body.avatarRefKey);
    let customerRefUrl =
      typeof body.customerRefUrl === "string" &&
      body.customerRefUrl.startsWith("/models/custom/")
        ? body.customerRefUrl
        : null;
    let studioBaseUrl =
      typeof body.studioBaseUrl === "string" &&
      body.studioBaseUrl.startsWith("/models/custom/")
        ? body.studioBaseUrl
        : null;

    let personPart: { mimeType: string; data: string };
    let isFreshCustomerUpload = false;

    if (body.personImageDataUrl?.startsWith("data:image/")) {
      personPart = parseDataUrl(body.personImageDataUrl);
      isFreshCustomerUpload = true;
      await fs.mkdir(REFS_DIR, { recursive: true });
      const origFile = `${refKey}-orig.jpg`;
      await fs.writeFile(
        path.join(REFS_DIR, origFile),
        Buffer.from(personPart.data, "base64")
      );
      customerRefUrl = `/models/custom/refs/${origFile}`;
      studioBaseUrl = null;
    } else if (customerRefUrl) {
      personPart = await readLocalImageAsInlinePart(customerRefUrl);
    } else {
      return NextResponse.json(
        {
          error:
            "Select this person's photo once so try-on stays locked to their exact face and body.",
        },
        { status: 400 }
      );
    }

    if (body.mode === "register-ref") {
      return NextResponse.json({
        customerRefUrl,
        studioBaseUrl: null,
        avatarRefKey: refKey,
      });
    }

    const genderWord = body.gender === "male" ? "man" : "woman";

    const generateAndCacheStudioBase = async (
      sourcePart: { mimeType: string; data: string }
    ) => {
      const attireDesc =
        body.gender === "male"
          ? "modest, sleek, form-fitting matte charcoal athletic compression t-shirt and fitted matte charcoal knee-length athletic shorts, barefoot"
          : "modest, sleek, form-fitting matte charcoal athletic sleeveless tank top and fitted matte charcoal mid-thigh athletic bike shorts, barefoot";

      const prompt = [
        `Create a full-body studio reference photograph of this EXACT ${genderWord} from head to toe.`,
        `STRICT IDENTITY & PROPORTION LOCK: Keep 100% of the EXACT face, eyes, nose, lips, cheek fullness, expression, skin tone, hairline, hairstyle, and EXACT natural body weight, curves, waist, hips, arms, and build from Image 1 — DO NOT slim, flatten, age-shift, or replace the person with a generic model.`,
        `Preserve ONLY traits visibly present on the person in Image 1 — NEVER invent or add any unprompted tattoos, scars, jewelry, or skin markings.`,
        `Completely replace only their outfit with ${attireDesc} — smooth, modest, form-fitting base layer.`,
        `Pose: standing upright facing directly forward in a relaxed A-pose with both arms straight and angled ~25 degrees away from the hips (never hands on hips, wide gap between inner arms and torso), feet hip-width apart flat on the studio floor.`,
        `Solid uniform light-gray studio background, soft even studio lighting, full head-to-toe framing with comfortable margin above head and below feet, zero text, zero watermarks.`,
      ].join(" ");

      const generated = await generateTryOnImage([sourcePart], prompt);
      await fs.mkdir(REFS_DIR, { recursive: true });
      const studioFile = `${refKey}-studio.png`;
      await fs.writeFile(
        path.join(REFS_DIR, studioFile),
        Buffer.from(generated.data, "base64")
      );
      studioBaseUrl = `/models/custom/refs/${studioFile}`;
      return generated;
    };

    if (body.mode === "studio-base") {
      const generated = await generateAndCacheStudioBase(personPart);

      return NextResponse.json({
        imageDataUrl: `data:${generated.mimeType};base64,${generated.data}`,
        remoteImageUrl: generated.remoteUrl ?? null,
        modelUsed: generated.modelUsed,
        customerRefUrl,
        studioBaseUrl,
        avatarRefKey: refKey,
      });
    }

    if (body.mode === "garment-tryon") {
      const garments = body.garments ?? [];
      if (garments.length === 0) {
        return NextResponse.json(
          { error: "Select at least one garment to try on." },
          { status: 400 }
        );
      }

      // Fast path: return server-cached studio preview & 3D GLB immediately if already generated
      if (!isFreshCustomerUpload && body.cacheKey) {
        const hit = await readTryOnCacheEntry(body.cacheKey);
        if (hit?.glbUrl) {
          return NextResponse.json({
            cachedGlbUrl: hit.glbUrl,
            imageDataUrl: hit.previewImageUrl ?? null,
            customerRefUrl,
            studioBaseUrl,
            cached: true,
          });
        }
      }

      // Ensure we have THIS person's locked canonical studio A-pose image (never another person's!)
      let studioBasePart: { mimeType: string; data: string };
      if (!isFreshCustomerUpload && studioBaseUrl) {
        try {
          studioBasePart = await readLocalImageAsInlinePart(studioBaseUrl);
        } catch {
          const generatedBase = await generateAndCacheStudioBase(personPart);
          studioBasePart = { mimeType: generatedBase.mimeType, data: generatedBase.data };
        }
      } else {
        const generatedBase = await generateAndCacheStudioBase(personPart);
        studioBasePart = { mimeType: generatedBase.mimeType, data: generatedBase.data };
      }

      const refParts: Array<{ mimeType: string; data: string }> = [
        studioBasePart,
        personPart,
      ];
      const garmentDescriptions: string[] = [];

      for (let i = 0; i < garments.length && refParts.length < 5; i++) {
        const g = garments[i];
        const gPart = await readLocalImageAsInlinePart(g.imageUrl);
        refParts.push(gPart);
        garmentDescriptions.push(
          `Image ${refParts.length}: ${g.name}${g.colorwayName ? ` (${g.colorwayName})` : ""}`
        );
      }

      const prompt = [
        `Edit Image 1 cleanly to replace ONLY the charcoal activewear with ONLY the clothing item(s) shown in ${garmentDescriptions.join(" and ")}.`,
        `STRICT IDENTITY & POSE LOCK: Keep 100% IDENTICAL face (matching Image 2 and Image 1), hairline, hairstyle, skin tone, exact body proportions and curves, head angle, relaxed arms-out A-pose, feet spacing, camera distance, and plain uniform light-gray studio background from Image 1.`,
        `Copy ONLY features actually visible on the person in Image 1 and Image 2 — NEVER invent or add tattoos, markings, or jewelry not present in Image 1.`,
        `ZERO traces of the charcoal tank top/shorts or any older clothing may remain underneath. Match the exact fabric print, texture, cut, neckline, sleeves, and natural boutique drape of the reference garment(s) cleanly fitted onto the body in Image 1, with matching studio footwear (or barefoot if shorts/trousers crop above ankles cleanly). Zero text, zero watermarks.`,
      ].join(" ");

      const generated = await generateTryOnImage(refParts, prompt);

      // Save lightweight preview image to refs/ & record in server try-on cache
      let previewImageUrl: string | null = null;
      try {
        await fs.mkdir(REFS_DIR, { recursive: true });
        const previewFile = `${refKey}-tryon-${Date.now().toString(36)}.png`;
        await fs.writeFile(
          path.join(REFS_DIR, previewFile),
          Buffer.from(generated.data, "base64")
        );
        previewImageUrl = `/models/custom/refs/${previewFile}`;
        if (body.cacheKey) {
          await upsertTryOnCacheEntry(body.cacheKey, { previewImageUrl });
        }
      } catch {
        // Non-fatal if preview cache write fails
      }

      return NextResponse.json({
        imageDataUrl: previewImageUrl ?? `data:${generated.mimeType};base64,${generated.data}`,
        remoteImageUrl: generated.remoteUrl ?? null,
        modelUsed: generated.modelUsed,
        customerRefUrl,
        studioBaseUrl,
        avatarRefKey: refKey,
      });
    }

    return NextResponse.json(
      { error: 'Invalid mode. Use "studio-base" or "garment-tryon".' },
      { status: 400 }
    );
  } catch (err) {
    console.error("POST /api/ai/try-on-image error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate studio try-on image.",
      },
      { status: 500 }
    );
  }
}
