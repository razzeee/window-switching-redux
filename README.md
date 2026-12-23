# Window Switching Redux

Switch straight to one of your three most recent windows, even when several belong
to the same app. This GNOME Shell 51 extension puts live window previews under
your usual application-switching shortcut.

Here, 11 windows are open across seven apps. The wallpaper at the top left was
used recently, so you can switch to it directly. The four older images share
the Image Viewer stack at the bottom right. Apps with just one window, like
Calculator, keep their own preview.

![Window switcher showing seven individual previews and a selected Image Viewer stack](docs/screenshots/window-switcher.png)

## Try it

You need **GNOME Shell 51**, npm, and `gnome-extensions`. From the repository root:

```sh
npm run pack
gnome-extensions install --force dist/window-switching-redux@razzeee.github.io.shell-extension.zip
```

Log out and back in after installing or updating, then enable the extension:

```sh
gnome-extensions enable window-switching-redux@razzeee.github.io
```

Press and release your **Switch applications** shortcut to return to the previous
window. Hold the modifier instead to browse. By default, the picker opens on the monitor
under your pointer. It follows GNOME’s `current-workspace-only` app-switcher
setting and can select windows on other monitors.

Turn on **Separate Overlays by Monitor** in the extension's preferences to show
each window on its own monitor. The switcher still picks the three most recent
windows across all monitors. Tab keeps the same order. Use the arrow keys to
move to a neighboring monitor.

## Find a window

The badge on a stack’s app icon counts only the windows in that stack.
Press **Enter** on the stack to pick a window by sight. If you already want the
most recently used window in that stack, just release the switching modifier.

![Expanded Image Viewer stack with four wallpaper previews and Fold selected](docs/screenshots/image-viewer-stack.png)

| While the picker is open | What happens |
| --- | --- |
| Tab / Shift+Tab | Move forward or back through the previews, wrapping at either end. |
| Left / Right | Move through the row. At its edge, cross to a neighboring overlay if one is visible in that direction, or continue in row order. |
| Up / Down | Pick the nearest preview in the row above or below. At the top or bottom, cross to a neighboring overlay in that direction or wrap within the grid. |
| Enter, Space, or click on a stack | Open the stack with its newest window selected. |
| Esc inside a stack, or click the dimmed background | Return to the grid with the stack selected. |
| Release the switching modifier | Focus the selected window, or the newest window in the selected stack. |
| Enter, Space, click, or tap on a window | Focus that window. |
| Click the selected window’s close button | Ask the app to close that window. |
| Esc in the main grid | Cancel and return to where you started. |

Hover to select a preview, then keep navigating from there with the keyboard.
Both your forward and backward **Switch applications** shortcuts work; the
extension leaves `Alt+Esc` alone. If your shortcut has no modifier, confirm
your choice with Enter or cancel with Esc.

## Limits and troubleshooting

- Every preview stays on screen. With many windows or a small monitor, the
  previews can get hard to click; use the arrow keys to reach them.
- Use one application-switcher extension at a time. If you see a different
  switcher, disable the competing extension and re-enable this one. Disabling
  Window Switching Redux restores GNOME’s built-in app switcher.
- If the extension is missing after login, check `gnome-shell --version`.
  To follow Shell diagnostics, run `journalctl --user -f -o cat /usr/bin/gnome-shell`.

To remove it:

```sh
gnome-extensions disable window-switching-redux@razzeee.github.io
gnome-extensions uninstall window-switching-redux@razzeee.github.io
```

## Development

Run `npm test` with Node.js 22.15 or later for the model, layout, and input
tests. `npm run test:shell` builds the extension and exercises it in an isolated
headless GNOME Shell 51 session. It also needs `gnome-shell-test-tool`,
`dbus-run-session`, and `gnome-extensions`.

See the [switching model](CONTEXT.md) for ordering and selection rules. The
[manual test matrix](tests/manual-test-matrix.md) tracks checks that still need
a desktop or hardware, including Orca, fractional scaling, and monitor hotplug.

This is a personal prototype with AI-generated source. Before submitting it to
extensions.gnome.org, the maintainer must understand and review the JavaScript,
be able to maintain it, and manually remove the generated-code notices.

Licensed under [GPL-2.0-or-later](COPYING). See the [copyright notice](LICENSE).

Wallpaper artwork in the screenshots is from [GNOME Backgrounds](https://gitlab.gnome.org/GNOME/gnome-backgrounds):
*Amber*, *Dithered Sun* (Tobias Bernard), and *Fold*, *LCD Rainbow*, and *Pills*
(Jakub Steiner). See [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
