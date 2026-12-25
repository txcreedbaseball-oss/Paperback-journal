# Paperback journal

A personal journal that looks and turns like a paperback. It is a plain web page with no build step. Add it to a phone's Home Screen and it works with no connection.

**Open it:** https://txcreedbaseball-oss.github.io/Paperback-journal/

Everything you write stays on your device. Nothing is sent anywhere, and no journal pages are stored in this repository.

## What it does

- Dated pages with a daily check-in: mood, water, how you feel, gratitude, reminders, tomorrow
- One page at a time on small screens, two facing pages on wide or unfolded ones
- Page curl that follows your finger
- Photos and videos with captions, added from a button on every page, and a photo cover for any month
- Places on pages, and a map of all of them
- The whole Bible, to read offline
- Optional faith footnotes from Claude, with your own API key. The key stays on your device and goes only to Anthropic
- Weight, miles and exercise in the daily check-in, charted by month. On an iPhone, a shortcut can fill them from Apple Health
- A prayer list, with answered prayers kept alongside
- A page from a year, a month or a week ago on the cover
- A passcode lock, with Face ID where the device offers it. It hides the app; it does not encrypt the pages
- Back up everything to one file and restore it on another device, with a reminder after a week
- Light, dark or match-device paper colors

The same page also runs as a Claude artifact. There it syncs through Claude and adds faith footnotes, and an editable list of what Claude remembers about you.

## Files

| Path | What it holds |
| --- | --- |
| `index.html` | The whole app: styles, markup and script |
| `local.js` | On-device storage, used only outside Claude |
| `video.js`, `lib/mediabunny.js` | Turns phone videos into MP4 on the device |
| `sw.js` | Keeps the app on the device so it opens offline |
| `manifest.webmanifest`, `icons/` | Home Screen name and icon |
| `bible/*.json` | One file per book, each row `[chapter, verse, text]` |
| `map/base.json` | Coast, lakes, rivers, roads and borders. Each row is `[kind, rank, x, y, dx, dy, ...]` in Web Mercator units, where the world is 2^20 wide |
| `map/towns.json` | Town names, coordinates and populations |

## Installing on iPhone

1. Open the link above in Safari while you have a connection.
2. Tap Share, then Add to Home Screen.
3. Open it once from the new icon, still connected, so it can save itself to the phone.

Safari and the Home Screen icon keep separate storage, so write from the icon. Use **Back up** at the bottom of Contents regularly. Deleting the app deletes its pages.

## Changing it

    python3 -m http.server 8000

Then open http://localhost:8000. With every release, raise `VERSION` in `sw.js`, or installed copies keep the old one. If you add a file, list it there too.

## Credits

See [CREDITS.md](CREDITS.md) for the Bible and map data licenses.
