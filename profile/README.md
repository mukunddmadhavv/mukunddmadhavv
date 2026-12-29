# Profile cards

Draws the SVG cards in the root README from public GitHub numbers.
Needs Node.js 22 or newer. Run everything from `profile/`.

```sh
npm ci
npm run fetch    # GitHub numbers into data/github.json (uses your gh login)
npm run render   # cards/ and ../README.md
npm run check
```

- Links, repos, tech stack and text are in `config.json`.
- Section order is at the end of `render.mjs`.
- `../README.md` is generated, so edits made there are overwritten.

`.github/workflows/profile-cards.yml` runs the same steps once a day.

Adapted from [KenanGain/KenanGain](https://github.com/KenanGain/KenanGain).
Animated logos are from techstack-generator (MIT, see `assets/icons/animated/LICENSE`).
