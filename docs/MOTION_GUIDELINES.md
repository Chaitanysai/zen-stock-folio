# Proposed motion contract

Use CSS, tailwindcss-animate and Radix or Vaul data-state. Preserve native gesture handling. Never install a motion dependency for this scope.

Interaction | Enter / exit in ms | Properties
---|---|---
Hover and focus | 120-150 / 120 | Border or color, focus outline immediate
Button press | 80 / 120 | Small transform, no movement of text layout
Segment selection | 150-180 / reverse | Indicator translate
Popover | 150 / 100 | Opacity and 4px translate
Dialog or sheet | 200-240 / 160 | Opacity, transform from edge for sheet
Quote, total, status | 0 / 0 | Replace actual value immediately

Ease out on entry, ease in on dismissal. Reverse from the current position on interruption. Never delay value changes, Escape, focus restoration or a second action. Disable movement, shimmer and transitions under prefers-reduced-motion. Use static progress text. Avoid bouncing cards, layout animation, ambient loops, staggers, audio and rolling digits. Test fast reversal, repeated open/close, drag cancellation, keyboard, gesture dismissal and reduced motion. Measure layout and rendering before making performance claims.
