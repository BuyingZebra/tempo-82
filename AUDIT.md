# TEMPO-82 code audit

Version 49, commit e8152cd, December 24, 2026. Read `CLAUDE.md` first.

The timing code, the drawing code and the paper slips are in good shape. The weak
spot is saved data: several ordinary situations can lose or misplace a workout.
Fix those first. The app is already fast enough that speed work is secondary.

## Status in version 50

- S2 to S7 are fixed. S1 was turned around by the owner: closing the app resets the
  timers on purpose. Question 1 is answered by that.
- Also fixed, missed by this audit: a failed save silently unticked logged sets.
- Receipts are now one for each day of the week, without history, so S8 matters
  less. C4 is done: early versions' records are purged and their code is gone.

- E2 is done in version 52: the styles and the grain have their own files.
- C1 to C3 are done in version 51: every part has its own file. `CLAUDE.md` lists them.

The findings below describe version 49.

## Stability

Every item here was reproduced in Chrome by `tests/stability.py`, which should end
at 8 of 8. Version 49 passes 1 of 8.

**S1. Closing the app loses the stopwatch and its laps.** `storeState` in
`index.html` uses `sessionStorage`, which ends with the session. Keep it in
`localStorage`, still reading the old key once. Decide what happens to a stopwatch
left running overnight: see Question 1. Confirm on the iPhone.

**S2. An app left open keeps last week's dates.** `week` and `day` in `training.js`
are worked out once, at launch. Opened on December 23 and used on December 30, it
saves into the December 23 log. The day also stays on yesterday after midnight.
Check the date whenever the app returns to view, but never switch in the middle of
a running rest or an open log.

**S3. A failed save rewinds the stopwatch.** Returning to the app always reloads the
saved state, even if the last save failed. With storage full, 1.51 seconds became
0. Keep the live state in memory as the truth and use the saved time only to add
the time spent away.

**S4. One damaged log stops the training screen from starting.** An empty exercise
list or a bad `selected` number throws during start-up, and because swiping is set
up in the same script, that stops working too. Check each saved record when it is
read. Set up swiping before anything that can fail.

**S5. Damaged saved data is silently overwritten.** `read` returns an empty record
when it cannot understand the text, and the next save replaces the original. Copy
the unreadable text to a `tempo82.damaged.*` key first.

**S6. A reload loses a running rest.** Save the finish time and restore it if it is
still ahead.

Found by reading, not reproduced:

**S7. Two open copies can clash.** `save` assumes both copies have the same number
of exercises, so a longer list in one may throw in the other.

**S8. Workout history has one copy.** It lives in this browser's storage. Clearing
website data or losing the phone loses it. See Question 2.

## Efficiency

**E1. Clock pictures are rebuilt when nothing changed.** `layout` takes about 20 ms
for three clocks on a computer, and runs after each swipe, slip and return to the
app. Keep the pictures while size, colour, position and shadow are the same. Keep
the hide-and-show step, which is there for another reason. This is a likely cause
of the few late frames during swipes, but measure before claiming it.

**E2. Half of `index.html` is one texture.** The key grain is 48,559 of 94,251
characters of text inside the styles. Make it a file and add it to `assets`.
Check for a flash of plain keys on first open.

**E3. All 12 keys reserve layers all the time.** `will-change` is on every key and
its shadow, 24 in all, plus one for each clock. Try reserving them only on the
visible screen. Keep the current version if key response gets worse.

**E4. Unused files.** Nothing loads `michroma.woff`. It and `Michroma-OFL.txt` can go.

## Structure

Do these last, one at a time, with both checks after each.

**C1. Move the stopwatch out of `index.html`.** Separate files for timing, LCD
drawing and storage. Timing should need no page at all, so it can be tested alone.

**C2. One storage module.** Reading, checking, saving and old-data handling are
spread over three files. S1 and S3 to S7 all become simpler with one.

**C3. Keep the workout plan as data.** The weekly plan is written into `training.js`
as text that is then taken apart. A plain data file is safer to edit.

**C4. Retire old-version handling.** `routines` and `migrateTasks` exist to update
logs from before plan version 41. Remove them only after confirming the owner's
phone has been updated and backed up.

**C5. Remove leftovers.** The `instant` option, the `.part` transition rules that no
longer have a transition, and repeated reduced-motion checks.

Do not add a framework or a build step. The app has no need of either, and they
would add weight and ways to break.

## Questions for the owner

1. After the app is fully closed, should a running stopwatch keep counting, or come
   back stopped at the time it was closed?
2. Should the log get a backup button that saves all workouts to a file, with a way
   to load it back?
3. Should the screen stay awake during a rest? The app does not ask for this now.
4. The rest alarm is visual, so it is missed when the screen is off or the stopwatch
   is showing. Is a sound wanted? An iPhone web app cannot reliably sound one while
   the phone is locked.
5. Should the DEBUG button stay visible, or be hidden once this work is done?

## Order

1. S1 to S6, with S7 if it falls out naturally. Release, then test on the iPhone.
2. E1, E2, E4. Release, then compare a debug report with version 49.
3. Any features chosen above.
4. E3 and C1 to C5.
