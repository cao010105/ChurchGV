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

/**
 * 3D Sacred Luminous Cross (Thánh Giá 3D bằng kính pha lê phát sáng dịu).
 */
function FloatingCross3D({ position }: { position: [number, number, number] }) {
  const crossRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (crossRef.current) {
      crossRef.current.rotation.y += delta * 0.25;
      crossRef.current.rotation.z = Math.sin(t * 0.6) * 0.08;
    }
  });

  return (
    <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.55}>
      <group ref={crossRef} position={position} scale={0.95}>
        {/* Vertical Beam */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.32, 2.25, 0.24]} />
          <meshPhysicalMaterial
            color={THREE_COLORS.electricBlue}
            emissive={THREE_COLORS.cyanGlow}
            emissiveIntensity={0.24}
            roughness={0.12}
            metalness={0.2}
            transmission={0.65}
            thickness={1.0}
            ior={1.45}
            transparent
            opacity={0.82}
          />
        </mesh>

        {/* Horizontal Crossbar */}
        <mesh position={[0, 0.38, 0]}>
          <boxGeometry args={[1.48, 0.32, 0.24]} />
          <meshPhysicalMaterial
            color={THREE_COLORS.electricBlue}
            emissive={THREE_COLORS.cyanGlow}
            emissiveIntensity={0.24}
            roughness={0.12}
            metalness={0.2}
            transmission={0.65}
            thickness={1.0}
            ior={1.45}
            transparent
            opacity={0.82}
          />
        </mesh>

        {/* Subtle Inner Core Highlight */}
        <mesh position={[0, 0.38, 0.01]}>
          <boxGeometry args={[0.14, 0.14, 0.28]} />
          <meshStandardMaterial
            color="#facc15"
            emissive="#f59e0b"
            emissiveIntensity={0.55}
            metalness={0.85}
            roughness={0.2}
            transparent
            opacity={0.85}
          />
        </mesh>
      </group>
    </Float>
  );
}

/**
 * 3D Open Holy Bible (Sách Kinh Thánh mở 3D với bìa xanh đậm, trang trắng & dây đánh dấu vàng).
 */
function FloatingBible3D({ position }: { position: [number, number, number] }) {
  const bookRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (bookRef.current) {
      bookRef.current.rotation.y += delta * 0.2;
      bookRef.current.rotation.x = 0.38 + Math.sin(t * 0.5) * 0.08;
      bookRef.current.rotation.z = Math.cos(t * 0.45) * 0.06;
    }
  });

  return (
    <Float speed={1.2} rotationIntensity={0.22} floatIntensity={0.5}>
      <group ref={bookRef} position={position} scale={0.92}>
        {/* Spine */}
        <mesh position={[0, -0.08, 0]}>
          <boxGeometry args={[0.18, 0.08, 1.55]} />
          <meshStandardMaterial
            color="#1e3a8a"
            emissive={THREE_COLORS.royalBlue}
            emissiveIntensity={0.25}
            metalness={0.55}
            roughness={0.3}
          />
        </mesh>

        {/* Left Cover */}
        <mesh position={[-0.56, 0.04, 0]} rotation={[0, 0, -0.22]}>
          <boxGeometry args={[1.08, 0.06, 1.55]} />
          <meshStandardMaterial
            color="#1e3a8a"
            emissive={THREE_COLORS.royalBlue}
            emissiveIntensity={0.22}
            metalness={0.5}
            roughness={0.32}
            transparent
            opacity={0.9}
          />
        </mesh>

        {/* Right Cover */}
        <mesh position={[0.56, 0.04, 0]} rotation={[0, 0, 0.22]}>
          <boxGeometry args={[1.08, 0.06, 1.55]} />
          <meshStandardMaterial
            color="#1e3a8a"
            emissive={THREE_COLORS.royalBlue}
            emissiveIntensity={0.22}
            metalness={0.5}
            roughness={0.32}
            transparent
            opacity={0.9}
          />
        </mesh>

        {/* Left Pages */}
        <mesh position={[-0.52, 0.12, 0]} rotation={[0, 0, -0.18]}>
          <boxGeometry args={[0.96, 0.11, 1.42]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive="#e0f2fe"
            emissiveIntensity={0.18}
            roughness={0.55}
            metalness={0.05}
          />
        </mesh>

        {/* Right Pages */}
        <mesh position={[0.52, 0.12, 0]} rotation={[0, 0, 0.18]}>
          <boxGeometry args={[0.96, 0.11, 1.42]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive="#e0f2fe"
            emissiveIntensity={0.18}
            roughness={0.55}
            metalness={0.05}
          />
        </mesh>

        {/* Golden Bookmark Ribbon */}
        <mesh position={[0.04, 0.05, 0.65]} rotation={[0.25, 0, 0]}>
          <boxGeometry args={[0.08, 0.02, 0.65]} />
          <meshStandardMaterial
            color="#facc15"
            emissive="#f59e0b"
            emissiveIntensity={0.45}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
      </group>
    </Float>
  );
}

export function FloatingHeroObjects({
  variant = "dashboard",
}: {
  variant?: "dashboard" | "login";
}) {
  const rightX = variant === "login" ? 3.8 : 4.5;
  const leftX = variant === "login" ? -3.8 : -4.4;

  return (
    <group>
      <FloatingCross3D position={[rightX, 1.25, -1.6]} />
      <FloatingBible3D position={[leftX, -1.2, -1.8]} />
    </group>
  );
}
