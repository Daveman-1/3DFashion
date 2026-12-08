import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { upsertTryOnCacheEntry } from "@/lib/tryon-cache-server";

type ProviderId = "fal" | "tripo" | "meshy";

const CUSTOM_MODELS_DIR = path.join(
  process.cwd(),
  "public",
  "models",
  "custom"
);

function getConfiguredProviders(overrideProvider?: ProviderId, overrideKey?: string) {
  const hasFal =
    Boolean(process.env.FAL_KEY?.trim()) ||
    (overrideProvider === "fal" && Boolean(overrideKey?.trim()));
  const hasTripo =
    Boolean(process.env.TRIPO_API_KEY?.trim()) ||
    (overrideProvider === "tripo" && Boolean(overrideKey?.trim()));
  const hasMeshy =
    Boolean(process.env.MESHY_API_KEY?.trim()) ||
    (overrideProvider === "meshy" && Boolean(overrideKey?.trim()));

  return { fal: hasFal, tripo: hasTripo, meshy: hasMeshy };
}

function resolveApiKey(
  provider: ProviderId,
  overrideKey?: string | null
): string | null {
  if (overrideKey?.trim()) return overrideKey.trim();
  if (provider === "fal") return process.env.FAL_KEY?.trim() || null;
  if (provider === "tripo") return process.env.TRIPO_API_KEY?.trim() || null;
  if (provider === "meshy") return process.env.MESHY_API_KEY?.trim() || null;
  return null;
}

function dataUrlToBuffer(dataUrl: string): { buffer: Buffer; mime: string; ext: string } {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid image data URL.");
  }
  const mime = match[1];
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  return { buffer: Buffer.from(match[2], "base64"), mime, ext };
}

