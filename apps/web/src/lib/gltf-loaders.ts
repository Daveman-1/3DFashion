import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

let sharedLoader: GLTFLoader | null = null;
const motionClipCache = new Map<string, Promise<THREE.AnimationClip | null>>();
const avatarGltfCache = new Map<string, Promise<GLTF>>();

export function getSharedGltfLoader(): GLTFLoader {
  if (!sharedLoader) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");
    loader.setDRACOLoader(dracoLoader);

    sharedLoader = loader;
  }
  return sharedLoader;
}

export function loadAvatarGltf(url: string): Promise<GLTF> {
  // Never cache huge ephemeral dataURLs or blob URLs in the long-lived map
  const shouldCache = !url.startsWith("data:") && !url.startsWith("blob:");
  if (shouldCache) {
    const existing = avatarGltfCache.get(url);
    if (existing) return existing;
  }

  const promise = getSharedGltfLoader()
    .loadAsync(url)
    .catch((err) => {
      if (shouldCache) avatarGltfCache.delete(url);
      throw err;
    });

  if (shouldCache) {
    avatarGltfCache.set(url, promise);
  }
  return promise;
}

export function loadMotionClip(url: string): Promise<THREE.AnimationClip | null> {
  const existing = motionClipCache.get(url);
  if (existing) return existing;

  const promise = getSharedGltfLoader()
    .loadAsync(url)
    .then((gltf) => {
      const clip = gltf.animations[0] ? gltf.animations[0].clone() : null;
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          mats.forEach((m) => m?.dispose());
        }
      });
      return clip;
    })
    .catch((err) => {
      motionClipCache.delete(url);
      console.error(`Failed to load motion clip ${url}:`, err);
      return null;
    });

  motionClipCache.set(url, promise);
  return promise;
}

export function preloadAvatarAssets(urls: string[]): void {
  for (const url of urls) {
    void loadAvatarGltf(url);
  }
}
