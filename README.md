# CharaChorder trainer

Learn to touch type on a CharaChorder One, a couple of letters at a time:
**https://loosetooth.github.io/charachorder-trainer/**

- Draws the device and highlights the switch and direction for the next character.
- Uses your own layout: read it from the device over USB (Chromium or Chrome), or open a layout or backup file from the Device Manager. Only read commands are sent.
- Starts with your index fingers and adds one pair of switches at a time. The steps are worked out from your layout.
- New characters come two at a time in short drills, then in real words. Weak ones come up more often.
- After the letters come punctuation, capitals, numbers, symbols and special keys (Esc, arrows, F-keys), with the layer key to hold.
- A character is learned after 20 tries with at most one mistake at your goal speed. When all of them are, the trainer offers the next step; you choose when to go on. You can also click any step.
- After the letters come punctuation, capitals and numbers.
- A separate [push test](https://loosetooth.github.io/charachorder-trainer/push-test.html) times every push and some quick pairs, to find out which places suit your hands before you choose a layout. You can save the results as a file.
- [Live keys](https://loosetooth.github.io/charachorder-trainer/keys.html) shows which keys you hold at the same time.

Everything stays in your browser. Turn chording off on the device while you learn, or fast letters may turn into words.

## Development

Plain HTML, CSS and JavaScript, without dependencies or a build step.

```sh
npm start   # http://localhost:8137
npm test
```

GitHub Pages serves the `main` branch as it is. The word list comes from SCOWL, see `NOTICE`.
