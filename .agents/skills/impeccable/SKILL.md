---
name: impeccable
description: Frontend design critique, audit, and polish framework (pbakaus/impeccable). Steers existing interfaces toward higher visual craft via structured critique, audit (P0-P3), distill, layout, typeset, polish, and harden passes while removing AI slop.
---

# Impeccable Design Craft & Audit Skill

Reference repository: https://github.com/pbakaus/impeccable
Documentation: https://impeccable.style/docs

## Core Steering Moves
- **Distill**: Remove redundant chrome, noisy micro-badges, and decorative clutter so every screen leads with one clear focal point.
- **Typeset**: Establish crisp typographic hierarchy, high-contrast ink on dark and bright surfaces, `tabular-nums` on every live numeric readout (HP, Energy, Coins, Pokedex count), and zero truncated unreadable labels.
- **Layout**: Fix cramped padding, enforce rhythmic spacing (`gap-2` / `gap-2.5` / `p-3`), prevent overlap between overlays (roulettes, banners, modals) and primary visual subjects.
- **Polish**: Upgrade surfaces with refined glass borders, crisp inner specular highlights, consistent icon weights (SVG Lucide icons only — never raw emoji icons), and clean `:focus-visible` states.
- **Harden**: Ensure zero horizontal overflow, clean empty/disabled states, Escape/backdrop modal dismissal, and `prefers-reduced-motion` compliance.

## Audit Severity Scale
- **P0 (Blocking)**: Broken interactions, clipped primary content, unreadable contrast, console errors.
- **P1 (High)**: Inconsistent headers/navigation across screens, awkward overlap, jittery numeric counters.
- **P2 (Medium)**: Visual noise, `transition-all` misuse, uneven spacing, emoji-as-icons.
- **P3 (Polish)**: Specular highlights, refined surface hierarchy, tighter copy.
