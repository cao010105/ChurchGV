"use client";

import React from "react";
import dynamic from "next/dynamic";
import { use3DPerformance } from "@/hooks/use-3d-performance";

const ThreeSceneCanvas = dynamic(
  () => import("./three-scene-canvas").then((m) => m.ThreeSceneCanvas),
  { ssr: false }
);

/**
 * Reusable R3F + Three.js Immersive 3D Background with automatic WebGL,
 * reduced-motion, mobile, and context-loss fallback.
 */
export function ImmersiveBackground({
  variant = "dashboard",
}: {
  variant?: "dashboard" | "login";
}) {
  const { canRender3D, isTabVisible, particleCount, setContextLost } =
    use3DPerformance();

  if (!canRender3D) {
    return null;
  }

  return (
    <ThreeSceneCanvas
      variant={variant}
      particleCount={particleCount}
      isTabVisible={isTabVisible}
      onContextLost={() => setContextLost(true)}
    />
  );
}

