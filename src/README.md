# `src`

A Vite + React + TypeScript single-page app: load and scrub an export, then read the dashboard.

## Pages

```mermaid
C4Component
    title Pages (src/features)

    Container_Boundary(ui, "React + Tailwind") {
        Boundary(layout, "Layout / SiteFooter", "navigation to every page, theme toggle, footer") {
            Component(home, "Home", "Home", "What the app does and where to start")
            Component(info, "Help / About", "HelpPage / AboutPage", "FAQ; the ideas and design behind the app")
            Component(settings, "Settings", "SettingsPage", "Learning goal, theme, font width, clearing the data")
            Component(dashboard, "Dashboard", "DashboardPage / insights/", "Course progress, level accuracy, what to work on, study rhythm")
            Component(loadPage, "Data", "LoadPage / ScrubSummary", "Pick or drop an export, scrub it in the browser, review what was kept")
            Component(deleteModal, "Clear data", "DeleteConfirmModal", "Confirms clearing the loaded export")
        }
    }

    Rel(home, loadPage, "Links to")
    Rel(loadPage, dashboard, "Analysis ready")
    Rel(loadPage, deleteModal, "Clear data")
    Rel(settings, deleteModal, "Clear data")

    UpdateRelStyle(loadPage, dashboard, $offsetX="-10", $offsetY="-20")
    UpdateRelStyle(loadPage, deleteModal, $offsetX="-5", $offsetY="-20")
    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

The Layout boundary stands for the page frame: its navigation links to every page (Home, Data, Dashboard, Help, About and Settings), and it holds the theme toggle and the footer. Drawing that as one arrow per page would cross the others, so the frame is drawn around them instead.

## Modules

Code is grouped by what it is for. Features use `data/` and `ui/`; `data/` and `ui/` never import a feature. Features don't import each other, with one exception: the About page shows the dashboard's real time-of-day dial, so it uses `dashboard/insights/`.

- **`app/`**: the entry point (`main.tsx`), routes (`App.tsx`), the page frame (`Layout`, `SiteFooter`) and global styles.
- **`features/`**: one folder per page, holding its components, its helpers and its user-facing text (`*-strings.ts`):
  - `dashboard/` (with `insights/` for the charts), `load/` (the Data page), `settings/`, `home/`, `help/`, `about/`.
- **`data/`**: the browser-only data layer: the load pipeline and its worker, zip listing, the in-memory store, the analytics, the hooks the pages read them through (`useAnalytics.ts`), and state shared across pages (learning goal, the clear-data warning choice, the "analysis ready" flag).
- **`ui/`**: pieces shared by several pages: icons, sketch art, the theme (context, toggle, tokens) and the clear-data dialog.
- **`scrubber/`**: turns export files into the pseudonymized node/edge payload ([README](scrubber/README.md)).
- **`assets/`**: fonts and the hand-drawn images.
