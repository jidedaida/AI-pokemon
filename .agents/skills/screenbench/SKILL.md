---
name: screenbench
description: Multi-screen UI design system enforcement and drift prevention (xintu1314/screenbench). Ensures cohesive design tokens, consistent header/navigation grammar, unified border-radius and spacing scale, and physics-inspired micro-motions across every screen in an application.
---

# ScreenBench Multi-Screen UI Consistency Skill

Reference repository: https://github.com/xintu1314/screenbench
Official studio: https://screenbench.dev/studio/

## Core Anti-Drift Rules Across All Screens
1. **Single Token Source of Truth**: Declare surface, border, ink, accent, radius, and shadow tokens in `:root` so Home, Select, Battle, Explore, Catalog, and Modals never drift into incompatible palettes or radii.
2. **Unified Top Navigation Bar Grammar**: Every sub-screen uses the exact same header height (`44px`), left Back button silhouette, centered primary title, and right status/action slot.
3. **Cohesive Card & Surface Hierarchy**: Use consistent elevation steps (`--surface-base`, `--surface-elevated`, `--surface-glass`, `--border-subtle`) rather than ad-hoc opacity hacks or nested card-in-card stacks.
4. **Springy Micro-Motions Without Bloat**: Tactile active press (`scale(0.97)`), smooth opacity/transform transitions only (`transition-transform`, `transition-colors`, never `transition-all`), with `prefers-reduced-motion` compliance.
5. **Multi-Screen Visual Audit**: Verify every screen in sequence inside the live browser to confirm cohesive rhythm, contrast, and zero clipping at the target logical screen dimensions (`370×550`).
