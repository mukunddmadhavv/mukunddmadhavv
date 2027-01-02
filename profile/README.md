# Profile cards

Draws the SVG cards in the root README from public GitHub numbers.
Needs Node.js 22 or newer. Run everything from `profile/`.

```sh
npm ci
npm run fetch    # GitHub numbers into data/github.json (uses your gh login)
npm run render   # cards/ and ../README.md
npm run check
```

- Links, featured repo, tech stack and text are in `config.json`.
- The cards are drawn in `cards.mjs`; each has a wide and a phone version. Keep the wide ones under about 350 px in total,
  so the profile and its pinned repos fit one screen.
- `../README.md` is generated, so edits made there are overwritten.

GitHub images are cached for a few minutes. When a card changes size, rename it in `render.mjs`, so nobody sees old and new cards mixed.

`.github/workflows/profile-cards.yml` runs the same steps once a day.

Adapted from [KenanGain/KenanGain](https://github.com/KenanGain/KenanGain).
