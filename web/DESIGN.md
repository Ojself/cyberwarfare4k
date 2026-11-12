---
name: CyberhackerWarfare4000
description: Terminal shell for a multiplayer hacker RPG, green phosphor on black
colors:
  bg: "#040805"
  surface: "#08110a"
  surface-raised: "#0c1a0f"
  line: "#1f5f2c"
  line-strong: "#2f8a43"
  phosphor: "#39ff6a"
  fg: "#c4f5cf"
  fg-dim: "#6fcf86"
  fg-faint: "#4a9a5e"
  on-phosphor: "#031006"
  warn: "#ffd84a"
  danger: "#ff5c5c"
  danger-ground: "#2a0b0b"
  info: "#6fd8ff"
typography:
  display:
    fontFamily: "VT323, JetBrains Mono, monospace"
    fontSize: "2rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.02em"
  body:
    fontFamily: "JetBrains Mono, ui-monospace, Menlo, monospace"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "JetBrains Mono, ui-monospace, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  input:
    fontFamily: "JetBrains Mono, ui-monospace, Menlo, monospace"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  heading:
    fontFamily: "JetBrains Mono, ui-monospace, Menlo, monospace"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.2
rounded:
  sm: "2px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
components:
  button-primary:
    backgroundColor: "{colors.phosphor}"
    textColor: "{colors.on-phosphor}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "44px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.phosphor}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "44px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.danger}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "44px"
  button-disabled:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg-faint}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
    height: "44px"
  count-badge:
    backgroundColor: "{colors.warn}"
    textColor: "{colors.on-phosphor}"
    rounded: "{rounded.sm}"
  nav-item-active:
    backgroundColor: "{colors.phosphor}"
    textColor: "{colors.on-phosphor}"
---

# Design System: CyberhackerWarfare4000

## Overview

A working game screen dressed as a shell session. The world lends four things: a monospace voice, a phosphor-on-black palette, terminal density, and one signature move — **everything reads as the output of a command**. Panel headings are commands (`> targets --city=oslo`), action results are output lines (`> You hacked…` / `ERR Insufficient battery`), gauges are ASCII (`FW [█████░░░] 62%`), navigation is a directory listing (`home/ crime/ city/`). Navigation, forms, tables and buttons stay standard web controls; the terminal never becomes a costume that hides an affordance (no fake prompt input for navigation, no function-key bars).

Dark is chosen from the use scene, not the category: players check in at night, on phones, in short bursts, and the owner picked the Terminal direction. Mobile-first, laid out for laptops too.

## Colors

### Primary
- **Phosphor** is the single loud colour: the primary button fill, the active nav item, the prompt `>`, the block cursor, ok output lines and healthy gauges. If more than one or two things per screen are phosphor-filled, the screen is shouting.

### Secondary
- **Warn amber** marks player names (`.who`), unread count badges, the focus ring, titles like "Playground Bully", and gauges at or under 50%.
- **Danger red** marks error output, attacks against you, deaths, destructive buttons and gauges at or under 25%.
- **Info cyan** is reserved for presence ("came online").

### Neutral
- The text ramp is green-tinted, never grey: **fg** for body and values, **fg-dim** for labels and secondary copy, **fg-faint** for timestamps, hints and decoration. All three pass AA (≥ 4.5:1) on the background.
- **bg / surface / surface-raised** step up from near-black for inputs and hover rows. **line** draws the dashed rules; **line-strong** is hover and scrollbar thumb.

**The One Glow Rule.** Phosphor fill is for the one thing you should press or the place you are. Everything else is text.

**The Tinted Ramp Rule.** Secondary text is a dimmer green, never a grey.

## Typography

- **JetBrains Mono** (via `next/font`) carries everything: tall x-height and open shapes keep 14–15px monospace readable on phones. Ligatures off, tabular numerals on, so countdowns and money never jitter.
- **VT323** is the display voice only: the `h1` page title (`~/home`) and the rail wordmark. It never sets body copy or anything below 28px.
- Body is 15px; the floor is 14px (labels, badges, status bar on mobile). Inputs are 16px so iOS doesn't zoom on focus.

