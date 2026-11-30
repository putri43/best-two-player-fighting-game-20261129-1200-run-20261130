[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/putri43/best-two-player-fighting-game-20261129-1200-run-20261130/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/putri43/best-two-player-fighting-game-20261129-1200-run-20261130/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Duel Jembatan Bara — Ember Bridge Duel (v2)

A complete two-player fighting game for the
[best two-player fighting game](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
bounty on make.fun. Two fighters duel on a burning rope bridge over a lava
gorge. Every heavy blow shakes planks loose, and the bridge narrows every
round — the final round is fought on the last three planks.

v2 is a close-up rebuild: fighters are nearly twice as tall on screen, the
stage is denser, and the fighting has real depth — a super meter with a
character-specific special move, a combo counter, and air attacks.

- **P1 BARA** — Ember Brawler, red-orange. Special: **Furnace Uppercut**
  (launcher). **P2 SENA** — Storm Dancer, teal-blue. Special: **Storm
  Cyclone** (lunging spin, knocks down).
- **Moves:** fast short jab, slow long heavy, low sweep that beats a standing
  block, air jab and air slam — plus block, dash and jump. Best of 3 rounds,
  60 seconds a round. Hits build the super meter; a full meter fires the
  special (T for P1, L for P2).
- **Feel:** hit-stop, screen shake, hit sparks, star bursts on specials,
  block flash, KO slow-mo, combo counter, and synthesised WebAudio sound
  effects. No audio or image files: all art is procedural canvas drawing,
  all sound is synthesised.
- **Modes:** VS CPU, local 2 players, and an AI-vs-AI demo. The AI fires its
  special on a full meter, anti-airs jumping foes, and punishes whiffed swings.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

| | P1 — Bara | P2 — Sena |
|---|---|---|
| Move | A / D | Left / Right |
| Jump | W | Up |
| Block (hold) | S | Down |
| Jab | F | , |
| Heavy | G | . |
| Sweep | H | / |
| Special (full meter) | T | L |
| Dash | double-tap A / D | double-tap Left / Right |

Click a button on the title screen or press 1 (VS CPU), 2 (2 players),
3 (demo). R rematches, Esc returns to the title.

## Layout

- `game/` — the playable game, static files only: `index.html` plus
  `src/` (one clear job per file: `config`, `random`, `fighter`, `combat`,
  `stage`, `render`, `ai`, `input`, `audio`, `main`).
- `screenshots/` — 4 real renders of the game (title, mid-fight super move,
  K.O., winner).
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
