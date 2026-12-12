---
name: react-bits
description: React Bits (DavidHDev/react-bits) interactive animated UI components, shaders, and micro-interactions (ShinyText, SpotlightCard, StarBorder, GlareHover, MetallicPaint, FluidGlass) for TypeScript + Tailwind React apps.
---

# React Bits Skill

Reference repository: https://github.com/DavidHDev/react-bits
Documentation & registry: https://reactbits.dev

## Installing Components via Registry
Add the registry to `components.json` or install individual TS + Tailwind components with:
```bash
npx shadcn@latest add @react-bits/<ComponentName>-TS-TW
```

## Core Visual Patterns Used in This Project
1. **ShinyText**: Linear metallic specular sweep across display typography (`background-clip: text`, GPU-friendly `background-position` animation with `prefers-reduced-motion` support).
2. **SpotlightCard / SpotlightDock**: Pointer-tracked radial specular sheen following cursor coordinates (`--spot-x`, `--spot-y`) over dark anodized hardware surfaces without layout thrashing.
3. **StarBorder / Arcade Rim Glow**: Rotating conic/radial perimeter glint accentuating active interactive surfaces (such as arcade control decks and 6★ Superstar showcases).
4. **Fluid Glass & Metallic Reflections (Three.js / R3F)**: Pair physical clearcoat plastics (`clearcoat: 1.0`, `clearcoatRoughness: 0.06`), brushed anodized aluminum (`metalness: 0.85`, `roughness: 0.24`), and studio `<Environment>` `<Lightformer>` softboxes so 3D hardware shells catch crisp real-time reflections.
