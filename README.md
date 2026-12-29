# Pixelreach: camera placement planner for computer vision

**See what your AI model will get from a camera, before you buy or mount anything.**

[Try it in your browser](https://pixelreach.apollume.com/)

![The planner showing a loading yard. White ground is seen well, orange ground often is not.](docs/planner.png)

A 4K camera records a person 15 m away at about 145 pixels. Most detectors then shrink the frame
to 640 pixels, and 24 are left. The camera is fine and the model still misses people.

Pixelreach shows this for a whole site. Place cameras and walls, choose the model input, and see

- where the model gets enough pixels, on the ground in 3D
- the same person as the camera records them and as the model receives them, side by side
- which single change to try next: tiles, a larger input, another lens, another angle, one more
  camera, and what each one costs the model

It runs in the browser. There is no account and no server, and nothing you draw leaves your computer.

## Run it

You need Node.js 22.13 or newer, or 24.

```bash
npm install
npm run dev
```

Open the address that it prints. To build the site for any web server or folder:

```bash
npm run build    # writes dist/
npm run preview  # serves dist/ for a last look
```

## Use it

1. Pick an example, or start from an empty site and set its size in the Model tab, under
   "Change limits and site size".
2. Add blocks for walls, shelves and vehicles that hide things. Drag them in the 3D view, or type
   their position.
3. Add cameras. Set direction, tilt, field of view, height, resolution and shutter in the Site tab.
4. Choose the model input and what to look for in the Model tab.
5. If only some places matter, mark them with "Area that counts". Only those are then counted.
6. Press a suggestion under "What helps" to try it out on the site. Keep it, or go back. Lens,
   height and aim are worked out for the selected camera. Undo takes back any change.

Save writes a small JSON file. Copy link puts the whole plan inside the link. Print report gives a
page with the result, the camera list and the assumptions.

## How it decides

An object counts as seen when its box is at least 32 × 32 pixels in area at the model input and at
least 60% of it is in view. Both limits can be changed. [How it counts](docs/how-it-counts.md) has
every formula, where the 32 comes from and what is left out.

This is geometry, not a promise. It tells you whether the object is large enough. It does not know
your model, the light or the weather. Test with real pictures from the site before you buy.

## Other tools

For cable runs, storage, lens catalogues and quotes, use a CCTV planner. For sizing GPUs, see
[camera-calc](https://github.com/SergeyKrasnoslobodtsev/camera-calc), which also works out pixels at
the model input. Pixelreach is for the question in between: where on this site will the model see?

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md).

Created by [Zakariae Mrabet](https://github.com/zakarm) at [Apollume](https://apollume.com).
[MIT licence](LICENSE).
