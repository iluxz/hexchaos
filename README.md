# hexchaos

a browser game: corrupt files, solve hex puzzles, embrace chaos.

## how to play

1. open `index.html` in any browser
2. do the **tutorial** to learn hex editing
3. solve **8 puzzles** with limited attempts
4. earn **stars** (3 = perfect run)
5. complete all puzzles to unlock **free roam**

## puzzles

| # | name | goal |
|---|------|------|
| 1 | First Corruption | corrupt exactly 3 bytes |
| 2 | Surgical Strike | corrupt only offsets 0, 5, 10 |
| 3 | Zone Destroyer | corrupt bytes 8-15 (not 16!) |
| 4 | Forensics | find and restore 3 corrupted bytes |
| 5 | Impersonator | change magic bytes to MZ header |
| 6 | Minefield | corrupt 5+ bytes, avoid protected offsets |
| 7 | Precision Repair | restore only specific offsets |
| 8 | Chaos Master | corrupt exactly 8 bytes |

## controls

| key | action |
|-----|--------|
| `click` | select byte |
| `double-click` | randomize byte |
| `Enter` | submit / apply byte edit |
| `X` | corrupt selected byte |
| `R` | reset puzzle |
| `← →` | navigate bytes |
| `Escape` | quit |

## features

- 8 puzzle challenges with star ratings
- 12-step tutorial
- free roam mode (open any file, corrupt it)
- manual byte editing (type hex values)
- dark / light theme
- background music + sound effects
- achievement toasts
- localStorage save (progress persists)

## tech

- single HTML file
- vanilla JS + CSS
- Web Audio API for sound effects
- Canvas particle background
