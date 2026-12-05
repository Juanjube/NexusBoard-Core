---
name: NexusBoard Deep Focus
colors:
  surface: '#0b1326'
  surface-dim: '#0b1326'
  surface-bright: '#31394d'
  surface-container-lowest: '#060e20'
  surface-container-low: '#131b2e'
  surface-container: '#171f33'
  surface-container-high: '#222a3d'
  surface-container-highest: '#2d3449'
  on-surface: '#dae2fd'
  on-surface-variant: '#c7c4d7'
  inverse-surface: '#dae2fd'
  inverse-on-surface: '#283044'
  outline: '#908fa0'
  outline-variant: '#464554'
  surface-tint: '#c0c1ff'
  primary: '#c0c1ff'
  on-primary: '#1000a9'
  primary-container: '#8083ff'
  on-primary-container: '#0d0096'
  inverse-primary: '#494bd6'
  secondary: '#bdc2ff'
  on-secondary: '#131e8c'
  secondary-container: '#2f3aa3'
  on-secondary-container: '#a8afff'
  tertiary: '#4edea3'
  on-tertiary: '#003824'
  tertiary-container: '#00885d'
  on-tertiary-container: '#000703'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e1e0ff'
  primary-fixed-dim: '#c0c1ff'
  on-primary-fixed: '#07006c'
  on-primary-fixed-variant: '#2f2ebe'
  secondary-fixed: '#e0e0ff'
  secondary-fixed-dim: '#bdc2ff'
  on-secondary-fixed: '#000767'
  on-secondary-fixed-variant: '#2f3aa3'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#0b1326'
  on-background: '#dae2fd'
  surface-variant: '#2d3449'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.015em
  title-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: -0.005em
  body-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.03em
  code-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-compact: 0.5rem
  margin: 1.5rem
  margin-mobile: 0.75rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1.25rem
  space-xl: 2rem
---

## Brand & Style

This design system embodies the high-density focus state of modern knowledge engineering, spatial computing, and collaborative design. Tailored for engineers, visual thinkers, system architects, and creative directors, it projects an aura of extreme precision, spatial depth, and frictionless workflow.

