---
name: react-three-fiber
description: React Three Fiber (R3F v9) and Drei (v10) conventions for building interactive 3D React 19 UIs, 3D arcade cabinets, lighting, OrbitControls, Html overlays, and Draco-compressed GLB model viewers.
---

# React Three Fiber (R3F v9 + React 19) Skill

Reference repository: https://github.com/pmndrs/react-three-fiber

## Version Compatibility
- Use `@react-three/fiber@^9` and `@react-three/drei@^10` with `react@^19` and `three`.
- Prefer `CanvasProps` (renamed from `Props` in R3F v9).

## Interactive 3D Cabinet & Scene Guidelines
1. **Canvas Setup**:
   - Configure `<Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0.25, 8.2], fov: 36 }}>`.
   - Use ACES Filmic tone mapping and 3-point lighting (ambient/hemisphere + warm key directional + rim directional + point accent LEDs).
2. **Physical Interactive Controls**:
   - Model arcade buttons, tag slots, coin chutes, and bezels as real Three.js meshes (`<RoundedBox>`, `<Cylinder>`, `<Box>`) with hover cursor feedback (`document.body.style.cursor = 'pointer'`) and springy press animations inside `useFrame`.
   - Wire physical 3D button clicks directly to the app's input bus (`emitArcadeButton`).
3. **Playable Screen & 360° Inspection Modes**:
   - Support an ergonomic **Play Mode** (locked front perspective with subtle pointer parallax and crisp embedded DOM/WebGL screen) and an **Inspect 360° Mode** (`<OrbitControls>` enabled to rotate and zoom around the entire 3D arcade machine).
4. **Local GLB + Draco Models**:
   - Always host Draco decoders locally (`public/draco/`) using `${import.meta.env.BASE_URL}draco/` so GLB decoding never blocks on external CDNs.
   - Dispose geometries, materials, textures, and WebGL contexts cleanly on unmount to stay well within browser WebGL context limits.
