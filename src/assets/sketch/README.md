# Sketch assets

Every image here except the icons is cut from photographs of two
coloured-pencil drawings made for the app by the artist Najlaa Kamel Farhat
(NKF, credited in the site footer): a hot-air balloon whose gores are filled with numbers,
operators, letters and shapes, and a tree in a spiral-bound sketchbook.
Nothing is redrawn digitally: the files are crops of the photos, with the
paper's lighting evened out and, where noted, the paper made transparent.

The drawings and every file cut or made from them (all of these except the
`icon-*` files, plus `public/favicon.svg`, `public/favicon.png` and
`public/og-image.jpg`) are licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), not
MIT. Each file names the artist and the licence in its own metadata: EXIF
Artist and Copyright, and XMP (`dc:creator`, `dc:rights`, `cc:license`);
the SVG in a `<metadata>` element. Regenerating a file (`make_favicon.py`,
`make_rope.py`, `add_dividers.py`) or adding a cut writes it without them,
so mark it again, for example with [ExifTool](https://exiftool.org/):

```bash
exiftool -overwrite_original -EXIF:Artist="Najlaa Kamel Farhat" -EXIF:Copyright="Copyright Najlaa Kamel Farhat. Licensed under CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/" -XMP-dc:Creator="Najlaa Kamel Farhat" -XMP-dc:Rights="Copyright Najlaa Kamel Farhat. Licensed under CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/" -XMP-xmpRights:Marked=True -XMP-xmpRights:WebStatement="https://creativecommons.org/licenses/by-sa/4.0/" -XMP-cc:License="https://creativecommons.org/licenses/by-sa/4.0/" -XMP-cc:AttributionName="Najlaa Kamel Farhat" <file>
```

| File                             | What it is                                                                                                                                                                                    | Used in                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `balloon.webp`                   | The whole balloon, cut out with a margin of its own paper; every gore seam carries a yellow-green divider (`scripts/add_dividers.py`)                                                         | Navigation mark (drifting), Home hero                                                 |
| `tree.webp`                      | The whole tree, cut out the same way                                                                                                                                                          | Home privacy section                                                                  |
| `branch.webp`                    | The canopy's outer edge from the close-up of its right half, mirrored; cut only where the panel's border hides it                                                                             | Home privacy panel, reaching in from its edge                                         |
| `band-ops(-v).webp`              | The magenta "+ - x =" gore, straightened, paper transparent                                                                                                                                   | `.sketch-ribbon.ribbon-ops`                                                           |
| `band-numbers(-v).webp`          | The green numbers gore                                                                                                                                                                        | `.ribbon-numbers`, `.sketch-title` and `.sketch-underline`                            |
| `band-shapes(-v).webp`           | The orange shapes gore                                                                                                                                                                        | `.ribbon-shapes`                                                                      |
| `rope.webp`                      | Two of the balloon's rigging ropes, paper transparent, straightened, chained end to end, twisted round each other and laid along a path traced from a pencil sketch (`scripts/make_rope.py`)  | Home: the balloon's tether, with the questions on it                                  |
| `sprig.webp`                     | One leaf sprig of the tree, paper transparent                                                                                                                                                 | Home privacy list bullets                                                             |
| `spiral-h.webp`, `spiral-v.webp` | The sketchbook's spiral binding                                                                                                                                                               | Header binding (`.sketch-spiral-*`)                                                   |
| `paper-grain.webp`               | The tooth of a blank stretch of the sketchbook paper                                                                                                                                          | Page and card backgrounds                                                             |
| `icon-*.webp`                    | Hand-drawn icons (cloud, folder, chart, download, gear, trash, tray, box, book, retry; bulb, moon, laptop for the light, dark and system modes), alpha only, 128 px, masks in the text colour | `SketchIcon` (`.sketch-icon`): step cards, menu, settings, download and clear buttons |

The `icon-*.webp` files are hand-drawn icons by
[dhtgicon on Flaticon](https://www.flaticon.com/authors/dhtgicon), used under Flaticon's
licence with attribution (credited in the About page's Visual design
section, as Flaticon allows for a credits section). They are the PNGs' alpha channel only, scaled to 128 px, so
`SketchIcon` can use them as masks filled with the text colour.

The favicon (`public/favicon.svg`, with `public/favicon.png` as its
fallback) is the balloon's envelope, cut by `scripts/make_favicon.py`.

The `-v` files are the same gores upright, for vertical ribbons. Each band
and the binding tile seamlessly along their length.

The `-dark` files are the dark-page cuts of the balloon, tree, branch,
bands, rope and sprig: strokes only (paper transparent), each stroke's hue kept and its
lightness lifted in Lab (L = 52-58 + about 0.4 L, chroma x1.1-1.15), so
graphite, deep teal and magenta stay visible on the dark page. The bands'
faintest alpha (the paper's tooth) is dropped so they carry no grey haze.
`SketchArt` and the `.dark` rules in `index.css` pick the cut by theme.
The large dark cuts use lossy alpha (quality 70), which keeps them about
40% smaller with no visible difference.

The palette in `index.css` is sampled from the same drawings: paper and
graphite, the tree's teal leaves and bark, the balloon's magenta, green and
orange.

How they were made: photos rotated upright, paper illumination estimated
from brightness with a large grey dilation plus blur and divided out, then
one global white balance taken from the blank paper. (Estimating each colour
channel locally instead would treat wide single-colour areas, like the
balloon's pale outer gores, as paper and erase them.) Cut-outs get an alpha
mask of the drawing's filled, smoothed outline; the bands, sprig, binding
and grain a colour-to-alpha against white. Bands were straightened by
fitting a quadratic to the centre line of their pencil hue, then
cross-faded end to end to tile.
