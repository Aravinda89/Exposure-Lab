# Exposure Lab

Learn photography from beginner to advanced on a simulated camera that runs in the browser.

There are 18 lessons and 6 missions. Every page has a working camera: move a dial and the photo is recalculated from real optics. Exercises are checked live, each lesson ends with a short quiz, and missions grade the photo you take.

| Level | Lessons |
| --- | --- |
| Beginner | Light and stops, exposure triangle, aperture, shutter speed, ISO, focusing |
| Intermediate | Metering, histogram, camera modes, focal length and perspective, white balance, composition |
| Advanced | Hyperfocal focus and diffraction, long exposure, flash, portrait lighting, dynamic range and HDR, RAW editing |
| Missions | Freeze the courier, Lights behind, Speed not stillness, From starfish to lighthouse, Silk water, Night portrait with flash |

## Run it

There is no build step and nothing to install. Open `index.html`, or serve the folder:

```
python -m http.server 8137
```

Then go to <http://localhost:8137>. It needs a browser with WebGL 2, which all current browsers have. The fonts load from Google Fonts, with system fonts as a fallback when offline.

## How the camera works

- `js/engine.js` is the camera. It models a 36 × 24 mm sensor. Each scene is a stack of layers at real distances, and a shader gathers light across the aperture (blur) and across the exposure time (motion, panning, shake). A second shader adds photon noise, clipping, white balance, tone, HDR merging and RAW or JPEG editing.
- `js/scenes.js` paints the scenes in metres. No image files are used.
- `js/studio.js` ray-marches the plaster head, so portrait shadows follow the lamp's real position and size.
- `js/ui.js` builds the viewfinder, controls, histogram and depth-of-field ruler.
- `js/lessons.js` holds the course content, exercises, quizzes and mission briefs.
- `js/app.js` handles pages and progress, which is saved in the browser only.

The simulation leaves out lens flaws, autofocus speed and the noise of specific camera models.

## Add or change a lesson

Edit `js/lessons.js`. An exercise is a sentence and a test on the camera state (`s`), measured results (`m`) and optics (`o`):

```js
['Open to f/1.4 and watch the bulbs become discs', (s, m, o) => o.N < 1.5]
```

## Test it

With the site open, run this in the browser console. It checks that every exercise and mission can be solved, and that none is solved before the learner starts.

```js
const t = document.createElement('script'); t.src = 'tests/walkthrough.js';
t.onload = async () => console.table(await walkthrough()); document.head.append(t);
```

If you add an exercise, add its solution to `tests/walkthrough.js`.

## Licence

MIT. See [LICENSE](LICENSE).
