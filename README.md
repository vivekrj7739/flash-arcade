# Flash Arcade

Flash Arcade is a responsive collection of free, download-free browser games built with HTML, CSS, and JavaScript.

## Play

Run the site locally from the repository root:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

An internet connection is required only for Google Fonts and the Three.js CDN used by Neon Drive.

## Games

| Game | File | Controls |
| --- | --- | --- |
| Neon Drive | `neon-drive.html` | Arrow keys, A/D, or touch buttons |
| Royal Chess | `chess.html` | Mouse or touch piece movement |
| Neon Snake | `snake.html` | Arrow keys, WASD, or touch buttons |
| Neon 2048 | `2048.html` | Arrow keys or swipe |
| Memory Matrix | `memory.html` | Mouse or touch |
| 20 mini arcade games | `mini-games.html` | Mouse, touch, or keyboard depending on the game |

The mini-arcade includes Reflex Rush, Target Dash, Tic-Tac-Toe, Rock Paper Blast, Math Sprint, Color Clash, Sequence Recall, Micro Mines, High or Low, Odd One Out, Word Shuffle, Type Blitz, Coin Flip Frenzy, Neon Trivia, Pop the Balloons, Number Guess, Pattern Pulse, Count Challenge, True or False, and Ten Seconds.

Each game is self-contained and runs directly in the browser. Best scores for 2048 and Snake are saved in `localStorage`.

## Login demo

`login.html` provides a front-end sign-in and account creation demonstration. It stores demo account details and the current session in browser `localStorage`.

This is a static-site prototype, not production authentication. Never use real passwords or sensitive personal information with this demo.

## Project structure

- `index.html` - homepage and game catalog
- `style.css` - shared desktop and mobile styles
- `game-ui.css` - shared visual theme for every game screen
- `login.html` - static login and registration demo
- `neon-drive.html` - 3D driving game
- `chess.html` - local two-player chess
- `snake.html` - arcade Snake
- `2048.html` - tile-merging puzzle
- `memory.html` - matching-pairs card game
- `mini-games.html` - 20 quick, browser-based mini games

## Deploy to GitHub Pages

1. Push the repository to the `main` branch.
2. Open **Settings → Pages**.
3. Set **Source** to **Deploy from a branch**.
4. Select `main` and `/ (root)`.
5. Open the URL shown by GitHub Pages.

## Notes

- The login flow is intentionally local and educational.
- For production use, replace it with server-side authentication and secure password hashing.
- Add a Privacy Policy and Terms page before collecting real user data or enabling advertising.
