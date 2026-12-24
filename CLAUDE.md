# TEMPO-82

A 1982-style LCD stopwatch and workout trainer. Plain HTML, CSS and JavaScript,
no build step, installed on an iPhone Home Screen and used offline.

## Intent

A stylized replacement for the phone's stopwatch and notes apps: preview the day's
workout and track time. Keep it simple. Work in progress, and the receipt system
will be redesigned.

- One receipt for each day of the week, kept until that day comes around again.
  There are no weeks to go back to and no history. Do not add session recording.
- The app opens on today and never changes the day in the middle of a session.
- Closing the app resets the stopwatch and rest timer, because the app cannot tell
  anyone that they are still running. Being away for 3 hours counts as closing it
  (`closeAfter`). A page reload keeps both timers.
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
- Do not push to `main` or `gh-pages` without a yes. Both are live and are kept on
  the same commit.
- Raise the number in `cacheName` in `sw.js` with every release, and list any new
  file in `assets`. Phones pick up a release on the second open.

## Files

- `index.html`: styles, stopwatch, LCD drawing
- `training.js`: swiping between screens (set up first, so it always works), weekly
  plan, rest timer, receipts
- `receipt.js`, `receipt.css`: the paper slips (lap record, workout log)
- `debug.js`: the DEBUG panel, loaded only when opened. It reads the stopwatch's
  global variables and replaces `paint` during a battery test, so update it when
  those change.
- `sw.js`: offline copy

## Drawing cost

Version 48 used 9% of an iPhone's battery in 10 minutes. Version 49 showed no
drop in 20. What made the difference, and must stay true:

- Clock digits are copied from ready-made pictures on a canvas. A tick must not
  change the page or repaint the glass.
- No filter or outer blurred shadow on anything that contains moving digits.
- Nothing runs when nothing is moving: no idle frames, timers or animations.
- `clock.layout()` briefly hides its canvas on purpose. Without that, Chrome can
  merge it into the glass and repaint everything on each tick.

## Checks

Run both before proposing a release. They need Playwright, numpy and Pillow.

    python3 tests/stability.py
    git worktree add /tmp/base <last approved commit>
    python3 tests/compare.py /tmp/base .

They run in Chrome. The iPhone is the real test: DEBUG, then Run test and make
report, then Copy report.
