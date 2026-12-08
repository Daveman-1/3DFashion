"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type {
  AvatarGender,
  GarmentSlot,
  WornGarmentSelection,
} from "@atelier3d/shared";
import { getAvatarManifest } from "@/lib/avatar-manifest";
import { getFabricPhysicalMaterial } from "@/lib/fabric-textures";
import { buildGarmentGeometries } from "@/lib/garment-geometry";
import { loadAvatarGltf } from "@/lib/gltf-loaders";
import { getProductById } from "@/lib/marketplace-catalog";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { useViewerStore } from "@/store/viewer-store";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface SingleGarmentMeshProps {
  slot: GarmentSlot;
  selection: WornGarmentSelection;
  gender: AvatarGender;
}

function FittedGarmentItem({ slot, selection, gender }: SingleGarmentMeshProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const clockRef = useRef(0);
  const [meshyGlbScene, setMeshyGlbScene] = useState<THREE.Object3D | null>(null);

  const digitizedGarmentGlbs = useMarketplaceStore(
    (s) => s.digitizedGarmentGlbs
  );
  const product = useMemo(
    () => getProductById(selection.productId),
    [selection.productId]
  );

  const customGlbUrl =
    digitizedGarmentGlbs[selection.productId] ??
    product?.customGarmentGlbUrl ??
    null;

  // Load Meshy-digitized or merchant-uploaded 3D garment .glb when available
  useEffect(() => {
    if (!customGlbUrl || !product) {
      setMeshyGlbScene(null);
      return;
    }

    let cancelled = false;
    loadAvatarGltf(customGlbUrl)
      .then((gltf) => {
        if (cancelled) return;
        const cloned = gltf.scene.clone(true);
        cloned.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        const box = new THREE.Box3().setFromObject(cloned);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetSpan =
          slot === "full"
            ? { bottomY: 0.14, height: 1.24 }
            : slot === "bottom"
              ? { bottomY: 0.12, height: 0.94 }
              : slot === "outerwear"
                ? { bottomY: 0.78, height: 0.68 }
                : { bottomY: 0.92, height: 0.54 };

        if (Number.isFinite(size.y) && size.y > 0.05) {
          const s = targetSpan.height / size.y;
          cloned.scale.setScalar(s);
          cloned.position.set(
            -center.x * s,
            targetSpan.bottomY - box.min.y * s,
            -center.z * s + (slot === "outerwear" ? 0.015 : 0.008)
          );
        }

        setMeshyGlbScene(cloned);
      })
      .catch((err) => {
        console.error("Failed to load digitized garment GLB:", err);
        setMeshyGlbScene(null);
      });

    return () => {
      cancelled = true;
    };
  }, [customGlbUrl, product, slot]);

  const colorway = useMemo(() => {
    if (!product) return null;
    return (
      product.colorways.find((c) => c.id === selection.colorwayId) ??
      product.colorways[0]
    );
  }, [product, selection.colorwayId]);

  const sizeSpec = useMemo(() => {
    if (!product) return null;
    return (
      product.sizeChart.find((s) => s.size === selection.size) ??
      product.sizeChart[2] ??
      product.sizeChart[0]
    );
  }, [product, selection.size]);

  const layerEase =
    slot === "outerwear" ? 0.014 : slot === "bottom" ? 0.005 : 0.002;

  const built = useMemo(() => {
    if (!product) return null;
    return buildGarmentGeometries(product.silhouette, gender, layerEase);
  }, [product, gender, layerEase]);

  useEffect(() => {
    return () => {
      built?.parts.forEach((geo) => geo.dispose());
    };
  }, [built]);

  const material = useMemo(() => {
    if (!product || !colorway) return null;
    return getFabricPhysicalMaterial(product.fabricType, colorway);
  }, [product, colorway]);

  useFrame((_, rawDelta) => {
    const group = groupRef.current;
    if (!group || !sizeSpec) return;

    const viewer = useViewerStore.getState();
    const base = getAvatarManifest(viewer.gender, viewer.presentation)
      .defaultMeasurements;
    const curr = viewer.measurements;

    const heightScale = clamp(curr.heightCm / base.heightCm, 0.84, 1.18);
    const chestRatio = clamp(curr.chestCm / base.chestCm / heightScale, 0.84, 1.24);
    const waistRatio = clamp(curr.waistCm / base.waistCm / heightScale, 0.82, 1.24);
    const hipRatio = clamp(curr.hipsCm / base.hipsCm / heightScale, 0.84, 1.24);

    const bodyWidthRatio =
      slot === "bottom"
        ? hipRatio * 0.7 + waistRatio * 0.3
        : slot === "full"
          ? (chestRatio + waistRatio + hipRatio) / 3
          : chestRatio * 0.7 + waistRatio * 0.3;

    const easeBlend = 1 + (sizeSpec.easeScale - 1) * 0.72;
    const sx = heightScale * bodyWidthRatio * easeBlend;
    const sy = heightScale;
    const sz = heightScale * bodyWidthRatio * easeBlend;

    group.scale.set(sx, sy, sz);

    if (viewer.isPlaying && viewer.animationPreset !== "static-reference") {
      clockRef.current += Math.min(rawDelta, 0.05);
      const t = clockRef.current;
      const sway = Math.sin(t * 1.45) * 0.006;
      const turn =
        viewer.animationPreset === "look-around"
          ? Math.sin(t * 0.9) * 0.035
          : Math.sin(t * 0.65) * 0.012;

      group.position.set(0, Math.sin(t * 1.45) * 0.003, 0);
      group.rotation.set(sway, turn, Math.sin(t * 0.7) * 0.008);
    } else {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
    }
  });

  if (meshyGlbScene) {
    return (
      <group ref={groupRef}>
        <primitive object={meshyGlbScene} />
      </group>
    );
  }

  if (!built || !material) return null;

  return (
    <group ref={groupRef}>
      {built.parts.map((geometry, idx) => (
        <mesh
          key={idx}
          geometry={geometry}
          material={material}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

export function FittedGarmentLayer() {
  const wornOutfit = useMarketplaceStore((s) => s.wornOutfit);
  const gender = useViewerStore((s) => s.gender);
  const activeTryOnGlbUrl = useViewerStore((s) => s.activeTryOnGlbUrl);
  const customGlbUrl = useViewerStore((s) => s.customGlbUrl);

  // Never render parametric shell cylinders over custom photo-to-3D avatars —
  // custom avatars use the identity-locked studio-base + nano-banana-2 -> Meshy 3D pipeline.
  if (activeTryOnGlbUrl || customGlbUrl) return null;

  const slots: GarmentSlot[] = ["full", "bottom", "top", "outerwear"];

  return (
    <group name="fitted-3d-garments">
      {slots.map((slot) => {
        const selection = wornOutfit[slot];
        if (!selection) return null;
        return (
          <FittedGarmentItem
            key={`${slot}-${selection.productId}`}
            slot={slot}
            selection={selection}
            gender={gender}
          />
        );
      })}
    </group>
  );
}
