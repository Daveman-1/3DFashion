"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clone as cloneSkinnedScene } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { AvatarRuntimeMetrics } from "@atelier3d/shared";
import { AVATAR_MANIFEST, getAvatarManifest } from "@/lib/avatar-manifest";
import {
  loadAvatarGltf,
  loadMotionClip,
  preloadAvatarAssets,
} from "@/lib/gltf-loaders";
import {
  createSkinGradedCanvas,
  createSkinGradedTexture,
} from "@/lib/skin-texture-grader";
import {
  applyHairTintToHeadCanvas,
  createFaceProjectedHeadTexture,
} from "@/lib/face-texture-projector";
import { useViewerStore } from "@/store/viewer-store";

function normalizeBoneKey(name: string): string {
  return name
    .replace(/^mixamorig:?/i, "")
    .replace(/\.\d+$/, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rebindClipToScene(
  clip: THREE.AnimationClip,
  root: THREE.Object3D
): THREE.AnimationClip {
  const exactNames = new Set<string>();
  const normalizedMap = new Map<string, string>();

  root.traverse((obj) => {
    if (obj.name) {
      exactNames.add(obj.name);
      const norm = normalizeBoneKey(obj.name);
      if (!normalizedMap.has(norm)) {
        normalizedMap.set(norm, obj.name);
      }
    }
  });

  const tracks: THREE.KeyframeTrack[] = [];

  for (const track of clip.tracks) {
    const dotIndex = track.name.lastIndexOf(".");
    if (dotIndex <= 0) continue;

    const rawNode = track.name.slice(0, dotIndex);
    const property = track.name.slice(dotIndex + 1);
    if (property.startsWith("morphTargetInfluences")) continue;

    let targetNode: string | undefined;
    if (exactNames.has(rawNode)) {
      targetNode = rawNode;
    } else {
      targetNode = normalizedMap.get(normalizeBoneKey(rawNode));
    }

    if (!targetNode) continue;

    const clonedTrack = track.clone();
    clonedTrack.name = `${targetNode}.${property}`;
    tracks.push(clonedTrack);
  }

  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

interface BlinkTarget {
  mesh: THREE.SkinnedMesh;
  indices: number[];
}

interface SkinMaterialSlot {
  role: "head" | "body" | "hair";
  material: THREE.MeshStandardMaterial;
  originalMap: THREE.Texture;
  gradedMap: THREE.CanvasTexture | null;
}

interface ProportionBones {
  rigType: "bip01" | "humanoid";
  pelvis?: THREE.Bone;
  spine?: THREE.Bone;
  spine1?: THREE.Bone;
  spine2?: THREE.Bone;
  neck?: THREE.Bone;
  head?: THREE.Bone;
  lClavicle?: THREE.Bone;
  rClavicle?: THREE.Bone;
  lUpperArm?: THREE.Bone;
  rUpperArm?: THREE.Bone;
  lForearm?: THREE.Bone;
  rForearm?: THREE.Bone;
  lHand?: THREE.Bone;
  rHand?: THREE.Bone;
  lThigh?: THREE.Bone;
  rThigh?: THREE.Bone;
  lCalf?: THREE.Bone;
  rCalf?: THREE.Bone;
  lFoot?: THREE.Bone;
  rFoot?: THREE.Bone;
  lCheek?: THREE.Bone;
  rCheek?: THREE.Bone;
  lMasseter?: THREE.Bone;
  rMasseter?: THREE.Bone;
  mJaw?: THREE.Bone;
}

const TMP_EULER = new THREE.Euler();
const TMP_QUAT = new THREE.Quaternion();

export function HumanAvatar() {
  const gender = useViewerStore((s) => s.gender);
  const presentation = useViewerStore((s) => s.presentation);
  const customGlbUrl = useViewerStore((s) => s.customGlbUrl);
  const activeTryOnGlbUrl = useViewerStore((s) => s.activeTryOnGlbUrl);
  const animationPreset = useViewerStore((s) => s.animationPreset);
  const isPlaying = useViewerStore((s) => s.isPlaying);
  const skinToneHex = useViewerStore((s) => s.appearance.skinToneHex);
  const hairColorHex = useViewerStore((s) => s.appearance.hairColorHex);
  const facePhotoDataUrl = useViewerStore((s) => s.facePhotoDataUrl);
  const faceLandmarks = useViewerStore((s) => s.faceLandmarks);
  const eyeColorHex = useViewerStore((s) => s.eyeColorHex);
  const faceProjectionEnabled = useViewerStore((s) => s.faceProjectionEnabled);
  const setModelLoading = useViewerStore((s) => s.setModelLoading);
  const setModelError = useViewerStore((s) => s.setModelError);
  const setMetrics = useViewerStore((s) => s.setMetrics);

  const manifest = useMemo(
    () => getAvatarManifest(gender, presentation),
    [gender, presentation]
  );

  const activeGlbUrl = activeTryOnGlbUrl ?? customGlbUrl ?? manifest.glbUrl;
  const isCustomGlb = Boolean(activeTryOnGlbUrl || customGlbUrl);

  const [avatarObject, setAvatarObject] = useState<THREE.Object3D | null>(null);
  const [groundOffsetY, setGroundOffsetY] = useState<number>(0);

  const groupRef = useRef<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const blinkTargetsRef = useRef<BlinkTarget[]>([]);
  const blinkClockRef = useRef({ nextBlinkAt: 2.6, elapsed: 0 });
  const idleClockRef = useRef(0);
  const skeletonsRef = useRef<THREE.Skeleton[]>([]);
  const bonesRef = useRef<ProportionBones>({ rigType: "bip01" });
  const restQuatsRef = useRef<Map<string, THREE.Quaternion>>(new Map());
  const skinSlotsRef = useRef<SkinMaterialSlot[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      preloadAvatarAssets(
        AVATAR_MANIFEST.filter((a) => a.presentation === "base").map(
          (a) => a.glbUrl
        )
      );
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  // Load and prepare either the preset GLB or custom Avaturn/imported GLB
  useEffect(() => {
    let cancelled = false;
    setModelLoading(true);
    setModelError(null);

    loadAvatarGltf(activeGlbUrl)
      .then((gltf) => {
        if (cancelled) return;

        const cloned = cloneSkinnedScene(gltf.scene);
        cloned.updateMatrixWorld(true);

        let triangles = 0;
        let meshes = 0;
        let maxMorphTargets = 0;
        let hasBip01 = false;
        const boneSet = new Set<string>();
        const materialSet = new Set<THREE.Material>();
        const blinkTargets: BlinkTarget[] = [];
        const skeletons: THREE.Skeleton[] = [];
        const propBones: ProportionBones = { rigType: "bip01" };
        const restQuats = new Map<string, THREE.Quaternion>();
        const skinSlots: SkinMaterialSlot[] = [];

        cloned.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            const bone = obj as THREE.Bone;
            boneSet.add(bone.uuid);
            restQuats.set(bone.uuid, bone.quaternion.clone());

            const key = normalizeBoneKey(bone.name);
            if (key.startsWith("bip01")) hasBip01 = true;

            // Match both 3ds Max Bip01 (Rocketbox) AND Humanoid/Mixamo (Avaturn)
            if (key === "bip01pelvis" || key === "hips") propBones.pelvis = bone;
            else if (key === "bip01spine" || key === "spine") propBones.spine = bone;
            else if (key === "bip01spine1" || key === "spine1") propBones.spine1 = bone;
            else if (key === "bip01spine2" || key === "spine2") propBones.spine2 = bone;
            else if (key === "bip01neck" || key === "neck") propBones.neck = bone;
            else if (key === "bip01head" || key === "head") propBones.head = bone;
            else if (key === "bip01lclavicle" || key === "leftshoulder") propBones.lClavicle = bone;
            else if (key === "bip01rclavicle" || key === "rightshoulder") propBones.rClavicle = bone;
            else if (key === "bip01lupperarm" || key === "leftarm") propBones.lUpperArm = bone;
            else if (key === "bip01rupperarm" || key === "rightarm") propBones.rUpperArm = bone;
            else if (key === "bip01lforearm" || key === "leftforearm") propBones.lForearm = bone;
            else if (key === "bip01rforearm" || key === "rightforearm") propBones.rForearm = bone;
            else if (key === "bip01lhand" || key === "lefthand") propBones.lHand = bone;
            else if (key === "bip01rhand" || key === "righthand") propBones.rHand = bone;
            else if (key === "bip01lthigh" || key === "leftupleg") propBones.lThigh = bone;
            else if (key === "bip01rthigh" || key === "rightupleg") propBones.rThigh = bone;
            else if (key === "bip01lcalf" || key === "leftleg") propBones.lCalf = bone;
            else if (key === "bip01rcalf" || key === "rightleg") propBones.rCalf = bone;
            else if (key === "bip01lfoot" || key === "leftfoot") propBones.lFoot = bone;
            else if (key === "bip01rfoot" || key === "rightfoot") propBones.rFoot = bone;
            else if (key === "bip01lcheek") propBones.lCheek = bone;
            else if (key === "bip01rcheek") propBones.rCheek = bone;
            else if (key === "bip01lmasseter") propBones.lMasseter = bone;
            else if (key === "bip01rmasseter") propBones.rMasseter = bone;
            else if (key === "bip01mjaw") propBones.mJaw = bone;
          }

          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            meshes += 1;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;

            const geom = mesh.geometry;
            if (geom) {
              if (geom.index) {
                triangles += Math.floor(geom.index.count / 3);
              } else if (geom.attributes.position) {
                triangles += Math.floor(geom.attributes.position.count / 3);
              }
            }

            if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
              const skinned = mesh as THREE.SkinnedMesh;
              if (skinned.skeleton) {
                skeletons.push(skinned.skeleton);
              }

              const dict = skinned.morphTargetDictionary;
              if (dict) {
                const count = Object.keys(dict).length;
                if (count > maxMorphTargets) maxMorphTargets = count;

                const arkitBlinks: number[] = [];
                const fallbackBlinks: number[] = [];
                for (const [key, idx] of Object.entries(dict)) {
                  if (
                    /^ak_\d+_eyeblink(left|right)$/i.test(key) ||
                    /^eyeblink_?(left|right)$/i.test(key)
                  ) {
                    arkitBlinks.push(idx);
                  } else if (/^au_?45_?blink$/i.test(key)) {
                    fallbackBlinks.push(idx);
                  }
                }
                const blinkIndices =
                  arkitBlinks.length > 0 ? arkitBlinks : fallbackBlinks;
                if (blinkIndices.length > 0 && skinned.morphTargetInfluences) {
                  blinkTargets.push({ mesh: skinned, indices: blinkIndices });
                }
              }
            }

            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];

            const clonedMats = mats.map((mat) => {
              if (!mat) return mat;
              const nextMat = mat.clone();
              materialSet.add(nextMat);

              if (nextMat instanceof THREE.MeshStandardMaterial) {
                const nameLower = `${mesh.name} ${nextMat.name}`.toLowerCase();
                const isHairOrLash = /hair|lash|brow|eyelash/.test(nameLower);
                const isEye = /eye(?!lash|brow)|cornea|iris/.test(nameLower);

                if (isEye) {
                  nextMat.roughness = Math.min(nextMat.roughness, 0.16);
                  nextMat.envMapIntensity = 1.25;
                } else if (isHairOrLash || /opacity/.test(nameLower)) {
                  nextMat.side = THREE.DoubleSide;
                  if (nextMat.alphaMap || nextMat.transparent) {
                    nextMat.alphaTest = Math.max(nextMat.alphaTest, 0.35);
                    nextMat.depthWrite = true;
                  }
                  nextMat.roughness = Math.max(nextMat.roughness, 0.55);
                  nextMat.envMapIntensity = 0.58;
                  if (nextMat.map && !isCustomGlb) {
                    skinSlots.push({
                      role: "hair",
                      material: nextMat,
                      originalMap: nextMat.map,
                      gradedMap: null,
                    });
                  }
                } else {
                  nextMat.envMapIntensity = isCustomGlb ? 0.72 : 0.55;
                  if (isCustomGlb) {
                    nextMat.roughness = Math.max(nextMat.roughness, 0.58);
                    nextMat.metalness = Math.min(nextMat.metalness, 0.04);
                  } else {
                    nextMat.roughness = Math.max(nextMat.roughness, 0.58);
                    nextMat.metalness = Math.min(nextMat.metalness, 0.04);
                  }

                  if (nextMat.map && !isCustomGlb) {
                    const role: "head" | "body" = /head/.test(nameLower)
                      ? "head"
                      : "body";
                    skinSlots.push({
                      role,
                      material: nextMat,
                      originalMap: nextMat.map,
                      gradedMap: null,
                    });
                  }
                }
                nextMat.needsUpdate = true;
              }
              return nextMat;
            });

            mesh.material = Array.isArray(mesh.material)
              ? clonedMats
              : clonedMats[0];
          }
        });

        propBones.rigType = hasBip01 ? "bip01" : "humanoid";

        // Auto-normalize scale, XZ centering, and Y=0 grounding for generated full-figure GLBs
        const rawBox = new THREE.Box3().setFromObject(cloned);
        const rawSize = new THREE.Vector3();
        const rawCenter = new THREE.Vector3();
        rawBox.getSize(rawSize);
        rawBox.getCenter(rawCenter);

        let offsetY = 0;
        let measuredHeight = Number(
          (manifest.defaultMeasurements.heightCm / 100).toFixed(2)
        );

        if (isCustomGlb && boneSet.size === 0 && Number.isFinite(rawSize.y) && rawSize.y > 0.05) {
          // Static / generated Image-to-3D mesh (Rodin / Hunyuan3D / Tripo / Meshy)
          const targetH = manifest.defaultMeasurements.heightCm / 100;
          const normScale = targetH / rawSize.y;
          cloned.scale.multiplyScalar(normScale);
          cloned.position.set(
            -rawCenter.x * normScale,
            -rawBox.min.y * normScale,
            -rawCenter.z * normScale
          );
          cloned.updateMatrixWorld(true);
          offsetY = 0;
          measuredHeight = Number(targetH.toFixed(2));
        } else {
          const rawOffsetY = Number.isFinite(rawBox.min.y) ? -rawBox.min.y : 0;
          offsetY =
            propBones.rigType === "humanoid"
              ? Math.abs(rawOffsetY) <= 1.5
                ? rawOffsetY
                : 0
              : Math.abs(rawOffsetY) <= 0.25
                ? rawOffsetY
                : 0;
          measuredHeight =
            Number.isFinite(rawSize.y) && rawSize.y >= 1.2 && rawSize.y <= 2.3
              ? Number(rawSize.y.toFixed(2))
              : Number((manifest.defaultMeasurements.heightCm / 100).toFixed(2));
        }

        skinSlotsRef.current.forEach((slot) => slot.gradedMap?.dispose());
        skinSlotsRef.current = skinSlots;

        blinkTargetsRef.current = blinkTargets;
        skeletonsRef.current = skeletons;
        bonesRef.current = propBones;
        restQuatsRef.current = restQuats;
        idleClockRef.current = 0;

        mixerRef.current?.stopAllAction();
        mixerRef.current = new THREE.AnimationMixer(cloned);
        currentActionRef.current = null;

        // Play embedded animation clip automatically if custom GLB carries one
        if (propBones.rigType === "humanoid" && gltf.animations.length > 0) {
          const action = mixerRef.current.clipAction(gltf.animations[0]);
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.play();
          currentActionRef.current = action;
        }

        const metrics: AvatarRuntimeMetrics = {
          triangles,
          meshes,
          bones: boneSet.size,
          morphTargets: maxMorphTargets,
          materials: materialSet.size,
          heightMeters: measuredHeight,
        };

        setGroundOffsetY(offsetY);
        setAvatarObject(cloned);
        setMetrics(metrics);
        setModelLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to load avatar GLB:", err);
        setModelError(
          err instanceof Error
            ? err.message
            : "Unable to load 3D human model asset."
        );
        setModelLoading(false);
      });

    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      currentActionRef.current = null;
      skinSlotsRef.current.forEach((slot) => slot.gradedMap?.dispose());
      skinSlotsRef.current = [];
    };
  }, [
    activeGlbUrl,
    isCustomGlb,
    manifest.defaultMeasurements.heightCm,
    setMetrics,
    setModelError,
    setModelLoading,
  ]);

  // Real-time PBR skin-tone grading + landmark-aligned face UV projection (preset Rocketbox models)
  useEffect(() => {
    if (!avatarObject || skinSlotsRef.current.length === 0) return;
    let cancelled = false;

    const applyTextures = async () => {
      for (const slot of skinSlotsRef.current) {
        if (cancelled) return;

        if (slot.role === "hair") {
          if (hairColorHex) {
            slot.material.color
              .set(hairColorHex)
              .lerp(new THREE.Color("#ffffff"), 0.25);
          } else {
            slot.material.color.set("#ffffff");
          }
          slot.material.needsUpdate = true;
          continue;
        }

        if (slot.role === "head") {
          const shouldProjectFace =
            faceProjectionEnabled &&
            Boolean(facePhotoDataUrl) &&
            faceLandmarks.length >= 460;

          if (shouldProjectFace && facePhotoDataUrl) {
            const baseHeadCanvas = createSkinGradedCanvas(
              slot.originalMap,
              skinToneHex
            );
            if (baseHeadCanvas) {
              const projected = await createFaceProjectedHeadTexture({
                baseHeadCanvas,
                flipY: slot.originalMap.flipY,
                wrapS: slot.originalMap.wrapS,
                wrapT: slot.originalMap.wrapT,
                anisotropy: slot.originalMap.anisotropy,
                photoDataUrl: facePhotoDataUrl,
                faceLandmarks,
                hairColorHex,
                eyeColorHex,
              });
              if (cancelled) {
                projected?.dispose();
                return;
              }
              if (projected) {
                slot.gradedMap?.dispose();
                slot.gradedMap = projected;
                slot.material.map = projected;
                slot.material.needsUpdate = true;
                continue;
              }
            }
          }

          slot.gradedMap?.dispose();
          slot.gradedMap = null;
          if (skinToneHex || hairColorHex) {
            const headCanvas = createSkinGradedCanvas(
              slot.originalMap,
              skinToneHex
            );
            if (headCanvas) {
              if (hairColorHex) {
                const headCtx = headCanvas.getContext("2d", {
                  willReadFrequently: true,
                });
                if (headCtx) {
                  applyHairTintToHeadCanvas(
                    headCtx,
                    headCanvas.width,
                    headCanvas.height,
                    hairColorHex
                  );
                }
              }
              const graded = new THREE.CanvasTexture(headCanvas);
              graded.colorSpace = THREE.SRGBColorSpace;
              graded.flipY = slot.originalMap.flipY;
              graded.wrapS = slot.originalMap.wrapS;
              graded.wrapT = slot.originalMap.wrapT;
              graded.anisotropy = slot.originalMap.anisotropy;
              graded.needsUpdate = true;
              slot.gradedMap = graded;
              slot.material.map = graded;
              slot.material.needsUpdate = true;
              continue;
            }
          }
          slot.material.map = slot.originalMap;
          slot.material.needsUpdate = true;
          continue;
        }

        // Body skin material
        slot.gradedMap?.dispose();
        slot.gradedMap = null;
        if (!skinToneHex) {
          slot.material.map = slot.originalMap;
          slot.material.needsUpdate = true;
        } else {
          const graded = createSkinGradedTexture(slot.originalMap, skinToneHex);
          if (graded) {
            slot.gradedMap = graded;
            slot.material.map = graded;
            slot.material.needsUpdate = true;
          }
        }
      }
    };

    void applyTextures();

    return () => {
      cancelled = true;
    };
  }, [
    avatarObject,
    skinToneHex,
    hairColorHex,
    eyeColorHex,
    facePhotoDataUrl,
    faceLandmarks,
    faceProjectionEnabled,
  ]);

  // Load and cross-fade Bip01 motion-capture clip (for Rocketbox models)
  useEffect(() => {
    const mixer = mixerRef.current;
    if (!avatarObject || !mixer) return;

    if (bonesRef.current.rigType !== "bip01") {
      if (animationPreset === "static-reference") {
        // Restore exact bind pose rotations on Humanoid/Avaturn rigs
        const rest = restQuatsRef.current;
        avatarObject.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            const q = rest.get(obj.uuid);
            if (q) obj.quaternion.copy(q);
          }
        });
      }
      return;
    }

    if (animationPreset === "static-reference") {
      if (currentActionRef.current) {
        currentActionRef.current.fadeOut(0.25);
        currentActionRef.current = null;
      }
      mixer.stopAllAction();
      skeletonsRef.current.forEach((sk) => sk.pose());
      return;
    }

    const motionAsset = manifest.recommendedMotions.find(
      (m) => m.id === animationPreset
    );
    if (!motionAsset) return;

    let cancelled = false;
    loadMotionClip(motionAsset.glbUrl).then((rawClip) => {
      if (cancelled || !rawClip || !mixerRef.current) return;

      const boundClip = rebindClipToScene(rawClip, avatarObject);
      if (boundClip.tracks.length === 0) return;

      const nextAction = mixerRef.current.clipAction(boundClip);
      nextAction.reset();
      nextAction.setLoop(THREE.LoopRepeat, Infinity);
      nextAction.clampWhenFinished = false;
      nextAction.enabled = true;

      if (currentActionRef.current && currentActionRef.current !== nextAction) {
        currentActionRef.current.crossFadeTo(nextAction, 0.45, false);
      } else {
        nextAction.fadeIn(0.35);
      }

      nextAction.play();
      nextAction.paused = !useViewerStore.getState().isPlaying;
      currentActionRef.current = nextAction;
    });

    return () => {
      cancelled = true;
    };
  }, [animationPreset, avatarObject, manifest.recommendedMotions]);

  useEffect(() => {
    if (currentActionRef.current) {
      currentActionRef.current.paused = !isPlaying;
    }
  }, [isPlaying]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const state = useViewerStore.getState();
    const bones = bonesRef.current;
    const isBip01 = bones.rigType === "bip01";

    if (
      mixerRef.current &&
      state.isPlaying &&
      state.animationPreset !== "static-reference"
    ) {
      mixerRef.current.update(delta);
    }

    // Natural procedural breathing, relaxed arms, & head sway for Avaturn / Humanoid rigs without baked mocap
    if (!isBip01 && !currentActionRef.current) {
      const rest = restQuatsRef.current;
      const applyOffset = (
        bone: THREE.Bone | undefined,
        rx: number,
        ry: number,
        rz: number
      ) => {
        if (!bone) return;
        const baseQ = rest.get(bone.uuid);
        if (!baseQ) return;
        TMP_EULER.set(rx, ry, rz, "XYZ");
        TMP_QUAT.setFromEuler(TMP_EULER);
        bone.quaternion.copy(baseQ).multiply(TMP_QUAT);
      };

      if (state.animationPreset !== "static-reference") {
        if (state.isPlaying) {
          idleClockRef.current += delta;
        }
        const t = idleClockRef.current;
        const breath = Math.sin(t * 1.45);
        const sway = Math.sin(t * 0.65);
        const lookTurn =
          state.animationPreset === "look-around"
            ? Math.sin(t * 0.9) * 0.28
            : Math.sin(t * 0.42) * 0.05;
        const activeAmp = state.animationPreset === "idle-move" ? 1.8 : 1.0;

        // Subtle torso breathing & natural standing weight shift
        applyOffset(bones.spine, breath * 0.012, sway * 0.015 * activeAmp, sway * 0.01 * activeAmp);
        applyOffset(bones.spine1, breath * 0.018, 0, 0);
        applyOffset(bones.spine2, breath * 0.015, -sway * 0.012, 0);
        applyOffset(bones.neck, -breath * 0.01, lookTurn * 0.4, 0);
        applyOffset(bones.head, -breath * 0.012, lookTurn * 0.6, Math.sin(t * 0.5) * 0.02);

        // Relax arms downward from Avaturn A-pose into natural fashion stance
        applyOffset(bones.lUpperArm, 0.04, 0.03, -0.34 - breath * 0.012);
        applyOffset(bones.rUpperArm, 0.04, -0.03, 0.34 + breath * 0.012);
        applyOffset(bones.lForearm, 0.08, 0, -0.06);
        applyOffset(bones.rForearm, 0.08, 0, 0.06);
      }
    }

    // Apply real-time anatomy-preserving proportion multipliers
    const base = manifest.defaultMeasurements;
    const curr = state.measurements;

    const heightScale = clamp(curr.heightCm / base.heightCm, 0.84, 1.18);
    const bmiFactor = clamp(
      Math.sqrt(curr.weightKg / base.weightKg / (heightScale * heightScale)),
      0.84,
      1.22
    );

    const hipScale = clamp(curr.hipsCm / base.hipsCm / heightScale, 0.84, 1.24);
    const waistScale = clamp(
      curr.waistCm / base.waistCm / heightScale,
      0.8,
      1.26
    );
    const chestScale = clamp(
      curr.chestCm / base.chestCm / heightScale,
      0.84,
      1.24
    );
    const shoulderScale = clamp(
      curr.shoulderWidthCm / base.shoulderWidthCm / heightScale,
      0.86,
      1.2
    );
    const legScale = clamp(
      curr.inseamCm / base.inseamCm / heightScale,
      0.88,
      1.12
    );

    if (groupRef.current) {
      const legOffsetY = (legScale - 1) * 0.86 * heightScale;
      groupRef.current.scale.setScalar(heightScale);
      groupRef.current.position.y = groundOffsetY * heightScale + legOffsetY;
    }

    // Helper: scales bone cross-section vs length respecting rig axis convention
    // Bip01: X = length, Y/Z = cross-section | Humanoid (Avaturn/Mixamo): Y = length, X/Z = cross-section
    const setBoneScale = (
      bone: THREE.Bone | undefined,
      lenScale: number,
      crossScale: number
    ) => {
      if (!bone) return;
      if (isBip01) {
        bone.scale.set(lenScale, crossScale, crossScale);
      } else {
        bone.scale.set(crossScale, lenScale, crossScale);
      }
    };

    setBoneScale(bones.pelvis, 1, hipScale);
    setBoneScale(bones.spine, 1, waistScale / hipScale);
    const chestMid = Math.sqrt(chestScale / waistScale);
    setBoneScale(bones.spine1, 1, chestMid);
    setBoneScale(bones.spine2, 1, chestMid);
    setBoneScale(bones.neck, 1, 1 / chestScale);
    if (bones.head) {
      const headComp = 1 / Math.pow(heightScale, 0.35);
      bones.head.scale.set(headComp, headComp, headComp);
    }

    const armThickness = 1 + (bmiFactor - 1) * 0.6;
    setBoneScale(bones.lClavicle, shoulderScale, 1 / chestScale);
    setBoneScale(bones.rClavicle, shoulderScale, 1 / chestScale);
    setBoneScale(bones.lUpperArm, 1 / shoulderScale, armThickness);
    setBoneScale(bones.rUpperArm, 1 / shoulderScale, armThickness);
    setBoneScale(bones.lHand, 1, 1 / armThickness);
    setBoneScale(bones.rHand, 1, 1 / armThickness);

    const thighCross =
      (1 + (hipScale - 1) * 0.55 + (bmiFactor - 1) * 0.45) / hipScale;
    const calfCross = 1 + (bmiFactor - 1) * 0.45;
    setBoneScale(bones.lThigh, legScale, thighCross);
    setBoneScale(bones.rThigh, legScale, thighCross);
    setBoneScale(bones.lCalf, 1, calfCross / (thighCross * hipScale));
    setBoneScale(bones.rCalf, 1, calfCross / (thighCross * hipScale));
    setBoneScale(bones.lFoot, 1 / legScale, 1 / calfCross);
    setBoneScale(bones.rFoot, 1 / legScale, 1 / calfCross);

    // Subtle facial bone shaping on Bip01 models
    if (isBip01) {
      const { cheekWidth, jawWidth } = state.appearance.faceProportions;
      const cheekS = 1 + cheekWidth * 0.1;
      const jawS = 1 + jawWidth * 0.1;
      if (bones.lCheek) bones.lCheek.scale.setScalar(cheekS);
      if (bones.rCheek) bones.rCheek.scale.setScalar(cheekS);
      if (bones.lMasseter) bones.lMasseter.scale.setScalar(jawS);
      if (bones.rMasseter) bones.rMasseter.scale.setScalar(jawS);
      if (bones.mJaw) bones.mJaw.scale.set(1, jawS, jawS);
    }

    // Natural eye blink via ARKit facial blendshapes (works on both Rocketbox & Avaturn!)
    if (blinkTargetsRef.current.length > 0 && state.isPlaying) {
      const clock = blinkClockRef.current;
      clock.elapsed += delta;
      const blinkDuration = 0.16;
      const dt = clock.elapsed - clock.nextBlinkAt;

      let blinkWeight = 0;
      if (dt >= 0 && dt <= blinkDuration) {
        blinkWeight = Math.sin((dt / blinkDuration) * Math.PI);
      } else if (dt > blinkDuration) {
        clock.nextBlinkAt = clock.elapsed + 3.2 + Math.random() * 2.8;
      }

      for (const target of blinkTargetsRef.current) {
        const influences = target.mesh.morphTargetInfluences;
        if (!influences) continue;
        for (const idx of target.indices) {
          influences[idx] = blinkWeight * 0.92;
        }
      }
    }
  });

  if (!avatarObject) return null;

  return (
    <group ref={groupRef} position={[0, groundOffsetY, 0]}>
      <primitive object={avatarObject} />
    </group>
  );
}
