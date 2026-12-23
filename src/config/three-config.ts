export const THREE_COLORS = {
  midnightBlue: "#0f172a",
  royalBlue: "#2d55d6",
  electricBlue: "#3b82f6",
  cyanGlow: "#22d3ee",
  auroraPurple: "#6366f1",
  titanium: "#cbd5e1",
  softWhite: "#f8fafc",
} as const;

export const THREE_PERFORMANCE_CONFIG = {
  dpr: [1, 1.5] as [number, number],
  desktopParticles: 90,
  tabletParticles: 45,
  minDesktopWidth: 768,
  camera: {
    fov: 45,
    near: 0.1,
    far: 50,
    position: [0, 0, 8] as [number, number, number],
  },
} as const;

