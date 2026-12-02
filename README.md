# Window Switching Redux

A GNOME Shell 51 extension that combines recent-window switching with application
groups. Reach your four most recent windows directly, or enter a group to choose
from its remaining windows.

This is a behavioral prototype, not an EGO-ready release. The source is
AI-generated. Do not upload it to extensions.gnome.org unless you understand the
JavaScript and can maintain it. Before submission, the maintainer must review the
source and manually remove the generated-code notices.

## How It Works

The top level contains three kinds of targets:

1. Your four most recent windows, each selectable directly.
2. Older windows from single-window apps or without an associated application,
   also selectable directly.
3. Application groups for apps with multiple candidate windows and at least one
   window outside the recent four.

Each window appears once. Application groups contain only windows outside the
recent four, and groups are ordered by their newest remaining member. Releasing
the switching modifier on a collapsed group focuses that member.

The rows read left to right in the order listed above. GNOME Shell’s overview
layout uses the window sizes to choose row breaks and scale the previews.
A collapsed group takes one slot based on its front window. App icons use
the overview shadow and are 64 logical pixels wide at the top level. Inside a
group, an icon can shrink to fit its preview. Visible desktop windows animate into the picker while
their original desktop painting is suppressed, then return on dismissal.

Entering a group arranges its remaining windows newest first in rows over the dimmed
grid. Each window shows its app icon; only the selected window shows its title.
Previews retain their native shadows. The 3-pixel white focus outline sits 4 logical pixels
outside the window frame, or outside all member frames for a collapsed stack.
The selected window has an Overview-style close button unless it cannot close
or has an attached dialog. Click the dimmed background or press Esc to return to the stack.

The set of targets stays fixed while the switcher is open, except that closed windows
are removed. Navigation follows the current layout if the previews move. If an app
is reduced to one window, its group becomes a direct target. An entered group returns to the full grid with that window
selected. Forward invocation skips the starting window so a quick switch takes
you to the previous one. Attached dialogs share their root window's target.

The switcher follows GNOME's existing `current-workspace-only` app-switcher
setting. It appears on the pointer's monitor at invocation, independently of
the focused window or workspace. Windows on other monitors remain selectable without
dimming those desktops. Monitor or work-area changes dismiss the switcher;
invoke it again to use the new layout.

## Install

Requires **GNOME Shell 51** and the `gnome-extensions` command. To build from this
checkout, you also need npm to run the packaging script.

From the repository root:

```sh
npm run pack
gnome-extensions install --force \
  dist/window-switching-redux@razzeee.github.io.shell-extension.zip
```

After installing or updating, restart your Shell session to load the extension
code. On Wayland, log out and back in. Then enable it:

```sh
gnome-extensions enable window-switching-redux@razzeee.github.io
```

## Controls

Use your configured GNOME application-switching shortcuts. The extension replaces
`switch-applications` and `switch-applications-backward` without changing their
accelerators. `Alt+Esc` is unchanged.

| Input | Action |
|---|---|
| Forward / backward switching shortcut | Open on the usual quick-switch target, then move in displayed row order |
| Left / Right | Move left / right in displayed row order, wrapping at the ends |
| Up / Down | Select the nearest window or stack in the row above / below, wrapping between the first and last rows |
| Enter, Space, or click a stack (including its chevron) | Open the group and select its top-left window |
| Tab / Shift+Tab in either view | Move forward / backward in displayed row order, wrapping at the ends |
| Esc inside a group, or click the dimmed background | Return to the selected stack |
| Move the pointer over a target | Select it without activating it |
| Click or tap an individual window | Activate it |
| Click × on the selected window | Request that window to close |
| Release the switching modifier | Activate the selected target |
| Enter or Space on a window | Activate the window |
| Esc at the top level | Cancel switching |

Return, keypad Enter, and ISO Enter all work as confirmation keys. Configured
switching shortcuts take precedence except for Esc in either scope and Tab, Shift+Tab, Left and Right inside a group. A shortcut without a
modifier leaves the switcher open until you confirm or cancel; there is no timeout.

Keyboard and pointer share one selection. After hovering a target, keyboard
navigation continues from there. A stationary pointer does not steal selection
when the switcher opens or animates, and moving onto empty space keeps the last
selection.

Hovering a preview in a collapsed group selects the whole group. Click it to
choose an individual window. Releasing a click or
touch outside the pressed control cancels that gesture without activation.

### Other Switcher Extensions

Avoid enabling multiple extensions that replace the application switcher. GNOME
Shell has no previous-handler stack, so the last extension to register a handler
wins. Disabling this extension restores the stock GNOME app switcher, not another
extension's overwritten handler.

## Development

Run model, layout, and stubbed Shell-input tests with Node.js 22.15 or later:

```sh
npm test
```

For integration tests, you also need GNOME Shell 51, `gnome-shell-test-tool`,
`dbus-run-session`, and `gnome-extensions`:

```sh
npm run test:shell
```

This command builds the package and runs an isolated headless Shell session.
The suite covers real previews, keyboard and pointer input, group navigation,
activation and cancellation, accessibility focus, animation interruption, and
disable/re-enable. It rejects JavaScript exceptions and GJS critical diagnostics;
other warnings remain visible for review.

Automated checks do not establish Orca usability, physical mixed-DPI behavior,
or monitor hotplug behavior. Some scenarios use injected signals or controlled
content rather than real client or hardware changes. Use the
[manual test matrix](tests/manual-test-matrix.md) for desktop validation.

To build and inspect the installable ZIP:

```sh
npm run pack
unzip -l dist/window-switching-redux@razzeee.github.io.shell-extension.zip
```

The package includes the runtime modules, metadata, stylesheet, and license files.
Tests, plans, and research are excluded.

See [CONTEXT.md](CONTEXT.md) for the switching model and terminology, and the
[manual test matrix](tests/manual-test-matrix.md) for runtime validation status.

## Known Limitations

- GNOME Shell 51 only. The implementation uses private Shell JavaScript APIs.
- Every target stays visible. At high window counts or in small work areas,
  previews and hit areas shrink; keyboard traversal remains the supported path.
  A usable overflow policy is still needed.
- Orca announcements and navigation still need manual validation, as do large
  text, high-contrast themes, fractional scaling, and physical multi-monitor use.
- Hardware checks for hotplug, lock/unlock, suspend/resume, nested dialogs, and
  interrupted animations remain outstanding. Frame times and memory also need
  profiling across repeated sessions and large window counts.

## Troubleshooting

If the extension does not appear after installation, restart your Shell session
and check that you are running GNOME Shell 51. If another switcher appears,
disable competing switcher extensions.

Follow Shell logs with:

```sh
journalctl --user -f -o cat /usr/bin/gnome-shell
```

## Remove

```sh
gnome-extensions disable window-switching-redux@razzeee.github.io
gnome-extensions uninstall window-switching-redux@razzeee.github.io
```

## License

GPL-2.0-or-later. See [LICENSE](LICENSE) for the copyright notice and
[COPYING](COPYING) for the full license text.
