"use client";

import { useEffect, useRef, useState } from "react";
import { AvaturnSDK, type ExportAvatarResult } from "@avaturn/sdk";
import { Loader2, Sparkles, Upload } from "lucide-react";
import type { AvatarGender } from "@atelier3d/shared";
import { useViewerStore } from "@/store/viewer-store";

export function AvaturnStudioEmbed() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sdkRef = useRef<AvaturnSDK | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const applyCustomGlbAvatar = useViewerStore((s) => s.applyCustomGlbAvatar);

  const [sessionMode, setSessionMode] = useState<"demo" | "production" | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string>(
    "Connecting to Avaturn Photorealistic 3D Studio…"
  );
  const [isInitializing, setIsInitializing] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function mountAvaturn() {
      try {
        setErrorMessage(null);
        setIsInitializing(true);

        const res = await fetch("/api/avaturn/session", { method: "POST" });
        if (!res.ok) {
          throw new Error(`Session initialization failed (${res.status})`);
        }
        const session = (await res.json()) as {
          url: string;
          mode: "demo" | "production";
        };

        if (!active || !containerRef.current) return;
        setSessionMode(session.mode);

        const sdk = new AvaturnSDK();
        sdkRef.current = sdk;

        await sdk.init(containerRef.current, {
          url: session.url,
          iframeClassName: "h-full w-full border-0",
        });

        if (!active) {
          sdk.destroy();
          return;
        }

        // Ensure the injected iframe has camera permissions & fills container cleanly
        const iframe = containerRef.current.querySelector("iframe");
        if (iframe) {
          iframe.setAttribute("allow", "camera *; microphone *; clipboard-write");
          iframe.style.width = "100%";
          iframe.style.height = "100%";
          iframe.style.border = "0";
        }

        setIsInitializing(false);

        sdk.on("export", async (data: ExportAvatarResult) => {
          if (!active || !data?.url) return;
          setIsExporting(true);
          setStatusMessage(
            "Saving your photorealistic 3D avatar and loading it into the Fitting Room…"
          );

          try {
            const safeGender: AvatarGender =
              data.gender === "male" ? "male" : "female";
            const avatarId = data.avatarId || `avaturn-${Date.now()}`;
            let finalGlbUrl = data.url;

            // Persist exported GLB locally via our API route so it survives reloads
            try {
              const payload =
                data.urlType === "dataURL" || data.url.startsWith("data:")
                  ? { dataUrl: data.url, avatarId }
                  : { httpUrl: data.url, avatarId };

              const uploadRes = await fetch("/api/avatars/upload-glb", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });
              if (uploadRes.ok) {
                const uploaded = (await uploadRes.json()) as { glbUrl: string };
                if (uploaded.glbUrl) {
                  finalGlbUrl = uploaded.glbUrl;
                }
              }
            } catch (saveErr) {
              console.warn(
                "Could not cache GLB server-side; loading directly from Avaturn export:",
                saveErr
              );
            }

            await applyCustomGlbAvatar({
              glbUrl: finalGlbUrl,
              gender: safeGender,
              sourceProvider: "avaturn",
              avaturnAvatarId: avatarId,
              name: "My Avaturn 3D Model",
            });
          } catch (err) {
            setErrorMessage(
              err instanceof Error
                ? err.message
                : "Failed to import exported 3D avatar."
            );
            setIsExporting(false);
          }
        });

        sdk.on("error", (err) => {
          console.error("Avaturn SDK event error:", err);
        });
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Could not initialize Avaturn 3D Studio."
        );
        setIsInitializing(false);
      }
    }

    void mountAvaturn();

    return () => {
      active = false;
      try {
        sdkRef.current?.destroy();
      } catch {
        // Ignore teardown errors
      }
      sdkRef.current = null;
    };
  }, [applyCustomGlbAvatar]);

  const handleManualGlbImport = async (file: File | undefined) => {
    if (!file) return;
    setIsExporting(true);
    setErrorMessage(null);
    setStatusMessage("Validating and loading your custom .GLB 3D human…");

    try {
      const form = new FormData();
      form.append("file", file);
      form.append("avatarId", `custom-${Date.now()}`);

      const res = await fetch("/api/avatars/upload-glb", {
        method: "POST",
        body: form,
      });
      const body = (await res.json()) as { glbUrl?: string; error?: string };
      if (!res.ok || !body.glbUrl) {
        throw new Error(body.error || "Invalid GLB file.");
      }

      await applyCustomGlbAvatar({
        glbUrl: body.glbUrl,
        gender: useViewerStore.getState().gender,
        sourceProvider: "upload",
        name: file.name.replace(/\.glb$/i, "").slice(0, 32) || "My Custom 3D Avatar",
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to import GLB file."
      );
      setIsExporting(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Compact guidance & manual GLB import strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 bg-white/75 px-5 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-zinc-700">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            Take or upload <strong>1–3 selfies</strong> inside Avaturn, pick
            your body &amp; hair, then click <strong>Next / Export</strong> to
            bring your 3D twin into ATELIER 3D.
          </span>
          {sessionMode && (
            <span className="hidden rounded-full bg-zinc-900/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 sm:inline-block">
              {sessionMode === "production" ? "Production API" : "Instant Studio"}
            </span>
          )}
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".glb"
            className="hidden"
            onChange={(e) => void handleManualGlbImport(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900/15 bg-white px-3 py-1 text-[11px] font-medium text-zinc-800 transition hover:bg-zinc-900 hover:text-white"
          >
            <Upload className="h-3 w-3" />
            Import .GLB
          </button>
        </div>
      </div>

      {/* Full-height Avaturn SDK Iframe Stage */}
      <div className="relative min-h-[540px] flex-1 bg-zinc-950">
        <div ref={containerRef} className="h-full w-full" />

        {(isInitializing || isExporting) && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-zinc-950/80 p-6 text-center text-white backdrop-blur-sm">
            <Loader2 className="h-8 w-8 animate-spin text-amber-300" />
            <p className="max-w-sm text-sm font-medium">{statusMessage}</p>
          </div>
        )}

        {errorMessage && (
          <div className="absolute inset-x-4 bottom-4 z-30 rounded-xl border border-red-400/40 bg-red-950/90 px-4 py-3 text-xs text-red-100 backdrop-blur-md">
            <strong>Avaturn Studio Notice:</strong> {errorMessage}
          </div>
        )}
      </div>
    </div>
  );
}
