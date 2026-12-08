"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type {
  AvatarGender,
  FabricType,
  GarmentColorway,
  GarmentSilhouetteId,
} from "@atelier3d/shared";
import { getFabricPhysicalMaterial } from "@/lib/fabric-textures";
import { buildGarmentGeometries } from "@/lib/garment-geometry";

interface PreviewMeshProps {
  silhouette: GarmentSilhouetteId;
  gender: AvatarGender;
  fabricType: FabricType;
  colorway: GarmentColorway;
}

function TurntableGarment({
  silhouette,
  gender,
  fabricType,
  colorway,
}: PreviewMeshProps) {
  const groupRef = useRef<THREE.Group | null>(null);

  const built = useMemo(
    () => buildGarmentGeometries(silhouette, gender, 0),
    [silhouette, gender]
  );

  useEffect(() => {
    return () => {
      built.parts.forEach((g) => g.dispose());
    };
  }, [built]);

  const material = useMemo(
    () => getFabricPhysicalMaterial(fabricType, colorway),
    [fabricType, colorway]
  );

  // Center garment vertically in the preview viewport
  const yOffset = useMemo(() => {
    const box = new THREE.Box3();
    for (const geo of built.parts) {
      geo.computeBoundingBox();
      if (geo.boundingBox) box.union(geo.boundingBox);
    }
    const center = new THREE.Vector3();
    box.getCenter(center);
    return -center.y;
  }, [built]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.45;
    }
  });

  return (
    <group ref={groupRef} position={[0, yOffset, 0]}>
      {built.parts.map((geo, idx) => (
        <mesh key={idx} geometry={geo} material={material} castShadow receiveShadow />
      ))}
    </group>
  );
}

export function GarmentPreviewCanvas(props: PreviewMeshProps) {
  return (
    <div className="h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 0.15, 1.95], fov: 36 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <color attach="background" args={["#ede9e2"]} />
        <ambientLight intensity={0.45} />
        <directionalLight position={[2.5, 3.5, 3]} intensity={2.2} castShadow />
        <directionalLight position={[-2.5, 2, -2]} intensity={1.1} color="#dce8f8" />
        <Environment resolution={128} environmentIntensity={0.7}>
          <Lightformer
            form="rect"
            intensity={2}
            position={[0, 4, 2]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[5, 5, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.5}
            position={[4, 1, 2]}
            rotation={[0, -Math.PI / 3, 0]}
            scale={[3, 4, 1]}
          />
        </Environment>
        <TurntableGarment {...props} />
        <ContactShadows position={[0, -0.72, 0]} opacity={0.35} scale={2.6} blur={2} />
        <OrbitControls enablePan={false} enableZoom={true} minDistance={1.1} maxDistance={3.2} />
      </Canvas>
    </div>
  );
}
