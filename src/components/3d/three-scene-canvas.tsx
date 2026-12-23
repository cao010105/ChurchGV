"use client";

import React, { Component, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { THREE_PERFORMANCE_CONFIG } from "@/config/three-config";
import { EnvironmentLighting } from "./environment-lighting";
import { FloatingParticles } from "./floating-particles";
import { CameraParallaxRig, FloatingHeroObjects } from "./floating-geometry";

interface ThreeSceneCanvasProps {
  variant?: "dashboard" | "login";
  particleCount: number;
  isTabVisible: boolean;
  onContextLost: () => void;
}

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode; onError: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onError: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export function ThreeSceneCanvas({
  variant = "dashboard",
  particleCount,
  isTabVisible,
  onContextLost,
}: ThreeSceneCanvasProps) {
  return (
    <WebGLErrorBoundary onError={onContextLost}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <Canvas
          dpr={THREE_PERFORMANCE_CONFIG.dpr}
          frameloop={isTabVisible ? "always" : "never"}
          camera={{
            fov: THREE_PERFORMANCE_CONFIG.camera.fov,
            near: THREE_PERFORMANCE_CONFIG.camera.near,
            far: THREE_PERFORMANCE_CONFIG.camera.far,
            position: THREE_PERFORMANCE_CONFIG.camera.position,
          }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            canvas.addEventListener(
              "webglcontextlost",
              (e) => {
                e.preventDefault();
                onContextLost();
              },
              false
            );
          }}
        >
          <Suspense fallback={null}>
            <EnvironmentLighting />
            <CameraParallaxRig />
            <FloatingParticles count={particleCount} />
            <FloatingHeroObjects variant={variant} />
          </Suspense>
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}

