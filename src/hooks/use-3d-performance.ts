"use client";

import { useEffect, useState } from "react";
import { useMotionPreference } from "@/components/ui/motion-primitives";
import { useWebGLSupport } from "./use-webgl-support";
import { THREE_PERFORMANCE_CONFIG } from "@/config/three-config";

export interface ThreeDPerformanceState {
  canRender3D: boolean;
  isTabVisible: boolean;
  particleCount: number;
  contextLost: boolean;
  setContextLost: (lost: boolean) => void;
}

export function use3DPerformance(): ThreeDPerformanceState {
  const webglSupported = useWebGLSupport();
  const { reducedMotion } = useMotionPreference();
  const [isDesktop, setIsDesktop] = useState(false);
  const [particleCount, setParticleCount] = useState<number>(
    THREE_PERFORMANCE_CONFIG.desktopParticles
  );
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    function updateViewport() {
      const w = window.innerWidth;
      setIsDesktop(w >= THREE_PERFORMANCE_CONFIG.minDesktopWidth);
      setParticleCount(
        w >= 1200
          ? THREE_PERFORMANCE_CONFIG.desktopParticles
          : THREE_PERFORMANCE_CONFIG.tabletParticles
      );
    }
    function handleVisibility() {
      setIsTabVisible(!document.hidden);
    }

    updateViewport();
    handleVisibility();
    window.addEventListener("resize", updateViewport);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("resize", updateViewport);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const canRender3D =
    webglSupported && !reducedMotion && isDesktop && !contextLost;

  return {
    canRender3D,
    isTabVisible,
    particleCount,
    contextLost,
    setContextLost,
  };
}

