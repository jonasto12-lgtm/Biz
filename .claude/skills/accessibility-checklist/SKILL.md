---
name: accessibility-checklist
description: "WCAG 2.2 AA and Apple HIG rules for this app's UI. Use when building or reviewing any page."
---

# Accessibility checklist

- Visible label on every input; `inputmode="decimal"` for money.
- Flags and score never color-only; text plus icon.
- Results in an `aria-live="polite"` region.
- Contrast 4.5:1 text, 3:1 UI; check light and dark.
- Targets 44x44 px; visible focus ring; logical tab order.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.
- Not-advice notice is real text on every result.
- axe-core scan must show zero violations.
