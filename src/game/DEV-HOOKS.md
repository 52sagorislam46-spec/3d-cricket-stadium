# Cricket game development hooks

- `window.__cricket.state()` returns a plain snapshot of the current match.
- `window.__cricket.start()` starts a fresh 12-ball innings.
- `window.__cricket.shot(-1 | 0 | 1)` queues a left, straight, or right shot.
- `window.__cricket.sim(seconds)` advances the pure game simulation in fixed 1/60-second steps, up to 120 seconds.
- Hooks exist only in development builds; the playable controls remain available in production.