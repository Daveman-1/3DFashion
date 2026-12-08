"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { CAMERA_PRESETS } from "@/lib/avatar-manifest";
import { useViewerStore } from "@/store/viewer-store";

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  const cameraPreset = useViewerStore((s) => s.cameraPreset);
  const cameraNonce = useViewerStore((s) => s.cameraNonce);
  const autoRotate = useViewerStore((s) => s.autoRotate);

  const isTransitioningRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS["full-body"].position));
  const goalTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS["full-body"].target));

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    goalPosRef.current.set(...preset.position);
    goalTargetRef.current.set(...preset.target);
    isTransitioningRef.current = true;
  }, [cameraPreset, cameraNonce]);

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (isTransitioningRef.current) {
      const alpha = 1 - Math.exp(-Math.min(rawDelta, 0.05) * 7.5);
      camera.position.lerp(goalPosRef.current, alpha);
      controls.target.lerp(goalTargetRef.current, alpha);

      if (
        camera.position.distanceTo(goalPosRef.current) < 0.01 &&
        controls.target.distanceTo(goalTargetRef.current) < 0.01
      ) {
        camera.position.copy(goalPosRef.current);
        controls.target.copy(goalTargetRef.current);
        isTransitioningRef.current = false;
      }
      controls.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={0.75}
      maxDistance={5.2}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI / 2 - 0.03}
      autoRotate={autoRotate}
      autoRotateSpeed={1.35}
      target={CAMERA_PRESETS["full-body"].target}
      onStart={() => {
        isTransitioningRef.current = false;
      }}
    />
  );
}