async function downloadAndSaveGlb(
  remoteUrl: string,
  prefix: string
): Promise<{ glbUrl: string; bytes: number }> {
  const res = await fetch(remoteUrl);
  if (!res.ok) {
    throw new Error(`Failed to download generated GLB (${res.status})`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length < 20 || buffer.subarray(0, 4).toString("utf8") !== "glTF") {
    throw new Error("Provider did not return a valid binary .glb model.");
  }

  await fs.mkdir(CUSTOM_MODELS_DIR, { recursive: true });
  const fileName = `${prefix}-${Date.now()}.glb`;
  await fs.writeFile(path.join(CUSTOM_MODELS_DIR, fileName), buffer);
  return { glbUrl: `/models/custom/${fileName}`, bytes: buffer.length };
}

/**
 * GET /api/avatars/generate-3d
 * - Without query params: returns which GPU Image-to-3D providers are configured.
 * - With ?provider=...&taskId=...: polls generation job status and caches the final .glb locally.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const provider = searchParams.get("provider") as ProviderId | null;
  const taskId = searchParams.get("taskId");
  const falModel = searchParams.get("falModel") || "fal-ai/hyper3d/rodin";
  const overrideKey = request.headers.get("x-provider-api-key");

  if (!provider || !taskId) {
    const configured = getConfiguredProviders();
    return NextResponse.json({
      configured,
      hasAnyProvider: configured.fal || configured.tripo || configured.meshy,
    });
  }

  const apiKey = resolveApiKey(provider, overrideKey);
  if (!apiKey) {
    return NextResponse.json(
      { error: `Missing API key for provider "${provider}".` },
      { status: 400 }
    );
  }

  try {
    // 1. fal.ai (Hyper3D Rodin / Hunyuan3D v2)
    if (provider === "fal") {
      const statusRes = await fetch(
        `https://queue.fal.run/${falModel}/requests/${encodeURIComponent(taskId)}/status`,
        { headers: { Authorization: `Key ${apiKey}` } }
      );
      if (!statusRes.ok) {
        const txt = await statusRes.text();
        return NextResponse.json(
          { error: `fal.ai status error (${statusRes.status}): ${txt.slice(0, 200)}` },
          { status: 502 }
        );
      }
      const st = (await statusRes.json()) as {
        status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
        queue_position?: number;
      };

      if (st.status === "IN_QUEUE") {
        return NextResponse.json({
          status: "queued",
          progress: 15,
          stage: "Queued on GPU cluster…",
        });
      }
      if (st.status === "IN_PROGRESS") {
        return NextResponse.json({
          status: "running",
          progress: 60,
          stage: "Reconstructing 3D geometry & PBR textures…",
        });
      }
      if (st.status === "FAILED") {
        return NextResponse.json({
          status: "failed",
          error: "fal.ai 3D generation job failed.",
        });
      }

      // COMPLETED — fetch final payload
      const resultRes = await fetch(
        `https://queue.fal.run/${falModel}/requests/${encodeURIComponent(taskId)}`,
        { headers: { Authorization: `Key ${apiKey}` } }
      );
      const result = (await resultRes.json()) as {
        model_mesh?: { url?: string };
        mesh?: { url?: string };
      };
      const remoteGlb = result.model_mesh?.url || result.mesh?.url;
      if (!remoteGlb) {
        return NextResponse.json({
          status: "failed",
          error: "fal.ai returned no GLB mesh URL.",
        });
      }

      const saved = await downloadAndSaveGlb(remoteGlb, "fal-3d");
      return NextResponse.json({
        status: "succeeded",
        progress: 100,
        glbUrl: saved.glbUrl,
        bytes: saved.bytes,
      });
    }

    // 2. Tripo3D
    if (provider === "tripo") {
      const res = await fetch(
        `https://api.tripo3d.ai/v2/openapi/task/${encodeURIComponent(taskId)}`,
        { headers: { Authorization: `Bearer ${apiKey}` } }
      );
      const json = (await res.json()) as {
        code?: number;
        message?: string;
        data?: {
          status?: string;
          progress?: number;
          output?: { pbr_model?: string; model?: string; base_model?: string };
        };
      };
      const task = json.data;
      if (!res.ok || !task) {
        return NextResponse.json(
          { error: json.message || `Tripo3D status failed (${res.status})` },
          { status: 502 }
        );
      }

      if (task.status === "queued") {
        return NextResponse.json({
          status: "queued",
          progress: Math.max(10, task.progress ?? 10),
          stage: "Queued on Tripo3D GPU…",
        });
      }
      if (task.status === "running") {
        return NextResponse.json({
          status: "running",
          progress: Math.max(25, Math.min(92, task.progress ?? 50)),
          stage: "Generating 3D human mesh & PBR textures…",
        });
      }
      if (task.status === "success") {
        const remoteGlb =
          task.output?.pbr_model || task.output?.model || task.output?.base_model;
        if (!remoteGlb) {
          return NextResponse.json({
            status: "failed",
            error: "Tripo3D task finished without a GLB output URL.",
          });
        }
        const saved = await downloadAndSaveGlb(remoteGlb, "tripo-3d");
        return NextResponse.json({
          status: "succeeded",
          progress: 100,
          glbUrl: saved.glbUrl,
          bytes: saved.bytes,
        });
      }

      return NextResponse.json({
        status: "failed",
        error: `Tripo3D task ended with status "${task.status}".`,
      });
    }

    // 3. Meshy AI
    const meshyEndpoint = searchParams.get("meshyMulti") === "1"
      ? `https://api.meshy.ai/openapi/v1/multi-image-to-3d/${encodeURIComponent(taskId)}`
      : `https://api.meshy.ai/openapi/v1/image-to-3d/${encodeURIComponent(taskId)}`;

    const res = await fetch(meshyEndpoint, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const task = (await res.json()) as {
      status?: string;
      progress?: number;
      model_urls?: { glb?: string };
      task_error?: { message?: string };
    };
    if (!res.ok) {
      return NextResponse.json(
        { error: task.task_error?.message || `Meshy status error (${res.status})` },
        { status: 502 }
      );
    }

    if (task.status === "PENDING") {
      return NextResponse.json({
        status: "queued",
        progress: 12,
        stage: "Queued on Meshy GPU…",
      });
    }
    if (task.status === "IN_PROGRESS") {
      return NextResponse.json({
        status: "running",
        progress: Math.max(20, Math.min(94, task.progress ?? 55)),
        stage: "Synthesizing 3D mesh & baking PBR textures…",
      });
    }
    if (task.status === "SUCCEEDED" && task.model_urls?.glb) {
      const saved = await downloadAndSaveGlb(task.model_urls.glb, "meshy-3d");
      const cacheKey = searchParams.get("cacheKey");
      if (cacheKey) {
        await upsertTryOnCacheEntry(cacheKey, { glbUrl: saved.glbUrl }).catch(() => null);
      }
      return NextResponse.json({
        status: "succeeded",
        progress: 100,
        glbUrl: saved.glbUrl,
        bytes: saved.bytes,
      });
    }

    return NextResponse.json({
      status: "failed",
      error: task.task_error?.message || `Meshy job status: ${task.status}`,
    });
  } catch (err) {
    console.error("GET /api/avatars/generate-3d error:", err);
    return NextResponse.json(
      {
        status: "failed",
        error: err instanceof Error ? err.message : "Polling failed.",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/avatars/generate-3d
 * Submits 1 full-body photo or 4 multi-view images ([front, right, back, left])
 * to Tripo3D, fal.ai (Hyper3D Rodin / Hunyuan3D v2), or Meshy for full-figure PBR .glb generation.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      images?: string[];
      provider?: "auto" | ProviderId;
      apiKey?: string;
      poseMode?: "a-pose" | "t-pose" | "";
    };

    const images = (body.images ?? []).filter(
      (s) =>
        typeof s === "string" &&
        (s.startsWith("data:image/") || s.startsWith("https://"))
    );
    if (images.length === 0) {
      return NextResponse.json(
        { error: "Please upload at least one image." },
        { status: 400 }
      );
    }

    const requested = body.provider ?? "auto";
    const configured = getConfiguredProviders(
      requested === "auto" ? undefined : requested,
      body.apiKey
    );

    let provider: ProviderId | null = null;
    if (requested !== "auto") {
      provider = requested;
    } else if (configured.fal) {
      provider = "fal";
    } else if (configured.tripo) {
      provider = "tripo";
    } else if (configured.meshy) {
      provider = "meshy";
    }

    if (!provider) {
      return NextResponse.json(
        {
          error:
            "No GPU Image-to-3D API key is configured yet. Add FAL_KEY, TRIPO_API_KEY, or MESHY_API_KEY to apps/web/.env.local (or paste a key in Provider Settings).",
          needsApiKey: true,
        },
        { status: 400 }
      );
    }

    const apiKey = resolveApiKey(provider, body.apiKey);
    if (!apiKey) {
      return NextResponse.json(
        {
          error: `Missing API key for ${provider}. Add it to apps/web/.env.local or enter it in Provider Settings.`,
          needsApiKey: true,
        },
        { status: 400 }
      );
    }

    // 1. fal.ai — Hyper3D Rodin (supports both single-view and 4-view turnaround sheets!)
    if (provider === "fal") {
      const falModel = "fal-ai/hyper3d/rodin";
      const submitRes = await fetch(`https://queue.fal.run/${falModel}`, {
        method: "POST",
        headers: {
          Authorization: `Key ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          input_image_urls: images,
          condition_mode: images.length > 1 ? "concat" : "fuse",
          geometry_file_format: "glb",
          material: "PBR",
          quality: "medium",
          tier: "Regular",
        }),
      });

      const data = (await submitRes.json()) as {
        request_id?: string;
        detail?: unknown;
      };
      if (!submitRes.ok || !data.request_id) {
        return NextResponse.json(
          {
            error: `fal.ai submission failed (${submitRes.status}): ${JSON.stringify(data.detail ?? data).slice(0, 240)}`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        provider: "fal",
        taskId: data.request_id,
        falModel,
        viewsSubmitted: images.length,
      });
    }

    // 2. Tripo3D — upload image(s) then submit image_to_model / multiview_to_model
    if (provider === "tripo") {
      const uploadOne = async (dataUrl: string) => {
        const { buffer, mime, ext } = dataUrlToBuffer(dataUrl);
        const form = new FormData();
        form.append(
          "file",
          new Blob([new Uint8Array(buffer)], { type: mime }),
          `input.${ext}`
        );
        const upRes = await fetch("https://api.tripo3d.ai/v2/openapi/upload", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}` },
          body: form,
        });
        const upJson = (await upRes.json()) as {
          code?: number;
          message?: string;
          data?: { image_token?: string };
        };
        if (!upRes.ok || !upJson.data?.image_token) {
          throw new Error(
            upJson.message || `Tripo3D upload failed (${upRes.status})`
          );
        }
        return { token: upJson.data.image_token, ext };
      };

      const uploaded = await Promise.all(images.slice(0, 4).map(uploadOne));

      const taskBody =
        uploaded.length === 4
          ? {
              type: "multiview_to_model",
              model_version: "v2.5-20250123",
              // Tripo multiview order: [front, left, back, right]
              files: [
                { type: uploaded[0].ext, file_token: uploaded[0].token },
                { type: uploaded[3].ext, file_token: uploaded[3].token },
                { type: uploaded[2].ext, file_token: uploaded[2].token },
                { type: uploaded[1].ext, file_token: uploaded[1].token },
              ],
              texture: true,
              pbr: true,
            }
          : {
              type: "image_to_model",
              model_version: "v2.5-20250123",
              file: { type: uploaded[0].ext, file_token: uploaded[0].token },
              texture: true,
              pbr: true,
            };

      const taskRes = await fetch("https://api.tripo3d.ai/v2/openapi/task", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(taskBody),
      });
      const taskJson = (await taskRes.json()) as {
        code?: number;
        message?: string;
        data?: { task_id?: string };
      };
      if (!taskRes.ok || !taskJson.data?.task_id) {
        return NextResponse.json(
          {
            error:
              taskJson.message ||
              `Tripo3D task creation failed (${taskRes.status})`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        provider: "tripo",
        taskId: taskJson.data.task_id,
        viewsSubmitted: uploaded.length,
      });
    }

    // 3. Meshy AI — benchmarked fast high-detail preset (~56s & 4.5MB vs 148s & 12.9MB PBR)
    const isMulti = images.length > 1;
    const meshyUrl = isMulti
      ? "https://api.meshy.ai/openapi/v1/multi-image-to-3d"
      : "https://api.meshy.ai/openapi/v1/image-to-3d";
    const meshyPayload = isMulti
      ? {
          image_urls: images.slice(0, 4),
          ai_model: "latest",
          topology: "triangle",
          target_polycount: 25000,
          should_remesh: true,
          should_texture: true,
          enable_pbr: false,
          ...(body.poseMode ? { pose_mode: body.poseMode } : {}),
          target_formats: ["glb"],
        }
      : {
          image_url: images[0],
          ai_model: "latest",
          topology: "triangle",
          target_polycount: 25000,
          should_remesh: true,
          should_texture: true,
          enable_pbr: false,
          ...(body.poseMode ? { pose_mode: body.poseMode } : {}),
          target_formats: ["glb"],
        };

    const meshyRes = await fetch(meshyUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(meshyPayload),
    });
    const meshyJson = (await meshyRes.json()) as {
      result?: string;
      message?: string;
    };
    if (!meshyRes.ok || !meshyJson.result) {
      return NextResponse.json(
        {
          error:
            meshyJson.message || `Meshy submission failed (${meshyRes.status})`,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      provider: "meshy",
      taskId: meshyJson.result,
      meshyMulti: isMulti,
      viewsSubmitted: images.length,
    });
  } catch (err) {
    console.error("POST /api/avatars/generate-3d error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to start 3D generation.",
      },
      { status: 500 }
    );
  }
}
