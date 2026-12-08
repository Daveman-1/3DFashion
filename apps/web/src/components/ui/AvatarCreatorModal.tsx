"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  Upload,
  X,
} from "lucide-react";
import type { AvatarGender } from "@atelier3d/shared";
import {
  analyzeUserPhotoForAvatar,
  drawLandmarkOverlay,
  type PhotoAnalysisOutput,
} from "@/lib/photo-reconstructor";
import { useViewerStore } from "@/store/viewer-store";
import { AvaturnStudioEmbed } from "./AvaturnStudioEmbed";
import { PhotoTo3DGenerator } from "./PhotoTo3DGenerator";

type CreatorTab = "photo3d" | "avaturn" | "mediapipe";
type InputMode = "upload" | "camera";

export function AvatarCreatorModal() {
  const showCreatorModal = useViewerStore((s) => s.showCreatorModal);
  const setShowCreatorModal = useViewerStore((s) => s.setShowCreatorModal);
  const currentGender = useViewerStore((s) => s.gender);
  const applyPhotoReconstruction = useViewerStore(
    (s) => s.applyPhotoReconstruction
  );

  const [activeTab, setActiveTab] = useState<CreatorTab>("photo3d");
  const [inputMode, setInputMode] = useState<InputMode>("camera");
  const [gender, setGender] = useState<AvatarGender>(currentGender);
  const [heightCm, setHeightCm] = useState<number>(
    currentGender === "female" ? 168 : 180
  );
  const [weightKg, setWeightKg] = useState<number>(
    currentGender === "female" ? 60 : 78
  );

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PhotoAnalysisOutput | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewImgRef = useRef<HTMLImageElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setCountdown(null);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        "Camera access is not available in this browser context. You can upload a photo instead."
      );
      return;
    }

    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Camera permission was denied.";
      setCameraError(
        `Could not open camera (${msg}). Switch to Upload Photo to continue.`
      );
      setCameraActive(false);
    }
  }, [stopCamera]);

  // Manage camera stream lifecycle when modal opens/closes or mode switches
  useEffect(() => {
    if (!showCreatorModal || activeTab !== "mediapipe") {
      stopCamera();
      return;
    }
    if (inputMode === "camera" && !photoDataUrl) {
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [showCreatorModal, activeTab, inputMode, photoDataUrl, startCamera, stopCamera]);

  // Sync gender defaults when user toggles gender before analysis
  const handleGenderChange = (nextGender: AvatarGender) => {
    setGender(nextGender);
    if (!analysis) {
      setHeightCm(nextGender === "female" ? 168 : 180);
      setWeightKg(nextGender === "female" ? 60 : 78);
    }
  };

  const captureFromCamera = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Mirror horizontally to match natural selfie viewfinder
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    stopCamera();
    setPhotoDataUrl(dataUrl);
    setAnalysis(null);
    setAnalysisError(null);
  }, [stopCamera]);

  const startTimedCapture = () => {
    if (countdown !== null) return;
    setCountdown(3);
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      captureFromCamera();
      return;
    }
    const timer = window.setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, captureFromCamera]);

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAnalysisError("Please choose a JPG, PNG, or WebP image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        stopCamera();
        setPhotoDataUrl(reader.result);
        setAnalysis(null);
        setAnalysisError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const runAnalysisOnImage = useCallback(
    async (img: HTMLImageElement, g: AvatarGender, hCm: number, wKg: number) => {
      setIsAnalyzing(true);
      setAnalysisError(null);

      try {
        const result = await analyzeUserPhotoForAvatar(img, {
          heightCm: hCm,
          weightKg: wKg,
          gender: g,
        });
        setAnalysis(result);

        if (overlayCanvasRef.current) {
          overlayCanvasRef.current.width = img.naturalWidth || img.width;
          overlayCanvasRef.current.height = img.naturalHeight || img.height;
          drawLandmarkOverlay(
            overlayCanvasRef.current,
            result.poseLandmarks,
            result.faceLandmarks
          );
        }
      } catch (err) {
        setAnalysisError(
          err instanceof Error
            ? err.message
            : "Photo analysis failed. Try a clearer front-facing photo."
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    []
  );

  const handleAnalyzePhoto = async () => {
    const img = previewImgRef.current;
    if (!img || !photoDataUrl) return;
    await runAnalysisOnImage(img, gender, heightCm, weightKg);
  };

  const handleApplyTo3D = () => {
    if (!analysis) return;
    applyPhotoReconstruction({
      gender,
      measurements: analysis.measurements,
      skinToneHex: analysis.skinToneHex,
      hairColorHex: analysis.hairColorHex,
      eyeColorHex: analysis.eyeColorHex,
      facePhotoDataUrl: photoDataUrl,
      faceLandmarks: analysis.faceLandmarks,
      faceProportions: analysis.faceProportions,
      reconstruction: analysis.metadata,
    });
  };

  const handleRetake = () => {
    setPhotoDataUrl(null);
    setAnalysis(null);
    setAnalysisError(null);
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext("2d");
      ctx?.clearRect(
        0,
        0,
        overlayCanvasRef.current.width,
        overlayCanvasRef.current.height
      );
    }
  };

  if (!showCreatorModal) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create personalized 3D avatar"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-2 backdrop-blur-md sm:p-5"
    >
      <div className="relative flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-zinc-900/15 bg-[#f6f3ee] text-zinc-900 shadow-2xl">
        {/* Modal Header with Studio Engine Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-900/10 px-5 py-3.5 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-600" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Personalized 3D Digital Twin
              </span>
            </div>
            <h2 className="font-editorial mt-0.5 text-xl font-semibold sm:text-2xl">
              Create Your Photorealistic 3D Model
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex flex-wrap rounded-full bg-zinc-900/[0.06] p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("photo3d")}
                className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                  activeTab === "photo3d"
                    ? "bg-zinc-900 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Photo-to-3D AI (Exact Look)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("avaturn")}
                className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                  activeTab === "avaturn"
                    ? "bg-zinc-900 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Avaturn Selfie Rig
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("mediapipe")}
                className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                  activeTab === "mediapipe"
                    ? "bg-zinc-900 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Quick Body Scan
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                stopCamera();
                setShowCreatorModal(false);
              }}
              aria-label="Close avatar creator"
              className="rounded-full p-2 text-zinc-500 transition hover:bg-zinc-900/10 hover:text-zinc-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        {activeTab === "photo3d" ? (
          <div className="flex-1 overflow-hidden">
            <PhotoTo3DGenerator />
          </div>
        ) : activeTab === "avaturn" ? (
          <div className="flex-1 overflow-hidden">
            <AvaturnStudioEmbed />
          </div>
        ) : (
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-12">
          {/* Left Column: Live Camera or Photo Upload Viewport */}
          <div className="flex flex-col gap-3 md:col-span-7">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-900/[0.06] p-1">
              <button
                type="button"
                onClick={() => {
                  setInputMode("camera");
                  handleRetake();
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
                  inputMode === "camera"
                    ? "bg-zinc-900 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                Live Camera
              </button>
              <button
                type="button"
                onClick={() => {
                  setInputMode("upload");
                  stopCamera();
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium transition ${
                  inputMode === "upload"
                    ? "bg-zinc-900 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Photo
              </button>
            </div>

            {/* Viewport Container */}
            <div className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-2xl border border-zinc-900/10 bg-zinc-900 text-white">
              {photoDataUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={previewImgRef}
                    src={photoDataUrl}
                    alt="Captured customer reference"
                    onLoad={(e) => {
                      // Auto-analyze immediately on upload or webcam capture
                      void runAnalysisOnImage(
                        e.currentTarget,
                        gender,
                        heightCm,
                        weightKg
                      );
                    }}
                    className="h-full w-full object-contain"
                  />
                  <canvas
                    ref={overlayCanvasRef}
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-zinc-950/75 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:bg-zinc-950"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retake / Change
                  </button>
                </>
              ) : inputMode === "camera" ? (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="h-full w-full -scale-x-100 object-cover"
                  />

                  {/* Subtle anatomical framing guide */}
                  {cameraActive && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6">
                      <div className="h-[82%] w-[62%] rounded-[48%] border border-dashed border-white/45" />
                      <span className="mt-2 rounded-full bg-zinc-950/60 px-3 py-1 text-[11px] text-white/90 backdrop-blur-sm">
                        Stand facing forward in even lighting (full body or upper body)
                      </span>
                    </div>
                  )}

                  {/* Countdown overlay */}
                  {countdown !== null && (
                    <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/40">
                      <span className="font-editorial text-8xl font-bold text-white drop-shadow-lg">
                        {countdown}
                      </span>
                    </div>
                  )}

                  {cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-900/95 p-6 text-center">
                      <Camera className="h-8 w-8 text-zinc-400" />
                      <p className="max-w-xs text-xs leading-relaxed text-zinc-300">
                        {cameraError}
                      </p>
                      <button
                        type="button"
                        onClick={() => setInputMode("upload")}
                        className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
                      >
                        Upload a Photo Instead
                      </button>
                    </div>
                  )}

                  {cameraActive && !cameraError && (
                    <div className="absolute bottom-4 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={startTimedCapture}
                        disabled={countdown !== null}
                        className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950/75 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md transition hover:bg-zinc-900 disabled:opacity-50"
                      >
                        <Timer className="h-3.5 w-3.5" />
                        3s Timer
                      </button>
                      <button
                        type="button"
                        onClick={captureFromCamera}
                        disabled={countdown !== null}
                        className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 shadow-lg transition hover:bg-zinc-100 disabled:opacity-50"
                      >
                        <Camera className="h-4 w-4" />
                        Capture Photo
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileSelected(e.dataTransfer.files?.[0]);
                  }}
                  className="flex h-full w-full flex-col items-center justify-center gap-3 bg-zinc-900/95 p-8 text-center"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
                    <Upload className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">
                      Drop a front-facing photo here
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-zinc-400">
                      For the most accurate body measurements, use a well-lit
                      full-body photo standing naturally. Portraits also work
                      for facial structure and skin tone.
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
                  >
                    Browse Image File
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Calibration Inputs & Reconstruction Telemetry */}
          <div className="flex flex-col justify-between gap-4 md:col-span-5">
            <div className="space-y-4">
              {/* Base Gender & Metric Scale Inputs */}
              <div className="rounded-2xl border border-zinc-900/10 bg-white/80 p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  Step 1 · Scale Calibration
                </p>
                <p className="mt-1 text-xs text-zinc-600">
                  Height and weight anchor the computer vision landmarks to real
                  centimeters.
                </p>

                <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-zinc-900/[0.05] p-1">
                  {(["female", "male"] as AvatarGender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => handleGenderChange(g)}
                      className={`rounded-lg py-1.5 text-xs font-medium capitalize transition ${
                        gender === g
                          ? "bg-zinc-900 text-white"
                          : "text-zinc-600 hover:text-zinc-900"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600">
                      Height (cm)
                    </label>
                    <input
                      type="number"
                      min={140}
                      max={215}
                      value={heightCm}
                      onChange={(e) =>
                        setHeightCm(Number(e.target.value) || 170)
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-white px-3 py-2 text-sm font-semibold focus:border-zinc-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      min={38}
                      max={150}
                      value={weightKg}
                      onChange={(e) =>
                        setWeightKg(Number(e.target.value) || 65)
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-white px-3 py-2 text-sm font-semibold focus:border-zinc-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Analyze Action */}
              <button
                type="button"
                disabled={!photoDataUrl || isAnalyzing}
                onClick={handleAnalyzePhoto}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-900 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Detecting 33 Body + 478 Face Landmarks…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {analysis
                      ? "Re-Analyze Photo"
                      : "Analyze Photo & Estimate 3D Model"}
                  </>
                )}
              </button>

              {analysisError && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-700">
                  {analysisError}
                </div>
              )}

              {/* Reconstruction Results Card */}
              {analysis && (
                <div className="space-y-3 rounded-2xl border border-emerald-700/20 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      {analysis.metadata.mode === "full-body"
                        ? "Full-Body Scan Complete"
                        : analysis.metadata.mode === "portrait"
                          ? "Portrait Scan Complete"
                          : "Baseline Estimated"}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      {Math.round(analysis.metadata.confidence * 100)}% match
                    </span>
                  </div>

                  {/* Extracted Measurements Grid */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-zinc-900/[0.04] p-2.5 text-center">
                    <div>
                      <div className="text-xs font-semibold">
                        {analysis.measurements.chestCm} cm
                      </div>
                      <div className="text-[10px] text-zinc-500">Chest</div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold">
                        {analysis.measurements.waistCm} cm
                      </div>
                      <div className="text-[10px] text-zinc-500">Waist</div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold">
                        {analysis.measurements.hipsCm} cm
                      </div>
                      <div className="text-[10px] text-zinc-500">Hips</div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold">
                        {analysis.measurements.shoulderWidthCm} cm
                      </div>
                      <div className="text-[10px] text-zinc-500">Shoulders</div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold">
                        {analysis.measurements.inseamCm} cm
                      </div>
                      <div className="text-[10px] text-zinc-500">Leg Inseam</div>
                    </div>
                    <div className="flex flex-col items-center justify-center">
                      <div className="flex items-center gap-1">
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-full border border-zinc-900/20"
                          style={{
                            backgroundColor:
                              analysis.skinToneHex ?? "#d9b398",
                          }}
                        />
                        {analysis.hairColorHex && (
                          <span
                            className="inline-block h-3.5 w-3.5 rounded-full border border-zinc-900/20"
                            style={{ backgroundColor: analysis.hairColorHex }}
                          />
                        )}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        Skin / Hair
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-1 text-[11px] leading-relaxed text-zinc-600">
                    {analysis.metadata.notes.map((note, idx) => (
                      <li key={idx}>• {note}</li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={handleApplyTo3D}
                    className="w-full rounded-xl bg-emerald-700 py-3 text-xs font-semibold uppercase tracking-wider text-white shadow-sm transition hover:bg-emerald-800"
                  >
                    Apply My Face &amp; Body to 3D Model
                  </button>
                </div>
              )}
            </div>

            {/* Privacy Assurance */}
            <div className="flex items-start gap-2 rounded-xl border border-zinc-900/10 bg-white/60 p-3 text-[11px] leading-relaxed text-zinc-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-700" />
              <span>
                <strong>Private on-device vision:</strong> Your photo is
                processed locally in your browser via WebAssembly to extract
                numeric body measurements and skin tone. Raw photos are never
                uploaded or retained.
              </span>
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
