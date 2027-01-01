# The kit

What every app has in common. The same folder goes into each app, unchanged: what differs is in the app's own `kit.json`.

- `footer.js`: the footer, with "Version: 0.1.4" and the debug button.
- `debug.js`, `Debug`: a coloured box with a name around every part of the screen, and a dotted one where a press on a button counts. It shows only while everything is completely still. An app with pages that slide says when it is at rest: `Debug.rest(()=>true or false)`.
- `touches.js`, `Touches`: a log of the last touches, to find out why a press did not count. It stays on the phone. The debug view
  has a button to copy it. An app may leave it out. `Touches.note('NEXT counted')` adds to it, `Touches.state(()=>'page 1')` what the
  app is like.
- `still.js`, `Still`: for an app that fills the screen: puts the page back when a turned phone leaves it scrolled. An app may leave it out.
- `offline.js`, `Offline`: the app works without a connection.
- `update.js`, `Update`: the app takes a new release by itself.
- `kit.css`: the ground behind everything, and how the footer and the debug view look.
- `stamp.py`: run before each release.

## The ground

An app says what its ground is, in `:root`: `--ground-color`, and `--ground` for a gradient. The kit fills the screen with
it, whatever its size. Nothing else may have a ground of its own, or show an edge on it: a shadow must never be cut
off, neither by a part of the page (`overflow`), nor by the edge of the page below the clock of a phone.

## Adding it to an app

1. Copy this folder in.
2. Add `kit.json`: `name` (never the same for two apps), `version` (a plain number), and `files`, everything the app needs offline.
3. In the page: `kit/kit.css`, and with `defer` `kit/touches.js` (the first of all), `kit/debug.js`, `kit/update.js` and `kit/footer.js`. At the bottom
   `<footer id="footer"><span id="version"></span></footer>`.
4. Give each container a name: `data-debug-label="Board"`. The outermost one also gets `data-debug-outer`.
5. Say when the app must not be interrupted: `Update.waitWhile(()=>timer.running)`.
6. `python kit/stamp.py`, which also makes `sw.js`.

An app that worked offline by itself before it had the kit adds `before` to `kit.json`: how the name of its old copy
begins, so that the kit takes over from it and clears it away.

## Versions

`version` in `kit.json` is a plain number that goes up by one with every release: 14, 15, 16. The footer shows it with
its figures apart, as "Version: 0.1.4". So 100 is 1.0.0, and 241 is 2.4.1.
An app that writes it differently sets `label` in `kit.json`, such as "V{number}".
An app with a footer of its own leaves `footer.js` out, and calls `Debug.show(true)` itself.
