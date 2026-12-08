"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import type { AvatarGender } from "@atelier3d/shared";
import { useViewerStore } from "@/store/viewer-store";

type ProviderId = "fal" | "tripo" | "meshy";

interface ProviderStatus {
  fal: boolean;
  tripo: boolean;
  meshy: boolean;
}

/**
 * Slices a horizontal 4-panel turnaround sheet (Front | Right | Back | Left)
 * into 4 crisp individual view data URLs for multi-view 3D reconstruction.
 */
async function sliceFourViewSheet(dataUrl: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const panelW = Math.floor(img.naturalWidth / 4);
      const panelH = img.naturalHeight;
      if (panelW < 64 || panelH < 64) {
        resolve([dataUrl]);
        return;
      }

      const views: string[] = [];
      for (let i = 0; i < 4; i++) {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 1024 / Math.max(panelW, panelH));
        canvas.width = Math.round(panelW * scale);
        canvas.height = Math.round(panelH * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.drawImage(
          img,
          i * panelW,
          0,
          panelW,
          panelH,
          0,
          0,
          canvas.width,
          canvas.height
        );
        views.push(canvas.toDataURL("image/jpeg", 0.92));
      }
      resolve(views);
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

async function normalizeSingleImage(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      // Probe and trim top/bottom solid letterbox bars (common on mobile screenshots)
      const probeCanvas = document.createElement("canvas");
      probeCanvas.width = w;
      probeCanvas.height = h;
      const pCtx = probeCanvas.getContext("2d", { willReadFrequently: true });
      if (!pCtx) {
        resolve(dataUrl);
        return;
      }
      pCtx.drawImage(img, 0, 0);

      const isRowUniformDark = (y: number) => {
        const row = pCtx.getImageData(0, y, w, 1).data;
        let maxBright = 0;
        for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 24))) {
          const i = x * 4;
          const lum = (row[i] + row[i + 1] + row[i + 2]) / 3;
          if (lum > maxBright) maxBright = lum;
        }
        return maxBright < 22;
      };

      let topCrop = 0;
      let bottomCrop = h;
      while (topCrop < h * 0.32 && isRowUniformDark(topCrop)) topCrop += 2;
      while (bottomCrop > h * 0.68 && isRowUniformDark(bottomCrop - 1)) bottomCrop -= 2;

      const srcH = Math.max(120, bottomCrop - topCrop);
      const scale = Math.min(1, 1024 / Math.max(w, srcH));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(srcH * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, topCrop, w, srcH, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.92));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export function PhotoTo3DGenerator() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const currentGender = useViewerStore((s) => s.gender);
  const applyCustomGlbAvatar = useViewerStore((s) => s.applyCustomGlbAvatar);
  const setHasCustomerRefPhoto = useViewerStore((s) => s.setHasCustomerRefPhoto);

  const [gender, setGender] = useState<AvatarGender>(currentGender);
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [isFourViewSheet, setIsFourViewSheet] = useState(false);
  const [normalizeToBaseActivewear, setNormalizeToBaseActivewear] = useState(true);
  const [preparedStudioPreview, setPreparedStudioPreview] = useState<string | null>(null);
  const [slicedViews, setSlicedViews] = useState<string[]>([]);

  const [configured, setConfigured] = useState<ProviderStatus>({
    fal: false,
    tripo: false,
    meshy: false,
  });
  const [provider, setProvider] = useState<ProviderId>("fal");
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/avatars/generate-3d")
      .then((r) => r.json())
      .then((d: { configured?: ProviderStatus }) => {
        if (d.configured) {
          setConfigured(d.configured);
          if (d.configured.fal) setProvider("fal");
          else if (d.configured.tripo) setProvider("tripo");
          else if (d.configured.meshy) setProvider("meshy");
          else setShowKeyInput(true);
        }
      })
      .catch(() => null);

    return () => {
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!sourceImage) {
      setSlicedViews([]);
      return;
    }
    if (isFourViewSheet) {
      void sliceFourViewSheet(sourceImage).then(setSlicedViews);
    } else {
      void normalizeSingleImage(sourceImage).then((img) => setSlicedViews([img]));
    }
  }, [sourceImage, isFourViewSheet]);

  const handleImageFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) {
      setErrorText("Please choose a JPG, PNG, or WebP photo.");
      return;
    }
    setErrorText(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const dataUrl = reader.result;
        setSourceImage(dataUrl);
        // Auto-detect square/wide turnaround sheets (e.g. 4-panel standing turnarounds)
        const probe = new Image();
        probe.onload = () => {
          const aspect = probe.naturalWidth / Math.max(1, probe.naturalHeight);
          const looksLikeSheet = aspect >= 0.92 && aspect <= 2.4 && probe.naturalWidth >= 700;
          setIsFourViewSheet(looksLikeSheet);
          setNormalizeToBaseActivewear(!looksLikeSheet);
          setPreparedStudioPreview(null);
        };
        probe.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDirectGlbImport = async (file: File | undefined) => {
    if (!file) return;
    setIsGenerating(true);
    setProgress(50);
    setStageText("Validating & loading your 3D .GLB model…");
    setErrorText(null);

    try {
      const form = new FormData();
      form.append("file", file);
      form.append("avatarId", `custom-3d-${Date.now()}`);
      const res = await fetch("/api/avatars/upload-glb", {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as { glbUrl?: string; error?: string };
      if (!res.ok || !json.glbUrl) {
        throw new Error(json.error || "Invalid GLB file.");
      }

      await applyCustomGlbAvatar({
        glbUrl: json.glbUrl,
        gender,
        sourceProvider: "upload",
        name: file.name.replace(/\.glb$/i, "").slice(0, 32) || "My 3D Model",
      });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Failed to load GLB.");
      setIsGenerating(false);
    }
  };

  const handleGenerate3D = async () => {
    if (slicedViews.length === 0) return;

    const hasServerKey = configured[provider];
    if (!hasServerKey && !sessionApiKey.trim()) {
      setShowKeyInput(true);
      setErrorText(
        `Enter your ${provider.toUpperCase()} API key below (or add it to apps/web/.env.local) to run GPU Photo-to-3D generation.`
      );
      return;
    }

    setIsGenerating(true);
    setErrorText(null);
    setProgress(6);

    try {
      let imagesFor3D = slicedViews;
      let poseMode: "a-pose" | "" = "";
      let nextCustomerRefUrl: string | null = null;
      let nextStudioBaseUrl: string | null = null;
      const avatarRefKey = `av-${Date.now().toString(36)}`;

      // Step 1 (for single everyday clothed photos): Convert to modest form-fitting studio activewear A-pose under isolated key
      if (!isFourViewSheet && normalizeToBaseActivewear) {
        setStageText(
          "Step 1/2 · Converting everyday clothes to modest studio activewear A-pose (Meshy AI)…"
        );
        const prepRes = await fetch("/api/ai/try-on-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "studio-base",
            personImageDataUrl: slicedViews[0],
            avatarRefKey,
            gender,
          }),
        });
        const prepData = (await prepRes.json()) as {
          imageDataUrl?: string;
          remoteImageUrl?: string | null;
          customerRefUrl?: string;
          studioBaseUrl?: string;
          error?: string;
        };
        if (!prepRes.ok || !prepData.imageDataUrl) {
          throw new Error(
            prepData.error ||
              "Could not normalize photo to studio activewear. Uncheck Studio Base Activewear to convert raw photo directly."
          );
        }
        setPreparedStudioPreview(prepData.imageDataUrl);
        setHasCustomerRefPhoto(true);
        nextCustomerRefUrl = prepData.customerRefUrl ?? null;
        nextStudioBaseUrl = prepData.studioBaseUrl ?? null;
        imagesFor3D = [prepData.remoteImageUrl || prepData.imageDataUrl];
        poseMode = "a-pose";
        setProgress(22);
      } else {
        // Register ONLY this newly uploaded person's photo so try-on never falls back to a prior customer's photo
        const regRes = await fetch("/api/ai/try-on-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "register-ref",
            personImageDataUrl: slicedViews[0],
            avatarRefKey,
          }),
        }).catch(() => null);
        if (regRes?.ok) {
          const reg = (await regRes.json()) as {
            customerRefUrl?: string;
          };
          nextCustomerRefUrl = reg.customerRefUrl ?? null;
        }
      }

      setStageText(
        `Step ${!isFourViewSheet && normalizeToBaseActivewear ? "2/2" : "1/1"} · Building photorealistic 3D model on ${provider.toUpperCase()} GPU…`
      );

      const startRes = await fetch("/api/avatars/generate-3d", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: imagesFor3D,
          provider,
          poseMode,
          apiKey: sessionApiKey.trim() || undefined,
        }),
      });
      const startData = (await startRes.json()) as {
        provider?: ProviderId;
        taskId?: string;
        falModel?: string;
        meshyMulti?: boolean;
        error?: string;
      };

      if (!startRes.ok || !startData.taskId || !startData.provider) {
        throw new Error(startData.error || "Failed to submit 3D generation job.");
      }

      const activeProvider = startData.provider;
      const taskId = startData.taskId;
      const falModel = startData.falModel ?? "fal-ai/hyper3d/rodin";
      const meshyMulti = startData.meshyMulti ? "1" : "0";

      const poll = async () => {
        const params = new URLSearchParams({
          provider: activeProvider,
          taskId,
          falModel,
          meshyMulti,
        });
        const pollRes = await fetch(`/api/avatars/generate-3d?${params.toString()}`, {
          headers: sessionApiKey.trim()
            ? { "x-provider-api-key": sessionApiKey.trim() }
            : {},
        });
        const pollData = (await pollRes.json()) as {
          status?: "queued" | "running" | "succeeded" | "failed";
          progress?: number;
          stage?: string;
          glbUrl?: string;
          error?: string;
        };

        if (pollData.status === "succeeded" && pollData.glbUrl) {
          setProgress(100);
          setStageText("Loading your exact 3D model onto the Fitting Room stage…");
          await applyCustomGlbAvatar({
            glbUrl: pollData.glbUrl,
            gender,
            sourceProvider: "upload",
            customerRefUrl: nextCustomerRefUrl,
            studioBaseUrl: nextStudioBaseUrl,
            name: "My Photo-to-3D Model",
          });
          return;
        }

        if (pollData.status === "failed" || pollData.error) {
          throw new Error(pollData.error || "3D generation failed.");
        }

        setProgress((prev) => Math.max(prev, pollData.progress ?? prev + 4));
        if (pollData.stage) setStageText(pollData.stage);

        pollTimerRef.current = window.setTimeout(() => {
          void poll().catch((err) => {
            setErrorText(err instanceof Error ? err.message : "Polling failed.");
            setIsGenerating(false);
          });
        }, 1500);
      };

      await poll();
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Photo-to-3D generation failed."
      );
      setIsGenerating(false);
    }
  };

  const hasReadyKey = configured[provider] || sessionApiKey.trim().length > 6;

  return (
    <div className="grid h-full grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-12">
      {/* Left: Photo / 4-View Sheet Dropzone */}
      <div className="flex flex-col gap-3 md:col-span-7">
        <div className="relative flex min-h-[360px] flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-zinc-900/10 bg-zinc-900 text-white">
          {sourceImage ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sourceImage}
                alt="Uploaded reference for 3D reconstruction"
                className="max-h-[440px] w-full object-contain p-2"
              />
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  setSourceImage(null);
                  setErrorText(null);
                }}
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-zinc-950/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md hover:bg-zinc-950 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Change Photo
              </button>
            </>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleImageFile(e.dataTransfer.files?.[0]);
              }}
              className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
                <Upload className="h-6 w-6 text-amber-300" />
              </div>
              <div>
                <p className="text-sm font-semibold">
                  Upload a Full-Body Photo or 4-View Turnaround Sheet
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-400">
                  Reconstructs the <strong>entire look in true 3D</strong> — exact
                  face, volumetric hair (afro, braids, curls), body silhouette,
                  and outfit texture as a 360° rotatable <code>.glb</code> model.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageFile(e.target.files?.[0])}
              />
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
                >
                  Upload Photo / Turnaround
                </button>
                <input
                  ref={glbInputRef}
                  type="file"
                  accept=".glb"
                  className="hidden"
                  onChange={(e) => void handleDirectGlbImport(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => glbInputRef.current?.click()}
                  className="rounded-full border border-white/25 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-white/10"
                >
                  Already have a .GLB? Import
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4-View Auto-Slicer Preview */}
        {sourceImage && (
          <div className="rounded-2xl border border-zinc-900/10 bg-white/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
                <Layers className="h-3.5 w-3.5 text-amber-600" />
                <span>Multi-View Turnaround Mode</span>
              </div>
              <div className="flex rounded-lg bg-zinc-900/[0.06] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setIsFourViewSheet(false)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    !isFourViewSheet
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600"
                  }`}
                >
                  Single Photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsFourViewSheet(true);
                    setNormalizeToBaseActivewear(false);
                  }}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    isFourViewSheet
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600"
                  }`}
                >
                  4-View Sheet (4 Angles)
                </button>
              </div>
            </div>

            {!isFourViewSheet && (
              <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-700/20 bg-emerald-50/70 p-2.5 text-[11px] text-emerald-950">
                <input
                  type="checkbox"
                  checked={normalizeToBaseActivewear}
                  onChange={(e) => setNormalizeToBaseActivewear(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 accent-emerald-700"
                />
                <span>
                  <strong>Modest Studio Activewear A-Pose (Recommended):</strong>{" "}
                  Automatically converts everyday clothes into fitted neutral
                  activewear with arms cleanly apart—preserving your exact face,
                  hair &amp; body—so shop garments fit without clipping.
                </span>
              </label>
            )}

            {preparedStudioPreview && (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-zinc-900/10 bg-zinc-50 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preparedStudioPreview}
                  alt="Normalized studio activewear reference"
                  className="h-20 w-16 rounded-lg object-cover"
                />
                <div className="text-[11px] text-zinc-700">
                  <p className="font-semibold text-emerald-700">
                    Studio Activewear A-Pose Ready
                  </p>
                  <p className="mt-0.5 opacity-80">
                    Now converting this clean studio pose into your 360° 3D model
                    on Meshy…
                  </p>
                </div>
              </div>
            )}

            {isFourViewSheet && slicedViews.length === 4 && (
              <div className="mt-3 grid grid-cols-4 gap-2">
                {["Front", "Right", "Back", "Left"].map((label, idx) => (
                  <div
                    key={label}
                    className="overflow-hidden rounded-lg border border-zinc-900/10 bg-zinc-100 text-center"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slicedViews[idx]}
                      alt={`${label} view`}
                      className="h-24 w-full object-cover"
                    />
                    <div className="py-1 text-[10px] font-semibold text-zinc-600">
                      {label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: GPU Engine Selection, Key Status & Generate CTA */}
      <div className="flex flex-col justify-between gap-4 md:col-span-5">
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-900/10 bg-white/85 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              GPU Image-to-3D Engine
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "fal", label: "fal.ai Rodin", hint: "Best 4-view" },
                  { id: "tripo", label: "Tripo3D v2.5", hint: "Fast PBR" },
                  { id: "meshy", label: "Meshy AI", hint: "High texture" },
                ] as { id: ProviderId; label: string; hint: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProvider(p.id)}
                  className={`rounded-xl border px-2 py-2 text-left transition ${
                    provider === p.id
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-900/10 bg-white text-zinc-700 hover:border-zinc-900/30"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span>{p.label}</span>
                    {configured[p.id] && (
                      <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    )}
                  </div>
                  <div className="mt-0.5 text-[10px] opacity-70">{p.hint}</div>
                </button>
              ))}
            </div>

            {/* Base Height Gender Reference */}
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-zinc-900/[0.05] p-1">
              {(["female", "male"] as AvatarGender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`rounded-lg py-1.5 text-xs font-medium capitalize transition ${
                    gender === g
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {g} Scale ({g === "female" ? "1.70m" : "1.81m"})
                </button>
              ))}
            </div>

            {/* API Key Input (optional override if not yet in .env.local) */}
            <div className="mt-3 border-t border-zinc-900/10 pt-3">
              <button
                type="button"
                onClick={() => setShowKeyInput((s) => !s)}
                className="flex w-full items-center justify-between text-[11px] font-semibold text-zinc-700"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5" />
                  {configured[provider]
                    ? `${provider.toUpperCase()} server key configured`
                    : `Connect ${provider.toUpperCase()} API Key`}
                </span>
                <span className="text-[10px] underline">
                  {showKeyInput ? "Hide" : "Configure"}
                </span>
              </button>

              {showKeyInput && (
                <div className="mt-2 space-y-1.5">
                  <input
                    type="password"
                    placeholder={
                      provider === "fal"
                        ? "Paste FAL_KEY (fal.ai/dashboard/keys)"
                        : provider === "tripo"
                          ? "Paste TRIPO_API_KEY (platform.tripo3d.ai)"
                          : "Paste MESHY_API_KEY (app.meshy.ai)"
                    }
                    value={sessionApiKey}
                    onChange={(e) => setSessionApiKey(e.target.value)}
                    className="w-full rounded-xl border border-zinc-900/15 bg-white px-3 py-2 text-xs focus:border-zinc-900 focus:outline-none"
                  />
                  <p className="text-[10px] leading-relaxed text-zinc-500">
                    For permanent setup, add{" "}
                    <code className="font-mono">
                      {provider === "fal"
                        ? "FAL_KEY"
                        : provider === "tripo"
                          ? "TRIPO_API_KEY"
                          : "MESHY_API_KEY"}
                    </code>{" "}
                    to <code className="font-mono">apps/web/.env.local</code>.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Primary Generate CTA */}
          <button
            type="button"
            disabled={!sourceImage || isGenerating}
            onClick={() => void handleGenerate3D()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-900 px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                Generating Exact 3D Model ({progress}%)
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-amber-300" />
                Generate Exact 3D Model (.GLB)
              </>
            )}
          </button>

          {isGenerating && (
            <div className="space-y-2 rounded-xl border border-zinc-900/10 bg-white p-3.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                <div
                  className="h-full rounded-full bg-zinc-900 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[11px] font-medium text-zinc-600">{stageText}</p>
            </div>
          )}

          {errorText && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs leading-relaxed text-red-700">
              {errorText}
            </div>
          )}

          {!hasReadyKey && (
            <div className="rounded-xl border border-amber-600/20 bg-amber-50/80 p-3 text-[11px] leading-relaxed text-amber-950">
              <strong>Why an API key is needed:</strong> Synthesizing a brand-new
              3D mesh with exact volumetric afro hair, facial structure, and
              patterned clothing runs on a 24GB GPU diffusion model (~20–45 sec).
              Grab a free starter key from{" "}
              <strong>fal.ai</strong>, <strong>Tripo3D</strong>, or{" "}
              <strong>Meshy</strong> and paste it above to generate right away.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-zinc-900/10 bg-white/65 p-3 text-[11px] leading-relaxed text-zinc-600">
          <strong>Pro tip for Virtual Try-On:</strong> Upload a dressed
          turnaround like your Kente gown for exact 3D fashion showcase &amp;
          merchant digitization, or upload a photo in fitted base attire when
          creating a reusable customer fitting-room body.
        </div>
      </div>
    </div>
  );
}
