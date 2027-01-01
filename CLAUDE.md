# TEMPO-82

A 1982-style LCD stopwatch and workout trainer. Plain HTML, CSS and JavaScript,
no build step, installed on an iPhone Home Screen and used offline.

## Intent

A stylized replacement for the phone's stopwatch and notes apps: preview the day's
workout and track time. Keep it simple. Work in progress.

- One receipt for each day of the week, kept until that day comes around again.
  There are no weeks to go back to and no history. Do not add session recording.
- The workout receipt is view-only for now, on the owner's word: no ticking, no logging of
  sets, no routine editor. Ticks, sets and routines saved by V88 and before stay stored.
- Sets, repetitions, weight and rest can be changed for today (the owner's choice, 2027-01-01): hold a number until it blinks, and PREV and
  NEXT are - and +. Next week the plan's own numbers are back. Changing those is for the routine editor, which comes later and
  will also hold the size of the steps (`edit_steps` and `numbers` in `edit.js` until then). Keep it simple: it replaces notes, a
  calculator and a timer, and is no fitness app.
- NEXT during a rest only looks ahead: the rest goes on, and RESET takes the rest of the exercise that is shown.
- The app opens on today and never changes the day in the middle of a session.
- Closing the app resets the stopwatch and rest timer, because the app cannot tell
  anyone that they are still running. Being away for 3 hours counts as closing it
  (`closeAfter`). A page reload keeps both timers.
- Long term: a native iPhone app in Swift, then a native Android app in Kotlin. One
  language in each, no shared framework. This web app is the blueprint for both.
- Live Activities need a native app and may come later. Do not imitate them.

## Rules

- Keep the look and behaviour exactly as they are unless the owner asks. When a
  fix needs a visible change, stop and ask first.
- Explain a proposed change in plain words and wait for a yes before building it.
  Keep replies short.
- Never rename or reshape a `tempo82.*` storage key without carrying the old data
  over. Current receipts and the owner's edited routine live there, with no other
  copy. Replaced receipts are purged at launch. Unreadable data is copied to
  `tempo82.damaged.*` before anything may replace it.
- Work directly on `main`. No branches for ordinary changes, the app is small.
- Do not push to `main` without a yes. The site is built from it.
- For every release, raise `version` in `kit.json` by one and run `python3 kit/stamp.py`. It
  writes the version in the footer (102 is shown as 1.0.2), the marks in `index.html`, and `sw.js`. Never edit those by hand.

## Structure

The code is separated into parts, so that a problem with the timer
means reading the timer's file and nothing else. The native apps will use the same
parts and names.

- One job per file, named after its part. A part is an object with a few main
  functions, such as `Timer.start`. Supporting functions stay in the same file.
- Checks are their own functions (`canReset`, `canLoad`). They come before the action.
- Parts use each other's main functions only and never change each other's values.
  Laps are handed the time. The timer does not know that laps exist.
- Moved code leaves nothing behind. The old copy goes in the same change.
- Supporting functions outside the object carry its name, such as `days_load`.
- Parts that need no screen have tests that run without a page.

## Files

Every part has its own file. `index.html` holds only the page, and loads them in
this order. New files are taken into the offline copy by the patterns in `kit.json`.

The look: `places.css` (written by `case/bake/places.py`), `style.css` (case, glass, keys), `training.css` and `receipt.css`. `case/` holds
the pictures of the case and keys.

Known without a screen, tested by `tests/*.test.mjs`:

- `shared.js`: tiny helpers (`$`, `pad`, `format`, `mmss`)
- `store.js`, `Store`: saving, loading, damaged records. No other part
  touches storage itself
- `timer.js`, `Timer`: how much time has passed
- `laps.js`, `Laps`: what was marked along the way, holding and recalling laps
- `rest.js`, `Rest`: the rest countdown
- `plan.js`, `Plan`: exercises, sets, weights, the owner's edited routine
- `days.js`, `Days`: the shown day, the selected exercise, what has been logged

On the screen:

- `lcd.js`, `LCD`: how digits, words and marks are drawn
- `fade.js`, `Fade`: how a segment darkens and clears, recorded from the reference LCD
- `screen.js`: fits the instrument to the screen, and shows it once its pictures are ready
- `controls.js`, `Controls`: when a key is down and when a press counts. A key acts the moment it is touched, never on the
  click (the owner presses them exhausted: holding on, sliding off, a palm on the screen). Don't go back to `onclick` for a key.
  The exception is the stopwatch's RESET: it cannot be undone, so it acts on letting go, and not if the finger slid off
- `press.js`: how a key moves
- `swipe.js`, `Swipe`: moving between the two cards. A finger on the LCD uses the phone's own scrolling, the tabs slide. Starts before they do
- `stopwatch.js`, `Stopwatch`: the stopwatch screen and its four keys
- `app.js`: opening, leaving, returning, and when a new release may take
  over: only before the app has been touched, with nothing running
- `receipt.js`, `slip`: the paper and the lap record
- `chime.js`, `Chime`: the three pings when a rest is over, once. `loud` is how loud
- `awake.js`, `Awake`: keeps the screen on, only while a rest runs
- `training.js`, `Training`: the training screen
- `edit.js`, `Edit`: a number that is held blinks, and PREV and NEXT change it. It ends by a tap or after 5 seconds without a touch, so that
  the keys never stay - and + by accident. Starts before `training.js`
- `receipt-workout.js`: the workout receipt, for viewing only

Shared with the owner's other apps, the same folder in each:

- `kit/`: the offline copy, updating, the footer with the version and the debug button, the log of touches, and `still.js`: an iPhone turned
  sideways and back leaves the page scrolled by 62 px, and presses then count that much lower (found with the log of 1.1.8).
  Change it in `staccato-65` as well, or not at all. Its `README.md` says how it works.
- `before` in `kit.json` hands over from the offline copy of version 99 and earlier. Keep it.

## The two cards

`#deck` is the window, `#cardTrack` the strip inside it, twice as wide, with one card in
each half. Every card has its own header, because each is a whole instrument.

- Cards are built at their real size, in `rem`: 1rem is 100 units of the card, set by
  `screen.js`. Never draw a card large and shrink it with a transform. iPhones cut
  such a layer into tiles and leave the hidden ones undrawn, so the second card
  arrived empty halfway through the slide.
- A slide is worked out once, at the tap, and then runs without the app. Do no work
  during it, or at its end. `inert` had both cards drawn again, so it is not used.

## Parts within parts

The debug button shows them. Each part has its place in the one it belongs to, so moving a part moves all that is
on it. Its box is as large as what is seen of it, and its middle is the pivot. `tests/stability.py` checks this.

    App                     the page. The background is no part of it, but lies behind everything
      Stopwatch             the case, edge to edge
        Header              the print on the case
        Screen              the dark frame with the clear front
          LCD
            Status          RUN and the marks of the seconds
            Time            Digits, Units
            Lap
        Keys                Reset, Recall, Lap, Start
      Training              the same, but
          LCD               Exercise, Day, Targets, Rest
          Day keys, Rest keys   in the screen
      Tabs, Footer

A key is the last container: its pictures always move together. `#stage`, `#deck`, `#cardTrack` and `.tray` only
make the swiping work, and show nothing. The words DAY and REST under the LCD are printed on the frame.

## The front is made in 3D

The case, the print on it, the clear front with the frame printed behind it, and the keys are pictures from
one Blender scene, `case/bake/scene.py`, whose first lines say how to make them again. Both
pages have the same measures: the layout stands there once, and `style.css` has the places.

- `case/bake/places.py` is the one list of places, for the scene and for the app. It writes `places.css`. The openings in
  the case are real, so to move or resize a part, change the list, run it, and make the pictures again.
- `case/case.webp`: the case with its openings, empty. `case/header.webp`: the print, clear around it.
- `case/screen-*.webp`: the screens. They and the keys fill their opening. Around it they are clear, but for the shadow
  and the light they give the case, calculated so that all together is exactly the finished picture of the scene.
- `case/window.webp` lies over the live LCD: the frame's shadow and the shine of the front.
- `case/key-*.webp`: each key at its depths, `STEPS` in `places.py`, at rest and going down, below each other, each with its
  own shadow on the case. `press.js` shows them one by one without fading, always a whole step (left to CSS, Safari slides
  along the picture like a film). `controls.js` only says when a key is down.
- The shape follows the owner's two concept pictures of 2027-01-01: rubber around the lower half, a dark tray with two pills, and a fine
  moulded texture (`skin` in `scene.py`). The big keys are level with the case at rest (the owner's rule), and only their three grip
  lines stand out. The pills and the small keys stand up a little and have round edges. Down, a key lies in its opening, in the shadow.
  The gap around a key is thin, with a rim of the key's own plastic below it. No black outlines: they look drawn.
- A pressed key is drawn as only what changes over the picture at rest (`pack.py`), never as a copy of its surroundings: a browser may
  put it half a pixel off, and lines on the frame would jump. The check `press` watches this.
- The ground is charcoal (`--ground` in `style.css`, and the table in `scene.py`): one light from the upper left, darkest in the
  lower right corner, whatever the size of the screen. Lighter since 1.2.1, or the rubber cannot be told from it. Along the top it is just `--ground-color`, which the iPhone puts behind its clock.
- Never set `apple-mobile-web-app-status-bar-style` to `black-translucent`. Apple calls it deprecated (WebKit bug 317153). With it an
  iPhone leaves a strip at the bottom that no page can reach (62 px of 874, bugs 301994 and 313800) and blurs the top of the
  page. 1.0.8 to 1.1.0 had it. The iPhone reads it when the icon is added, so an icon from those versions keeps both faults.
- One light for everything, from the upper left at 45 degrees (the owner's choice, 2027-01-01). Its direction stands in these places, which
  must agree. The original light of 1.1.1, at about 67 degrees, is pinned here; commit `d264746` has all of it, renders included.

  | Where | Original (1.1.1) | 45 degrees |
  |---|---|---|
  | `LAMP` in `case/bake/scene.py` | -.289, .687, .667 | -.527, .527, .667 |
  | LCD shadow: `shadows` in `lcd.js`, `--projection` in `style.css` (1/100) | 2.81, 6.69 (measured from the reference LCD) | 5.13, 5.13 |
  | Shadow of the case, large and small, in `case/bake/pack.py` | .14, .34 and .04, .12 | .26, .26 and .09, .09 |
  | Lower edge of the case, in `case/bake/pack.py` | 0, .05 | .035, .035 |
  | Receipt: `box-shadow` in `receipt.css` | 0, 18px and 0, 2px | 13px, 13px and 1.4px, 1.4px |
  | Lamp of the reference LCD: `from` in `reference/data.js` | 337 | 315 |
- The shadow of the case is a picture (`shadow.webp`, made by `pack.py`). As a `box-shadow` the iPhone drew a dark square at a corner.
- The labels on the frame are the owner's: in gold what it can do, in grey two functions of that page. The runner on a treadmill and the cable machine (the owner's
  choice: figures of one size, both on a machine) come from Adobe Stock 2181338858, only the two shapes, in `index.html`. Keep the stock file itself out of this public repository.
- DAY and REST stand as high above the dark frame as PREV and NEXT above their tray, and the frame itself bends down into their holes. Up to 1.2.2
  the edge belonged to the clear front, .26 above the frame, and looked like a raised ring (the owner saw it).
- The words on the case and keys are in the pictures. A change of wording means making them
  again. The logo and runner in `index.html` are for the receipts and for `print.html`.
- `case/bake/` is not in the offline copy.
- The plastics, light and edge highlights follow the owner's reference pictures by eye. They
  are not measured. The lamp's direction is the owner's choice: see the table above.
- A tap on the exercise name opens the workout log. No key is left for it.

## The app's LCD is a replica

The reference LCD is the workbench where the look is made. The app plays it back and
calculates no light or crystal. Change the look there first, then measure it again:

- Labels use the modern lettering. Dots are only for the exercise name.
- Colours and the digits' shadows are fixed values in `style.css` (`--lcd`,
  `--projection`, `.glass`) and `lcd.js` (`shadows`), fitted to the reference picture, but for the direction of the shadow. The frame's shadow is in
  `case/window.webp`.
- `lcd-grain.png` is a tile of its grain.
- `fade.js` holds its fades. While a clock counts, the darkness of every segment follows
  from the reading alone, so a late picture loses nothing. Fast digits repeat, so their
  blurred pictures are drawn once and reused.

## The reference LCD

`reference/` is a separate page, opened by the LCD link in the middle of the footer. It calculates how
an LCD like that of the Seiko M159 chronograph (1977) would show our content. In a photo
of a real one, unlit segments cannot be seen. It is for review and measuring,
and is too heavy for the app: the app never loads its files, and they stay out of
the offline copy. Bring a result into the app only as something ready-made, and only
after a yes.

- `data.js`: every number with its source, marked measured, derived, assumed or ours.
  Never present an assumed value as measured.
- `RESEARCH.md`: how good the evidence for each value is, what was checked and what was not
  found. Update it with `data.js`.
- `bake/fade.mjs`: records the crystal into `fade.js`. Run it after a change to the crystal.
- `figures.js`: works out the page's figures in a worker, so that the clock never waits.
- `panel.js` repaints only the areas that changing segments can reach, and segments with
  the same history share one crystal. The picture must stay the same as a full repaint.
- `crystal.js`, `Crystal`: voltage to molecules, with the flow of the liquid, to light. Tested by
  `tests/reference.test.mjs` against formulas and 1979 measurements.
- `content.js`, `Content`: our shapes, one per electrode. We choose the content, the
  physics chooses how it behaves. Copied from `lcd.js`, so update both.
- `panel.js`, `Panel`: light through the glass, off the reflector and back. The shadow
  comes from this.
- `grain.js`, `Grain`: the reflector's speckle, fitted to the photo of a real M159.
- `page.js`: its own stopwatch and controls. It never touches saved data.

## Drawing cost

Version 48 used 9% of an iPhone's battery in 10 minutes. Version 49 showed no
drop in 20. What made the difference, and must stay true:

- Clock digits are copied from ready-made pictures on a canvas. A tick must not
  change the page or repaint the glass.
- No filter or outer blurred shadow on anything that contains moving digits.
- Nothing runs when nothing is moving: no idle frames, timers or animations.
- `LCD.relayout()` briefly hides its canvas on purpose. Without that, Chrome can
  merge it into the glass and repaint everything on each tick.

## Checks

Run all three before proposing a release. The first needs only Node, the others Playwright, numpy and Pillow.

    node --test tests/*.test.mjs
    python3 tests/stability.py        # with 1, 2 or 3 behind it: a third of the checks, to run side by side. Repeat a failed `tired` or `steps` alone: they time the browser
    python3 tests/alarm.py            # with 1 or 2 behind it: half. The pings after a rest: every way found to break them
    python3 tests/edit.py             # the same, for changing the numbers
    git worktree add /tmp/base <last approved commit>
    python3 tests/compare.py /tmp/base .

They run in Chrome. The iPhone is the real test.