### Hierarchy
- Display: VT323, 2rem, phosphor. One per page.
- Panel heading: body size, weight 400, fg-dim with a phosphor `> ` prefix. Hierarchy comes from the prompt, not from size.
- Labels: 14px fg-dim with a trailing `:` (`status: [ONLINE]`).

**The Floor Rule.** Nothing renders under 14px.

## Layout

- **Mobile (< 900px):** sticky status bar on top (prompt + ₿, FW gauge + battery, rank + title, season countdown), the event strip under it (newest line only, expandable), then the page. A fixed five-item bottom tab bar (60px tall + safe-area inset) holds Home, Crime, City, Inbox, More.
- **≥ 900px:** a 240px left rail with the wordmark and the same five items as a vertical listing; status bar and event strip span the content column.
- **≥ 1200px:** the event feed moves into a 320px right column, always expanded.
- Content column caps at 72rem. 16px gutter on phones, 24px on desktop. Spacing scale is 4/8/12/16/24/32.
- Tables reflow at a container width of 560px: each row becomes a record with the primary cell leading and the rest as `label: value` pairs, so no table ever scrolls sideways.

**The No Sideways Rule.** At 375px the page never scrolls horizontally.

## Elevation & Depth

Flat. Depth is expressed with dashed `line` rules and the bg → surface → surface-raised step, never with shadows. The only glow is the primary button hover (an offset, blurred phosphor shadow at 35%).

## Shapes

Square corners with a 2px radius on buttons, inputs and badges. Rules are 1px dashed. Brackets are a shape: ghost buttons and status badges are wrapped in `[` `]`, drawn with CSS that has empty alt text so screen readers skip them.

## Components

### Buttons
Every button is at least 44×44px, uppercase, bold. **Primary** is a phosphor fill with dark text. **Ghost** is a phosphor outline with faint brackets (`[ CRIME ]`). **Danger** is a red outline. Disabled and pending buttons go to surface fill with faint text; pending shows the blinking block cursor after the label. `ActionButton` and `ActionForm` wrap a Server Action, disable while pending and print the `ActionResult` under the button as an output line.

### Output lines
`ActionResultLine`: ok is phosphor with a `>` prefix; errors are red with a bold `ERR` prefix. They type in with a 280ms left-to-right clip reveal and are announced through `role="status"`.

### Cards / Containers
There are no cards. `Panel` is a dashed top rule, a command heading, and an optional right-aligned aside (a badge or count). Never nest panels.

### Inputs / Fields
`Field` wraps a label around its control (label above, hint or error below). Controls are 44px tall, surface fill, a line border that turns phosphor with a 1px ring on focus, red on `aria-invalid`. Selects use a drawn phosphor chevron.

### Navigation
A directory listing: lowercase names with a faint trailing `/`. The mobile tab bar marks the active item with phosphor text and a 2px phosphor top bar; the rail marks it with a full phosphor row and a `> ` prompt. The Inbox item carries an amber count badge for unread messages and notifications. `Tabs` follows the same pattern for sub-pages: `*` and a phosphor underline on the active tab.

### Meter
An ASCII gauge, `LABEL [████░░░░] 50%`, exposed as `role="meter"`. It is phosphor above 50%, amber at or under 50%, red at or under 25%.

### Countdown
Shows `mm:ss`, `hh:mm:ss` or `Nd hh:mm:ss` with tabular numerals. It ticks on the client toward a timestamp the server provides and never computes game rules. It renders `--:--` until hydrated.

### Event feed
`tail -f events.log`: `[HH:MM]` faint timestamp then the line, newest first, capped at 50. Colours: attacks are bold red, deaths red, messages amber, presence cyan, notifications fg. A new line flashes surface-raised for 900ms.

## Do's and Don'ts

### Do:
- **Do** title every panel with the command that would print it.
- **Do** keep money, timers and gauges in tabular numerals.
- **Do** pass timestamps from the server and let `Countdown` only tick.
- **Do** put player names in amber (`.who`) wherever they appear in text.

### Don't:
- **Don't** add drop shadows, gradients, glass, or rounded cards.
- **Don't** use grey text; use the green ramp.
- **Don't** use VT323 for anything but the page title and wordmark.
- **Don't** let a table or long name push the page sideways at 375px.
- **Don't** use emoji or unicode pictograms as icons; navigation is text.
