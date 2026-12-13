# hexchaos changelog

all notable changes to hexchaos, from genesis to present.

## v1.0.0 - genesis (2026-12-12)

**initial release**
- single-file browser game (html + css + js split)
- hex corruption puzzle engine
- 8 original puzzles with star ratings (1-3 stars)
- 12-step tutorial with visual hex examples
- free roam mode (locked until all puzzles complete)
- dark/light theme toggle
- background music + sound effects (web audio api)
- manual byte editing (type hex values 00-FF)
- double-click to randomize bytes
- keyboard controls (arrows, X, Enter, R, Esc)
- localStorage save system (progress persists)
- achievement toasts
- particle background
- red FF favicon

## v1.1.0 - expansion (2026-12-12)

**puzzle expansion: 8 → 24 puzzles**
- 16 new puzzles with increasing difficulty
- new goal types: mirror, stride, spread, except_range, exactly_range, echo
- new puzzle mechanics:
  - MIRROR: corrupt first N + last N bytes
  - CHECKSUM: every Nth byte pattern
  - DIAGONAL: first byte of each row
  - SCATTER: no two adjacent bytes
  - ECHO: copy pattern between ranges
  - INVERTED: corrupt everything except a range
  - BOMB: count within a specific range
  - GENESIS: corrupt exactly 1 byte
- puzzle grid: 4 columns → 6 columns with scroll

## v1.2.0 - special bytes (2026-12-12)

**special byte system: 8 types**
- 💣 MINE: touch it = explosion = -1 attempt
- 💔 STAR PENALTY: corrupting = -1 star at end
- 🛡️ SHIELD: cannot be corrupted
- ✨ GOLD: corrupting = +1 star bonus
- ⚡ CHAIN: auto-corrupts neighboring byte
- 🔑 KEY: must corrupt first to unlock others
- 💣 FAKE MINE: looks dangerous, actually safe
- 💚 HEAL: restores a random corrupted byte

**new puzzles: 24 → 27**
- KEYMASTER: find and corrupt the key byte first
- GOLD RUSH: include gold byte for bonus star
- CHAIN REACTION: use chain byte strategically
- FIELD HOSPITAL: heal bytes + targeted corruption

**minefield update**
- original MINEFIELD puzzle now has hidden mines + fake mines

## v1.3.0 - meta (2026-12-12)

**achievements menu**
- 20 achievements with icons and descriptions
- scrollable achievement list
- unlock tracking with localStorage
- achievement progress shown on main menu

**admin panel**
- secret konami code: up up down down left right left right right left b a b a
- skip current puzzle
- auto-solve puzzle
- unlock all puzzles + 3 stars
- TAS mode (auto-corrupt to correct value)
- godmode (unlimited attempts)
- remote control (websocket URL for external commands)
- show all byte offsets

**secrets**
- hidden text in main menu (click to reveal)
- two-step secret: text → gooby message → admin panel link

**tutorial visuals**
- hex byte examples with color coding
- ASCII interpretation previews
- star display examples
- offset column explanation

**bugfixes**
- double-click randomize not working (event.detail check)
- achievements menu overflow (added scroll)
- mojibake in comments (double-encoded unicode)
- achievement counter not updating on menu
- konami code detection missing after file split

## v1.4.0 - polish (2026-12-12)

**update log**
- this changelog
- in-game update log screen
- tracks all major changes

**file structure**
- split into index.html + style.css + game.js
- html = skeleton, css = makeup, js = organs

**favicon**
- red FF icon (corrupted byte aesthetic)
