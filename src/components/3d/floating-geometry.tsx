"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Smooth damped camera parallax following pointer gently without disorienting users.
 */
export function CameraParallaxRig() {
  useFrame((state) => {
    const targetX = state.pointer.x * 0.45;
    const targetY = state.pointer.y * 0.3;
    state.camera.position.x = THREE.MathUtils.lerp(
      state.camera.position.x,
      targetX,
      0.04
    );
    state.camera.position.y = THREE.MathUtils.lerp(
      state.camera.position.y,
      targetY,
      0.04
    );
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

export function FloatingHeroObjects() {
  return null;
}