### Aesthetic Persona
- **Cognitive Immersion:** The interface eliminates visual pollution. Deep slate surfaces absorb extraneous visual noise, prioritizing canvas content while keeping complex toolsets instantly accessible.
- **Instrument-Grade Precision:** Tactical, sharp, and confident. Elements feature crisp hairline borders, micron-level alignments, and subtle luminous feedback rather than heavy skeuomorphic ornamentation.
- **Electric Energy:** While the ambient canvas remains serene and dark, intentional electric violet (#6366F1) and cyan/mint (#10B981) micro-glows communicate operational status, live cursor presences, active nodes, and data flow.

### Design Language: Luminous Glass-Precision
A tailored union of dark-mode structural utility and elevated glassmorphism. Surfaces use semi-translucent frosted slates (`rgba(30, 41, 59, 0.75)` with 16px to 24px backdrop blurs), paired with subtle gradient hairlines and localized neon aura drop-shadows on focused interactive objects.

## Colors

The palette leverages a deep spectral distribution tuned for prolonged dark-room and desktop productivity without eye strain.

### Palette Architecture
- **Primary Canvas (`#0F172A`):** The infinite baseline substrate. Clean, deep dark blue-slate with zero chromatic mud.
- **Structural Surfaces (`#1E293B`, `#334155`):** Used for docked panels, sidebars, context sheets, and spatial nodes. When floating, these surfaces receive 70–85% alpha treatment paired with backdrop blurs.
- **Primary Accent (`#6366F1`):** Electric Indigo/Violet. Governs active selection loops, primary actions, focused strokes, and primary system states.
- **Secondary Ambient Aura (`#818CF8`):** Radiant violet highlight used for outer glow filters, interactive hover rings, and connector node energy paths.
- **Tertiary Accent (`#10B981`):** Vivid Mint Green. Dedicated to live peer collaboration states, presence pings, active execution runs, success conditions, and branch merges.
- **Functional Border Tokens:** Hairline boundary values utilize translucent slates (`rgba(148, 163, 184, 0.12)` default, stepping to `rgba(99, 102, 241, 0.45)` upon hover or focus).

## Typography

The typographic hierarchy balances structural geometric personality (**Plus Jakarta Sans**) at the display and structural landmark level with surgical readability (**Inter**) for dense workspace labels, property sheets, and canvas node copy.

### Usage Principles
- **Plus Jakarta Sans:** Reserved for high-level module titles, canvas zoom titles, modal banners, and view transitions. Its tightened geometric curves provide high design authority without sacrificing desktop compactness.
- **Inter:** Drives all production body contexts, coordinate labels, inspector fields, multiplayer tooltips, and data grids. Inter's optical neutrality guarantees zero distraction during multi-hour canvas manipulation.
- **Tabular Figures:** Always configure `font-feature-settings: "tnum"` for numeric inspector inputs, cursor coordinates, and telemetry badges to avoid jitter during real-time multiplayer updates.

## Layout & Spacing

This design system uses a flexible, app-shell architecture optimized for an infinite spatial canvas surrounded by anchored and floating control surfaces.

### Spatial Grid System
- **Desktop Application Shell:** Non-grid viewport shell with dock zones (Top toolbar: 48px fixed height; Side inspector: 280px to 360px collapsible width; Floating bottom dock: detached 56px height floating island).
- **Inspector & Modal Grids:** Inside contextual dialogs and property panels, a strict 8-point layout rhythm governs spatial rhythm, down to 4px subdivisions for micro-controls and property scrubbers.
- **Canvas Nodes & Connectors:** Snap intervals follow a 8x8px spatial virtual grid. Connector nodes utilize equidistant bezier routing with minimum clearance margins equal to `space-md` (0.75rem).

### Breakpoint Adaptation
- **Desktop (>1280px):** Full dual-dock configuration with floating tool islands and persistent properties panel.
- **Tablet (768px - 1279px):** Inspector slides into an overlay drawer; primary bottom tool dock anchors to the bottom edge.
- **Mobile (<767px):** Single-tier bottom sheet navigation; canvas gestures dominate, inspector collapsed into a bottom card drawer.

## Elevation & Depth

Visual hierarchy uses a dark spatial stacking model driven by ambient backlight illumination, translucent acrylic tiers, and frosted dispersion.

### Surface Tiers
- **Canvas (Level 0):** Pure `#0F172A`. Deep, non-reflective base plane with optional micro-dot grid pattern (`rgba(148, 163, 184, 0.08)` spaced at 24px intervals).
- **Sub-Panels & Structural Groups (Level 1):** Solid `#1E293B` or semi-opaque `rgba(30, 41, 59, 0.8)` with hairline borders `rgba(148, 163, 184, 0.1)`. No external shadow.
- **Floating Docks & Hovering Cards (Level 2):** Frosted glass surface using `rgba(30, 41, 59, 0.72)` combined with `backdrop-filter: blur(20px) saturate(180%)`. Shadow: `0 8px 32px -4px rgba(2, 6, 23, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.08)`.
- **Active Selections & Connector Anchors (Level 3):** Level 2 surface overlaid with an electric aura. Border shifts to `#6366F1`. Shadow: `0 0 20px -2px rgba(99, 102, 241, 0.35), 0 12px 40px -8px rgba(2, 6, 23, 0.7)`.
- **Peer Multiplayer Cursors & Live Nodes:** Elevated directly on the Z-index with zero backdrop blur, featuring a crisp outer glow: `filter: drop-shadow(0 2px 8px rgba(16, 185, 129, 0.4))`.

## Shapes

The design uses balanced, modern geometric rounding to soften technical density while maintaining a structured, architectural feel.

### Corner Radius System
- **Standard UI Elements (`0.5rem` / 8px):** Buttons, segmented controls, input fields, dropdown menus, and canvas card nodes.
- **Large Floating Containers (`1rem` / 16px):** Floating tool docks, inspector windows, contextual menus, and modal dialogs.
- **Pills (`9999px`):** Multi-user presence badges, live status tags, tool selector segments, and port connector snaps.
- **Connectors & Ports:** Perfectly circular snap pins (`w-3 h-3`, radius: 50%) centered along spatial node borders with a 2px inner core.

## Components

### Buttons
- **Primary Action:** Solid electric violet fill (`#6366F1`) with white label. Subtle inset top highlight `inset 0 1px 0 rgba(255, 255, 255, 0.2)`. On hover: background `#4F46E5`, shadow `0 0 16px rgba(99, 102, 241, 0.4)`.
- **Secondary Glass:** `rgba(51, 65, 85, 0.6)` background with `1px solid rgba(148, 163, 184, 0.15)`. On hover: `rgba(71, 85, 105, 0.8)` with crisp border tint.
- **Icon Tool Buttons:** 36x36px square with 8px radius. Ghost background (`transparent`), shifting to `rgba(255, 255, 255, 0.08)` on hover and `rgba(99, 102, 241, 0.2)` with `#818CF8` icon color when selected.

### Input Fields & Property Scrubbers
- Dark recessed container (`rgba(15, 23, 42, 0.6)`) with `1px solid rgba(51, 65, 85, 0.8)`. Height 32px for compact desktop density.
- Focus state: border shifts immediately to `#6366F1` with an ambient glow ring `0 0 0 3px rgba(99, 102, 241, 0.2)`.
- Numeric property inputs show a subtle label prefix (e.g., `X`, `Y`, `W`, `H`) in `#94A3B8` with scrub cursor indicators on hover.

### Glassmorphic Floating Tool Dock
- Floating island centered at the bottom canvas margin.
- Background: `rgba(30, 41, 59, 0.75)` with `backdrop-filter: blur(24px)`.
- Hairline border: `1px solid rgba(255, 255, 255, 0.1)`.
- Inner division: 1px vertical slate dividers (`rgba(148, 163, 184, 0.12)`) separating navigation, primitive creation, and collaboration controls.

### Cards & Spatial Nodes
- Constructed with `#1E293B` at 85% opacity, `1rem` corner rounding, and `1px solid rgba(148, 163, 184, 0.12)`.
- Header houses card title, status indicator, and context action menu.
- Selection indicator: Node perimeter gains an uninterrupted 1.5px `#6366F1` stroke flanked by an external `0 0 18px rgba(99, 102, 241, 0.25)` illumination.

### Multiplayer Badges & Cursors
- **Presence Avatars:** Overlapping 28px circular pills with 2px borders keyed to the canvas surface color (`#0F172A`). Active users display an energized status ring in vivid mint green (`#10B981`).
- **Live User Cursor:** Vector arrow tinted with user-allocated palette (defaulting to `#10B981` or `#818CF8`), accompanied by an attached high-contrast name capsule styled in `label-sm` with a translucent dark backdrop.

### Luminous Connector Nodes & Lines
- Path connectors render via anti-aliased SVG bezier curves (`stroke-width: 2px`).
- Default path color: `#334155`.
- Active/selected state: `#818CF8` with localized laser-glow filter and animated dash progression during active data transmission.
- Termination pins: 10px circular ports with centered 4px mint `#10B981` cores that expand on snap-target detection.

### Checkboxes, Radios & Switches
- **Checkboxes & Radios:** Hairline container `rgba(148, 163, 184, 0.25)` on `#0F172A`. Checked: `#6366F1` fill with sharp white check glyph or bullet.
- **Toggle Switches:** Recessed track (`28x16px`) in `#1E293B`. Thumb transitions horizontally with spring tension; enabled state floods track with `#6366F1` and adds a subtle 8px localized blur glow.