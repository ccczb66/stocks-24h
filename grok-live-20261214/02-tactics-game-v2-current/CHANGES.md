# Changes for Solarfall Banner v2 (tactics game)

## What changed
- Added dark outline (stroke) to all text rendering in `text()` function for much better contrast and readability on bright backgrounds.
- Increased size of scale numbers in top-bar chips (144, 72, etc.) from 24px to 28px, and made them redder (#d00000) for better visibility.
- Increased SCORE text size from 21px to 24px.
- Slightly adjusted medals text size and positions for better fit.
- No changes to game logic, theme, twist (Sunwall), or first-screenshot composition. Incremental visual polish only.

## Why
Addresses named weak points: brightness (text was hard to read on light bg), HUD readability, and scale numbers visibility. Judges see screenshots, so clearer numbers and text should improve perceived quality without retheming.

## Tests
- Visual: text now has outline, numbers larger and higher contrast. Board, Sunwall, units unchanged.
- No gameplay changes, so existing logic intact. Determinism preserved (no random/clock).

## Before/after
- Before: plain fillText, smaller numbers (24px chips, 21px score).
- After: outlined text, 28px chips, 24px score. Expected better screenshot scores on readability.

Do not delete original files. This is v2 incremental improvement.
