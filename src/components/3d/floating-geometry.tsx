"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";
import { THREE_COLORS } from "@/config/three-config";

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

export function FloatingHeroObjects({
  variant = "dashboard",
}: {
  variant?: "dashboard" | "login";
}) {
  const torusRef = useRef<THREE.Mesh>(null);
  const crystalRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (torusRef.current) {
      torusRef.current.rotation.x += delta * 0.18;
      torusRef.current.rotation.y += delta * 0.24;
    }
    if (crystalRef.current) {
      crystalRef.current.rotation.y -= delta * 0.22;
      crystalRef.current.rotation.z = Math.sin(t * 0.5) * 0.18;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.12;
      ringRef.current.rotation.x = Math.PI / 3 + Math.cos(t * 0.4) * 0.1;
    }
  });

  const rightX = variant === "login" ? 3.8 : 4.6;
  const leftX = variant === "login" ? -3.8 : -4.4;

  return (
    <group>
      {/* Right Floating Glass Crystal */}
      <Float speed={1.5} rotationIntensity={0.35} floatIntensity={0.6}>
        <mesh ref={crystalRef} position={[rightX, 1.4, -1.5]} scale={1.1}>
          <icosahedronGeometry args={[1, 1]} />
          <meshPhysicalMaterial
            color={THREE_COLORS.electricBlue}
            emissive={THREE_COLORS.royalBlue}
            emissiveIntensity={0.22}
            roughness={0.12}
            metalness={0.15}
            transmission={0.72}
            thickness={1.2}
            ior={1.45}
            transparent
            opacity={0.78}
          />
        </mesh>
      </Float>

      {/* Left Floating Torus Ring */}
      <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.55}>
        <mesh ref={torusRef} position={[leftX, -1.3, -1.8]} scale={0.95}>
          <torusGeometry args={[1.05, 0.24, 24, 64]} />
          <meshStandardMaterial
            color={THREE_COLORS.auroraPurple}
            emissive={THREE_COLORS.cyanGlow}
            emissiveIntensity={0.18}
            roughness={0.2}
            metalness={0.75}
            transparent
            opacity={0.62}
          />
        </mesh>
      </Float>

      {/* Subtle Outer Titanium Orbital Ring */}
      <Float speed={0.9} rotationIntensity={0.2} floatIntensity={0.35}>
        <mesh ref={ringRef} position={[rightX - 0.5, -1.8, -2.8]} scale={1.25}>
          <torusGeometry args={[1.4, 0.035, 16, 80]} />
          <meshStandardMaterial
            color={THREE_COLORS.titanium}
            emissive={THREE_COLORS.electricBlue}
            emissiveIntensity={0.25}
            metalness={0.85}
            roughness={0.2}
            transparent
            opacity={0.45}
          />
        </mesh>
      </Float>
    </group>
  );
}

