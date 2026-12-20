# Pinoy Dama Online

A GitHub-ready, server-authoritative real-time multiplayer Filipino Dama starter using Node.js, Express and Socket.IO. The board uses the diagonal intersection-point layout from the reference image (a1–h8), not a conventional checkerboard rendering.

## Features
- Quick match queue and private 6-character rooms
- Live moves through Socket.IO
- Server validates whose turn it is and every move
- Traditional 8×8 diagonal-point board; 12 pieces each
- Men move forward; men capture forward/backward
- Mandatory captures and maximum-capture sequence
- Flying Dama movement and range captures
- Dama-capture priority when maximum capture counts tie
- Multi-capture path validation
- Win when opponent has no pieces or no legal move
- Responsive desktop/mobile interface

## Rules profile and important accuracy note
This implementation follows the commonly documented modern 8×8 Filipino Dama / Derecha profile:
1. 12 men per side on the three nearest rows; White/light moves first.
2. Men move one diagonal point forward.
3. Men capture in all four diagonal directions.
4. Captures are compulsory; the complete route capturing the greatest number of pieces is required.
5. If maximum-capture routes tie, a Dama (flying king) capture takes priority over an ordinary man capture, matching the rule summary in the linked Dama: Filipino Checkers app listing.
6. Dama are flying kings: they slide along open diagonals and may capture an enemy at range, landing on an empty point beyond it.
7. A man is promoted only if its complete turn ends on the far rank. It does not become a Dama midway through a capture chain.
8. A player wins if the opponent has no pieces or no legal move. A 40-move no-capture/no-promotion draw counter is included as a configurable convention.

Sources used to define the rules profile:
- Google Play listing for Dama: Filipino Checkers by Tansan Games: https://play.google.com/store/apps/details?id=com.dama.app
- Filipino Checkers rules summary: https://checkersonline.io/rules/filipino-checkers/
- Dama Pormada demonstration and description: https://www.youtube.com/watch?v=odLzCToTZJ0
- FMJD variant-family reference identifying Filipino (Derecha) as an 8×8, 12-piece, maximum-capture variant: https://www.fmjd.org/downloads/variants/Checkers_families_and_rules_28-9-2018.pdf

**Cultural/ruleset caveat:** Filipino Dama has regional and tournament variations. The app listing confirms mandatory maximum captures, backward captures by men, flying Dama, and Dama priority on equal captures, but does not publish a complete official rulebook. This project therefore implements a clearly stated rules profile rather than claiming universal authority. Before tournament or paid play, have a local Dama arbiter confirm details such as flying-king landing choices, tie-break order, draw limits, and promotion during a capture sequence. These are isolated in `src/game.js` for adjustment.

## Run locally
Requires Node.js 20+.

```bash
npm install
npm start
```
Open http://localhost:3000 in two browser windows or on two devices on the same network (use your computer's LAN IP for the second device).

## Accounts (Supabase)
Registration and sign-in use Supabase Auth (email + password). Set two environment
variables before starting the server:

- `SUPABASE_URL` — your project URL (Supabase Dashboard → Project Settings → API)
- `SUPABASE_ANON_KEY` — the anon/public API key on the same page

With both set, the app opens on a sign-in / create-account screen, and the Socket.IO
server rejects any connection that does not carry a valid Supabase access token.
Without them, the sign-in screen says accounts are unavailable and offers guest play.
The browser client is served from the installed package at `/vendor/supabase-js/`,
so no CDN is used.

To keep a record of registrations and sign-ins, run `supabase/auth_events.sql` once in
the Supabase SQL Editor. The app then writes a row to `public.auth_events` on every
successful sign-up and sign-in (a sign-up that still needs email confirmation is
recorded on the first sign-in).

## Upload to GitHub
1. Create a new empty repository on GitHub.
2. Extract this ZIP.
3. Upload the contents of the `filipino-dama-online` folder to the repository root (not the containing folder).
4. Commit the files.

## Deploy
Deploy the GitHub repository to Render as a **Web Service**:
- Build command: `npm install`
- Start command: `npm start`
- Environment: Node.js
- Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in the service's environment to enable accounts.

### Vercel
`vercel.json` plus `api/index.js` deploy this app as a Node function. When importing
the repository, set the project root directory to
`filipino-dama-online-github/filipino-dama-online`, and add `SUPABASE_URL` and
`SUPABASE_ANON_KEY` under Project Settings → Environment Variables (all environments).
Every branch gets its own preview URL.

Limitation: Vercel Functions cannot hold the persistent Socket.IO connection the game
needs, and rooms live in the server process memory, so Quick Match and private rooms
do not work on Vercel — the sign-in page and lobby load, but matches will not connect.
Use an always-on Node host such as Render for real matches.

Render provides a public URL; open it on two devices and test Quick Match. WebSocket support is required. Any Node host that supports persistent Socket.IO/WebSocket connections can host it.

## Production limitations to address before launch
- Room/game state is currently held in server memory; a restart clears active rooms.
- Reconnection recovery, durable match history, accounts, ratings, moderation, anti-cheat analytics, rate limits, and persistent matchmaking are not included.
- Quick match is single-process memory queue; use Redis adapter/queue if horizontally scaling.
- Use HTTPS in production.
