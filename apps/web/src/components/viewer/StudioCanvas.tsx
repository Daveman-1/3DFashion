"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { CAMERA_PRESETS } from "@/lib/avatar-manifest";
import { CameraRig } from "./CameraRig";
import { FittedGarmentLayer } from "./FittedGarmentLayer";
import { HumanAvatar } from "./HumanAvatar";
import { StudioEnvironment } from "./StudioEnvironment";
import { ViewerErrorBoundary } from "./ViewerErrorBoundary";

export function StudioCanvas() {
  return (
    <ViewerErrorBoundary>
      <div className="relative h-full w-full select-none">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{
            position: CAMERA_PRESETS["full-body"].position,
            fov: 34,
            near: 0.1,
            far: 45,
          }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
            powerPreference: "high-performance",
          }}
        >
          <StudioEnvironment />
          <Suspense fallback={null}>
            <HumanAvatar />
            <FittedGarmentLayer />
          </Suspense>
          <CameraRig />
        </Canvas>
      </div>
    </ViewerErrorBoundary>
  );
}
