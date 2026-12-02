# recall

A visual memory game for the browser. A shape lights up on the grid for a moment, then you
tap it back from memory. Every level the grid grows (4×4 up to 10×10), the shape gets
bigger and the reveal gets shorter.

**Play:** https://zetatg.github.io/recall/

![recall at level 7: a 7×7 grid with a shape lit up](docs/screenshot.png)

## How it plays

- **Shape mode:** the whole shape lights up at once. Tap its cells in any order.
- **Sequence mode:** cells flash one at a time, Simon-style. Tap them back in the same order. Worth 1.5× points.
- **Daily:** everyone gets the same patterns for the day. When you're out of lives you get a result you can copy and send:
  ```
  recall daily 2026-12-02 · level 9
  🟩🟩🟩🟩🟥🟩🟩🟩🟥🟩🟥
  ```
- One wrong cell loses the round: the missed cells are outlined, then you get a new pattern at the same level. After three lost rounds the game is over.
- Points grow with pattern size and with how fast you answer.
- Shapes are connected blobs (every cell touches another), so they look like shapes you can remember rather than random dots.
- Works with a mouse, touch, or keyboard (arrow keys, Space or Enter). Has sound effects you can mute, and respects your system's reduced-motion setting.
- Best scores are saved in your browser.

## Code

```
docs/game.js    rules: difficulty curve, pattern generation, seeded RNG, scoring (no DOM, testable)
docs/app.js     the page: board, timing, input, sound
docs/index.html
docs/style.css
tests/          node:test tests for game.js
```

No build step and no dependencies. Open `docs/index.html` through any static server, or
use GitHub Pages.

```
npm test        # needs Node 22+
```

## History

The first version, a single HTML page from December 2024, is kept in `original/`. It's untouched, for comparison with the rebuild.

## License

MIT
