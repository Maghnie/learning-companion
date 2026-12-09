## Sketchbook Visual Identity From Hand-Drawn Assets

### Status
Accepted

### Context
A stock dashboard look says nothing about learning. The app is about a learner's own progress, kept private in their own browser, which is closer to a personal sketchbook than to an analytics product.

### Decision
The visual identity comes from two coloured-pencil drawings made for the app: a hot-air balloon whose gores are filled with numbers, operators and shapes, and a tree in a spiral-bound sketchbook.

- Pieces of the drawings are used as they are, cut from the photographs (`src/assets/sketch/`), never redrawn as vector art: the balloon and tree as cut-outs, the gores as tiling ribbons, the spiral binding, a leaf sprig and the paper's grain.
- The palette is sampled from the drawings: paper and graphite for surfaces and text, leaf teal as primary, the balloon's magenta as accent, its green and orange for success and warning. Every text colour stays at least 5:1 on every surface, in both themes.
- The colours are CSS custom properties in `src/app/index.css`, redefined for dark mode and fed to Tailwind's theme, so components use utility classes and never a literal colour. No component library.
- The navigation is the sketchbook's bound edge: a sidebar with the photographed spiral on wide screens, a top bar bound along its lower edge on narrow ones. One `<nav>` serves both.
- Lexend, for its readability research, with its width axis exposed in Settings.
- Images are files on the app's origin, never inlined as `data:` URIs, so the CSP (`default-src 'self'`) keeps holding.

### Consequences
- **Easier:** The app has a look of its own that matches its subject, and one set of variables drives every component in both themes.
- **More difficult:** The textures are photographs, about 450 kB of WebP in total. Changing a drawing means re-cutting the assets (`src/assets/sketch/README.md`). Pencil on paper is drawn for a light page, so each drawing and ribbon has a second, dark-page cut (`*-dark.webp`): strokes only, paper transparent, each stroke keeping its hue with its lightness lifted. That doubles the assets, but only the current theme's are fetched.
