# hexchaos

a browser game: corrupt files, solve hex puzzles, embrace chaos.

## how to play

1. open `index.html` in any browser
2. do the **tutorial** to learn hex editing
3. solve **105 puzzles** with limited attempts
4. earn **stars** (3 = perfect run)
5. complete all puzzles to unlock **free roam**
6. hunt for **secrets** hidden in the menu

## puzzles (27 total)

| # | name | goal |
|---|------|------|
| 1 | First Corruption | corrupt exactly 3 bytes |
| 2 | Surgical Strike | corrupt only offsets 0, 5, 10 |
| 3 | Zone Destroyer | corrupt bytes 8-15 (not 16!) |
| 4 | Forensics | find and restore 3 corrupted bytes |
| 5 | Impersonator | change magic bytes to MZ header |
| 6 | Minefield | corrupt 5+ bytes, avoid protected offsets + hidden mines |
| 7 | Precision Repair | restore only specific offsets |
| 8 | Chaos Master | corrupt exactly 8 bytes |
| 9 | Mirror | corrupt first 4 + last 4 bytes |
| 10 | Checksum | every 2nd byte from offset 2 |
| 11 | Diagonal | first byte of each 16-byte row |
| 12 | Phantom | restore 5 pre-corrupted bytes |
| 13 | Wall | solid block of 8 bytes |
| 14 | Scatter | 12 bytes, no two adjacent |
| 15 | Fortress | 6+ bytes, protect start and end |
| 16 | Ghost | change magic to DE AD BE EF |
| 17 | Inverted | corrupt ALL except 8 bytes |
| 18 | Stegano | every 8th byte from offset 4 |
| 19 | Bomb | 16 bytes, only in middle |
| 20 | Echo | bytes 0-3 must equal bytes 4-7 |
| 21 | Lockpick | restore every 5th byte |
| 22 | Genesis | corrupt exactly 1 byte at offset 0 |
| 23 | Omega | 13 bytes in odd positions only |
| 24 | Keymaster | corrupt key byte first, then 4 more |
| 25 | Gold Rush | include gold byte for bonus star |
| 26 | Chain Reaction | use chain byte to auto-corrupt |
| 27 | Field Hospital | heal 3 wounds + corrupt 2 new bytes |

## special bytes

| type | icon | effect |
|------|------|--------|
| Mine | 💣 | invisible, touching = explosion = game over |
| Star Penalty | 💔 | corrupting = -1 star at end |
| Shield | 🛡️ | cannot be corrupted |
| Gold | ✨ | corrupting = +1 star bonus |
| Chain | ⚡ | auto-corrupts neighboring byte |
| Key | 🔑 | must corrupt first to unlock others |
| Fake Mine | 💣 | looks like mine, actually safe |
| Heal | 💚 | restores a wounded byte |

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

- 27 puzzle challenges with star ratings
- 8 special byte types (mines, shields, gold, chain, key, heal...)
- 46 achievements with icons and descriptions
- 12-step tutorial with visual hex examples
- free roam mode (open any file, corrupt it, save, launch)
- manual byte editing (type hex values)
- baby mode (shows offsets, no stars/completion credit)
- dark / light theme
- background music + sound effects
- secret menu (konami code + hidden dots + footer hex)
- admin panel (skip, auto-solve, TAS, godmode, remote)
- update log
- achievement toasts
- localStorage save (progress persists)
- mine proximity glow (orange to dark red)
- screen shake + red flash on mine explosion

## secrets

- click the title logo 5/10/20 times
- find 5 hidden dots in the menu corners
- type "gooby" in hex by clicking the footer
- konami code: up up down down left right left right right left b a b a

## play online

**https://iluxz.github.io/hexchaos/**

## tech

- html + css + js (split files)
- vanilla JS, no frameworks
- Web Audio API for sound effects
- Canvas particle background
- localStorage for save data
