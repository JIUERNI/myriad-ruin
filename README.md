# 繁生千相 · Myriad Ruin

A turn-based narrative roguelike about being the *thing* that whispers to an agent, not the agent itself.

Built for **Game Off 2026** (theme: *SHIFT* — we read it as "修正 / Correction": the system that shifts people into what it needs).

> Playable build: `dist/` (open `index.html` directly, no server needed) — or run `pnpm dev`.

---

## What it is

You are not the protagonist. You are the instinct behind him.

Each month you hold **three action cards**. You spend them on locations and factions to gather money, clues, and flaws in other houses. Everything you do is preparation for one act: **planting a dark card** into someone else's deck, then waiting for it to be drawn.

Nine people are recruitable. Each has **three possible paths**, and each path has **four stages**. You can only walk one path per person, and only after you have that person's card in hand and have assigned them to a faction. Their story is not decoration — it is where the moral cost of "correction" is paid.

### Core loop

1. **Place** — three action cards, a handful of slots, one month.
2. **Read** — face-up cards tell you what a faction did; forecasts tell you what happens if you do nothing.
3. **Plant** — spend sanity and exposure to slip a dark card into a deck, choosing top / middle / bottom depth.
4. **Endure** — end the month, watch pollution climb, watch people you recruited become the cost.

### Design pillars

- **Scarcity over optimization** — three cards are never enough; the game is about what you refuse to do.
- **Partial information** — the system tells you what it is doing, never why.
- **No villain** — every faction is doing the same math you are.

---

## Running it

Requirements: Node 20+ and pnpm (or npm).

```bash
pnpm install
pnpm dev        # dev server
pnpm build      # production build into dist/
pnpm test       # vitest
pnpm lint       # eslint
```

The production build is a single-folder static site. `dist/index.html` works over `file://` as well as over HTTP.

---

## Controls

- Drag a card from the hand into a slot, or click a card then click a slot.
- `End Month` resolves the month and opens the report.
- `Esc` / top-right `Pause` opens the pause menu (save, settings, items, language).
- Language toggle: main menu or pause menu (`中文 / EN`).

---

## Project layout

```
src/
  core/      rules, commands, state (engine; deterministic, testable)
  data/      raw JSON content (cards, factions, events, lineages, tutorial)
  ui/        React screens, adapters, art
  i18n/      zh / en tables + data-layer overlay
public/      images, audio, fonts
scripts/     build-time utilities (font subsetting, file:// smoke check)
tests/       vitest suites
```

The engine is ported 1:1 from the original Godot/GDScript prototype (`Myriad_Ruin`, private), which is why command names and file shapes look the way they do.

---

## AI usage disclosure

This project was built with heavy AI assistance, and we are stating it plainly:

- **Code, data plumbing, i18n, and tests**: written with an AI coding agent (DeepSeek Harness) under human direction; every change was reviewed, built, and playtested.
- **Text**: the opening script, character arcs, and event prose were written by the human author; AI was used for translation drafts (EN) and for consistency passes.
- **Visuals**: character line art and backgrounds are the author's own illustrations. The procedural card faces, seals, and UI chrome are generated in code.
- **Audio**: see `public/audio/README.txt` for provenance of each track.

The game does not call any model at runtime. Everything is offline and deterministic.

---

## Third-party assets

| Asset | Source | License |
|---|---|---|
| Noto Serif SC (`public/fonts`) | Google Fonts | SIL Open Font License 1.1 |
| Audio tracks (`public/audio`) | see `public/audio/README.txt` | per-track, listed there |

All other art and text: © the author, all rights reserved.

---

## License

Code is released under the MIT License (see `LICENSE`).
Game content (text, characters, art, audio) remains © the author; you may read it, fork it for learning, but do not ship it as your own.

---

## 中文简介

你扮演的不是代行者，而是他脑子里的「本能」。

每月三张行动牌，用来换钱、换线索、换别人家里的破绽；一切准备只为了一个动作——**把暗牌塞进别人的牌堆**，然后等它被抽到。九个人物，每人三条支线、每条四折，只有拿到人物卡并派驻之后才能读他的本子。

系统只说自己做了什么，从不说为什么。
