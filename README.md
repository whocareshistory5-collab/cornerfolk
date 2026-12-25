# Cornerfolk

A corner-placement board game for 2 to 4 players: against bots, on one shared device, or online with a room code.

| Players | Colours |
|---|---|
| 4 | One each |
| 3 | One each. Players take turns playing the NPC colour, green, which doesn't score |
| 2, NPC colours | One each. Players swap turns playing red and green, which don't score |
| 2, two colours each | Blue and red against yellow and green. Both count |

## Bots

| Level | How it plays |
|---|---|
| Easy | Weighs a random handful of moves on size, open corners and blocking. No look-ahead |
| Medium | Looks ahead like Tricky on about 4 turns in 10, otherwise like a sharper Easy |
| Tricky | Plays out 250 possible games before each move |
| Hard | 4,000 games |
| Expert | Up to 40,000 games, capped at 3.5 seconds |

Tricky and above always search a tree of moves and replies. Set the depths in `DEPTH` in `web/engine.js`.

## Run it

    go run .                      # opens the game; people on your Wi-Fi can join
    go run . -serve -port 8080    # plain web server, for hosting

The `Dockerfile` works as it is on hosts that build from a GitHub repository. Rooms live in memory, so run one copy.

## One-file version (GitHub Pages)

    npm pack mqtt@5.18.1 && tar xzf mqtt-5.18.1.tgz
    python3 build-single.py package/dist/mqtt.min.js index.html

Upload `index.html` with everything in `pages/` (icons, install details and offline support) to the site's top folder.

Online rooms in this version pass encrypted moves through three free public message relays (EMQX, HiveMQ and shiftr.io). They come with no uptime promise. Host the server above for something sturdier.

## Test it

    node engine.test.js

`README.txt` is the guide that ships with the downloads. Grandstander is used under the SIL Open Font License.

## Android app

`android/` holds a small app that shows the game. It ships with a copy of the page, works offline, and fetches newer pages from the website. `android/build.sh` builds and signs it.

- **Game update:** raise `cornerfolk-version` in `web/index.html`, rebuild the one-file page, and upload `index.html`. The app picks it up by itself.
- **App update:** build with a higher version number and the same key, then upload `Cornerfolk.apk` and `app.json` with `{"apk": VERSION}`. The app offers to install it.

Never put the signing key in this repository. Without it, installed apps can't be updated.
