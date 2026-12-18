# Flash Arcade

Flash Arcade is a responsive, static browser arcade built with vanilla HTML, CSS, and JavaScript. No build step or npm install is required. Games, player profiles, personal bests, recent plays, and sound preferences are stored locally in the browser.

## Run the arcade

Open `index.html` in a modern browser, or serve this folder with any static web server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`. An internet connection is needed for Google Fonts, Three.js (Neon Drive), and chess.js (Royal Chess).

## Games

| Game | Page | Controls |
| --- | --- | --- |
| Neon Drive | `games/neon-drive.html` | Arrow keys / A-D or on-screen controls |
| Royal Chess | `games/chess.html` | Mouse or touch |
| Neon Snake | `games/snake.html` | Arrow keys / WASD, swipe, or directional pad |
| Neon 2048 | `games/2048.html` | Arrow keys or swipe |
| Memory Matrix | `games/memory.html` | Mouse or touch |
| Mini arcade | `games/mini-games.html?game=<id>` | Mouse, touch, or keyboard |

The mini arcade has 20 games: Reflex Rush, Target Dash, Quick Tic-Tac-Toe, Rock Paper Blast, Math Sprint, Color Clash, Sequence Recall, Micro Mines, High or Low, Odd One Out, Word Shuffle, Type Blitz, Coin Flip Frenzy, Neon Trivia, Pop the Balloons, Number Guess, Pattern Pulse, Count Challenge, True or False, and Ten Seconds.

## Player profiles and saved data

Use **Player Settings** from the lobby to create or switch local profiles. Each profile has a name, avatar, and color. The lobby shows recently played games and personal best scores. Game records are kept per profile; the global mute preference is shared across profiles. Nothing is sent to a server.

Browser storage is not encrypted or synced. Clearing site data removes profiles and scores. The profile feature is not authentication and should not be used to store sensitive information.

## Project layout

```text
flash-arcade/
├── index.html
├── login.html
├── README.md
├── .gitignore
├── css/
│   ├── style.css
│   ├── lobby.css
│   ├── game-ui.css
│   ├── chess.css
│   ├── mini-games.css
│   └── neon-drive.css
├── js/
│   ├── arcade-core.js
│   ├── lobby.js
│   ├── profile.js
│   ├── chess.js
│   ├── mini-games.js
│   └── neon-drive.js
└── games/
    ├── 2048.html
    ├── chess.html
    ├── memory.html
    ├── mini-games.html
    ├── neon-drive.html
    └── snake.html
```

## Deploy

Flash Arcade can be hosted on any static host, including GitHub Pages:

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Open the published Pages URL.

The site has no server-side code, build pipeline, or package dependencies.

## Upgrade log — Stage 1

- Added About, Contact, Privacy and Terms starter pages. The Contact page intentionally contains an owner placeholder; replace it with a public address you monitor before publishing.
- Added social-sharing metadata, a skip link, visible keyboard focus styles and footer navigation.
- Improved the game-card layout on smaller screens.
- Fixed the Ten Seconds mini-game so the live timer visibly updates while it is running.
- Privacy and Terms pages are starter templates, not legal advice. Review them against the services and data practices actually used by the published site. Update them if ads, analytics, accounts, forms or other third-party services are introduced.

### Deploying an update

Upload the contents of this project folder to the root of the existing `flash-arcade` GitHub repository (do not upload the `.git` folder from any local copy), keep the existing `games/`, `css/` and `js/` folders, then commit the changes to `main`. GitHub Pages will publish the update after its deployment finishes.


## Dashboard redesign

- Refreshed the home page into a responsive Game Hub dashboard inspired by the user-provided visual reference.
- Added a left navigation rail, top search/profile bar, overview strip, featured banner, quick-play links, game library filters, and player overview.
- Kept the existing game URLs, player profile storage, score history, and original game pages.
- The status labels describe the local browser arcade; they do not imply live multiplayer, server telemetry, or online friends.
