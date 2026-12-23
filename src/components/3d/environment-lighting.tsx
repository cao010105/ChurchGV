"use client";

import React from "react";
import { THREE_COLORS } from "@/config/three-config";

export function EnvironmentLighting() {
  return (
    <>
      <ambientLight intensity={0.65} color={THREE_COLORS.softWhite} />
      <directionalLight
        position={[6, 8, 6]}
        intensity={1.3}
        color={THREE_COLORS.softWhite}
      />
      <pointLight
        position={[-5, 3, 4]}
        intensity={18}
        distance={20}
        color={THREE_COLORS.electricBlue}
      />
      <pointLight
        position={[5, -3, 3]}
        intensity={14}
        distance={18}
        color={THREE_COLORS.cyanGlow}
      />
      <pointLight
        position={[0, 5, -4]}
        intensity={12}
        distance={18}
        color={THREE_COLORS.auroraPurple}
      />
    </>
  );
}

