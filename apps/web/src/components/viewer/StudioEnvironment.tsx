"use client";

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { LIGHTING_PRESETS } from "@/lib/avatar-manifest";
import { useViewerStore } from "@/store/viewer-store";

export function StudioEnvironment() {
  const lightingPreset = useViewerStore((s) => s.lightingPreset);
  const config = LIGHTING_PRESETS[lightingPreset];
  const isDark = lightingPreset === "editorial-contrast";

  return (
    <>
      <color attach="background" args={[config.bgColor]} />
      <fog attach="fog" args={[config.fogColor, 6.5, 16]} />

      {/* Calibrated three-point fashion photography light rig */}
      <ambientLight intensity={config.ambientIntensity} />
      <hemisphereLight
        args={[
          isDark ? "#dce6f5" : "#ffffff",
          isDark ? "#1e1d20" : "#cfc7bc",
          isDark ? 0.35 : 0.65,
        ]}
      />

      {/* Primary Key Softbox (front-right 45 deg) */}
      <directionalLight
        position={[2.8, 4.2, 3.2]}
        intensity={config.keyIntensity}
        color={config.keyColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={2.6}
        shadow-camera-bottom={-0.6}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      />

      {/* Cool Fill Light (front-left) */}
      <directionalLight
        position={[-3.2, 2.6, 2.2]}
        intensity={config.fillIntensity}
        color={config.fillColor}
      />

      {/* Rim / Hair Separation Light (rear-left) */}
      <directionalLight
        position={[-1.4, 3.4, -3.4]}
        intensity={config.rimIntensity}
        color={config.rimColor}
      />

      {/* Local procedural studio HDRI softboxes — zero external network dependency */}
      <Environment resolution={256} environmentIntensity={config.envIntensity}>
        {/* Overhead silk diffuser */}
        <Lightformer
          form="rect"
          intensity={isDark ? 1.8 : 2.2}
          color={config.keyColor}
          position={[0, 5, 0.5]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[5, 5, 1]}
        />
        {/* Large right softbox */}
        <Lightformer
          form="rect"
          intensity={isDark ? 2.4 : 1.9}
          color={config.keyColor}
          position={[4.5, 2.2, 2.5]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[3.2, 4.5, 1]}
        />
        {/* Left bounce fill */}
        <Lightformer
          form="rect"
          intensity={isDark ? 1.0 : 1.35}
          color={config.fillColor}
          position={[-4.5, 1.8, 1.8]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[3.5, 4, 1]}
        />
        {/* Crisp rear rim strip */}
        <Lightformer
          form="ring"
          intensity={isDark ? 2.6 : 1.5}
          color={config.rimColor}
          position={[0, 2.6, -4.5]}
          scale={[3, 3, 1]}
        />
        {/* Subtle studio floor bounce */}
        <Lightformer
          form="circle"
          intensity={isDark ? 0.35 : 0.7}
          color={config.floorColor}
          position={[0, -2, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[8, 8, 1]}
        />
      </Environment>

      {/* Architectural fitting-room floor & subtle circular turntable plinth */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.002, 0]}
        receiveShadow
      >
        <circleGeometry args={[12, 64]} />
        <meshStandardMaterial
          color={config.floorColor}
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Subtle architectural plinth ring marking the 360° turntable */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <ringGeometry args={[0.74, 0.755, 72]} />
        <meshBasicMaterial
          color={isDark ? "#52525b" : "#b8b0a4"}
          transparent
          opacity={0.55}
        />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <ringGeometry args={[1.18, 1.188, 72]} />
        <meshBasicMaterial
          color={isDark ? "#3f3f46" : "#ccc5ba"}
          transparent
          opacity={0.4}
        />
      </mesh>

      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={isDark ? 0.65 : 0.42}
        scale={4.2}
        blur={2.1}
        far={2.6}
        resolution={512}
        color={isDark ? "#000000" : "#3a332b"}
      />
    </>
  );
}
