# How it counts

All of this is in `src/core`, which has no dependency on the page. The numbers in the tests are worked
out by hand.

## 1. From the site to the frame

The lens is an ideal one without distortion, level with the horizon. With a frame `W` pixels wide and
a horizontal field of view `a`, the focal length in pixels is

```
f = (W / 2) / tan(a / 2)
```

A point at depth `d` along the viewing direction, `r` to the right and `u` up, lands at

```
x = W / 2 + f · r / d
y = H / 2 − f · u / d
```

The object is a box with a length, width and height. All eight corners are projected. The box around
them, cut to the frame, is roughly what a detector would draw.

**Object size** is the square root of that box's area. One number then works for people, who are tall,
and for cars, which are wide.

## 2. From the frame to the model

The frame is shrunk until its longest side fits the model input:

```
scale = min(1, input / max(W, H))
size at the model = size in the frame · scale
```

The limit of 1 is there because enlarging a small frame adds no detail.

**Tiles.** The frame can be cut into tiles that overlap by 20%. Each tile is shrunk on its own, so
objects stay larger. An object counts at tile size only when one tile holds it whole. The whole frame
is always passed as well, so that large objects are still found. That is why 3 × 2 tiles cost 7 passes.

## 3. In view

Nine points are checked on an upright plane through the middle of the object, square to the view:
three heights, at 10, 50 and 90%, and three positions across. A point is in view when it is inside the frame and no block is on the line from the
lens to the point.

## 4. The verdict

| Verdict | Rule                                                      | Colour |
| ------- | --------------------------------------------------------- | ------ |
| Good    | Enough of it in view, and at least the smallest size      | White  |
| Small   | Enough of it in view, and at least half the smallest size | Orange |
| Not     | Smaller than that, hidden, or outside the frame           | Dark   |

The defaults are 32 pixels and 60% in view.

**Why 32?** The [COCO benchmark](https://cocodataset.org/#detection-eval) calls objects under 32² pixels
small, and detectors usually score much lower on them than on larger ones. It is a starting point, not
a law. COCO measures the area of the object's outline, which is less than its box, so 32 on the box is a
little generous. If you know the size at which your own model starts to miss objects, use that.

An object that is longer than it is wide is tried in two directions, along the site and across it. The
worse one counts, and the sample in the 3D view turns to show it.

## 5. The site

The ground is split into cells of up to 10 m, about 7,000 at most. When areas are marked, only the
ground inside them counts, each area gets its own cells, and small areas get at least 48 where the
smallest cell of 0.25 m allows it. The object is placed in the middle of each cell and every camera
is asked. The best answer counts. Ground under blocks is left out.

## 6. Suggestions

Each suggestion changes one thing. For every kind of change a list of options is tried on a coarse
grid. The best three of each kind are measured again on the full grid, so the percentage you see is
the one you get. This finds good options, not always the best possible one.

- Lens, height and aim are tried for the selected camera, or for the first one.
- For the model input, only the next larger size is tried.
- New cameras are tried on the edge of the site and on the first six blocks that are tall enough, with
  the lens and height of the selected camera.

"Work for the model" is the number of input pixels for one frame of every camera, compared with now.
Real speed also depends on the model and the hardware.

## 7. Motion blur

For an object that crosses the view at speed `v` with an exposure time `t`:

```
blur in model pixels = v · t · (f / d) · scale
```

The Site tab names the longest shutter time that keeps this within one pixel. Blur is shown but does
not change the verdict.

## What is left out

- lens distortion, which matters most for very wide lenses
- light, noise, weather, video compression and focus
- slopes and floors: the ground is flat
- objects hiding each other, such as people in a crowd
- the model itself: two models with the same input size can differ a lot
