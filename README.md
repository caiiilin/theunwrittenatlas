# The Unwritten Atlas — v06

v05 with every frame shaped for print at **0.9375 in × 0.55 in** (a 75 : 44 ratio).

## Frame size
- The drawing itself is laid out in a 75 : 44 space, so circles and spirals stay round. The frames aren't a stretched or cropped square.
- The canvas on screen uses the same ratio.
- Choose a resolution next to **Save all frames**. All three are 0.9375 × 0.55 in:

| Option | Pixels | Resolution |
|---|---|---|
| Small | 375 × 220 | 400 dpi |
| Default | 750 × 440 | 800 dpi |
| Large | 1500 × 880 | 1600 dpi |

- Each PNG records its dpi inside the file, so InDesign, Illustrator, Photoshop or Affinity places it at exactly 0.9375 × 0.55 in without resizing.

## Save MP4
Under **Save all frames**, choose a **Length** and press **Save MP4** to download the replay as a video (`unwritten-atlas-replay-265-events.mp4`).

- It starts on a blank page, adds the events evenly over the chosen length, then holds on the finished drawing for 2 more seconds. "20 s, like Replay" gives a 22-second video; 60 s gives 62 seconds.
- 1500 × 880 px (the same 75 : 44 shape as the frames), 30 frames per second, H.264. It plays in QuickTime and imports into Premiere, After Effects and iMovie.
- Every frame is drawn one at a time, so the video never skips or stutters even on a slow computer. A 265-turn, 20-second video takes about 15 seconds to make.
- Works in Chrome and Edge. Press **Cancel** to stop; nothing is saved.

## Saving
- **Save screenshot** saves the frame on screen (including a paused replay or slider position) at the chosen resolution, as `unwritten-atlas-frame-0120.png` and so on.
- **Save all frames** saves one frame per event into a new `atlas-frames-…` folder you pick (Chrome/Edge), or as one .zip in other browsers. Cancel keeps what's already saved.

---

v04: the three finished character sheets. Open `index.html` in Chrome. The **Characters** panel at the top of the sidebar shows each sheet.

## The characters
| | Attributes | Signature rule (from the sheet) | In the drawing |
|---|---|---|---|
| **Vegetablewar** (Vincent) | Might +3 · Mind +1 · Heart +2 | *Rainbow boss:* "Whenever Vegetablewar starts a new turn, her visual system changes the color of their line." | Every turn steps 40° around the color wheel, and everything she makes that turn takes that color |
| **Skeletron** (Cailin) | Might +3 · Mind +1 · Heart +2 | *Bonethorns:* thorns on her line; "Whenever Skeletron rolls a multiple of three, their visual system glows and smokes." | Thorns along all her lines. On a 3, 6, 9, 12, 15 or 18, that turn's lines glow and grey smoke rises |
| **Rose** (Dina) | Might +2 · Mind +1 · Heart +3 | "Whenever Rose rolls a number larger than 4, her visual system creates an irregular wavy line." | On a roll of 5 or more, that turn's lines become irregular and wavy (a new wavy line appears if the action made none) |

## Special abilities
Pick one under **Special ability** when it's used. Each character only sees their own two.

| Ability | Drawing |
|---|---|
| Wave (Vegetablewar) | Three gust strokes, and nearby lines from the others are pushed along her heading |
| Furious ascension (Vegetablewar) | A faint ghost of her last line rises, thin lines reach every other player, and her recent lines are protected from fading |
| Skeleshield (Skeletron) | Choose who to shield. A glowing bone arc wraps that player, and their recent lines are protected |
| Limbthrow (Skeletron) | A piece of her line is thrown along a dotted arc to land somewhere else |
| Apple Bomb (Rose) | Scattered dots of different sizes around her; a higher roll makes more and larger dots |
| Intimidate (Rose) | A ring of short spikes, and nearby lines from the others are pushed away from her |

The form tells you when a signature rule will fire, such as "9 is a multiple of three, so her lines glow and smoke."

Everything else works as in v03: d20 + attribute vs. difficulty, +2 from Help, the World's Reveal / Shift / Anchor / Remember with Stability, Openness and Memory, **Simulate 265 turns**, **Replay**, and **Save screenshot**. The simulator now uses each character's own abilities too.
