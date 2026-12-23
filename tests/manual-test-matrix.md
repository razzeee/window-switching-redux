# Manual Test Matrix

Run this matrix in a nested GNOME Shell 51 session where possible. Record the
result and relevant journal excerpt for every failure.

| Scenario | Expected result | Result |
|---|---|---|
| 1 window | One direct target; forward selects it | Not run |
| 2 windows | One tap selects the previous window | Not run |
| 3 windows from one app | All three windows appear separately | Not run |
| 4 windows from one app | The fourth window forms a group with one member | Not run |
| 5 windows from one app | The two older windows share an expandable group | Not run |
| 12 windows | Every frozen target fits | Not run |
| 30 windows | Every target fits; keyboard remains usable | Not run |
| Several windows from one app | One group contains only windows older than the three most recent | Not run |
| One window from many apps | Every window is a direct target, in most-recently-used order | Not run |
| `F1,T1,F2,B1,T2,F3` | Traversal matches the design sequence | Not run |
| Forward/reverse invocation and wrap | Reverse is the exact circular inverse | Not run |
| Current-workspace-only on/off | Candidate scope follows stock app setting | Not run |
| Two monitors with separate overlays off, including staggered or portrait layouts | The grid stays on the pointer's monitor at invocation. Other desktops stay clear. | Not run on hardware |
| Two monitors with separate overlays on | Each monitor shows its own windows. Tab follows the global order. Arrows cross between grids. | Passed with two virtual monitors on GNOME Shell 51.1 |
| Enter a group, then click the other monitor's dimmed background | Both grids return and the original group is selected. | Passed with two virtual monitors on GNOME Shell 51.1 |
| Close the last window on one monitor | That overlay disappears. Switching continues on the other monitor. | Passed with two virtual monitors on GNOME Shell 51.1 |
| Two mirrored displays with separate overlays on | Both displays show the same grid and selection. | Not run on hardware |
| Pointer on a different monitor than the focused window | Pointer's monitor wins, including after activating a window on another workspace/display; moving the pointer does not move the open switcher | Not run |
| No focused window | Switcher uses the pointer's monitor | Not run |
| Monitor disconnect, rotation, or resolution change while open/exiting | Presentation disappears synchronously without activation or stale modal capture | Not run |
| Panel/dock reserved-space change without a monitor change while open or during commit/cancel exit | Presentation disappears synchronously with no additional activation or stale grab; reopening uses the new work area | Not run |
| Small logical work area, including 448px height | Previews retain positive dimensions; top-level icons remain 80 logical pixels; entered-group icons fit narrow previews | Not run |
| Cross-workspace activation | Selected window's workspace activates | Not run |
| Minimized/sticky/unassociated windows | Each remains reachable | Not run |
| Unassociated window older than the three recent windows | Appears as an additional direct target, before app groups | Not run |
| Attached dialog | Parent is one target; dialog travels in preview | Not run |
| Nested attached dialogs | One root target; all attached surfaces stack correctly; forward invocation skips the current root | Not run |
| Close direct target | Its single representation disappears; no group member is promoted | Not run |
| Close grouped target | Selection follows traversal direction | Not run |
| Close newest group window | Group stays selected with next destination | Not run |
| Close an app's penultimate window, including a recent window | Remaining grouped window becomes a direct target in the group's position; selected group retains selection on that window | Not run |
| Close an entered app's penultimate window | Full composition returns with the surviving direct window selected; confirmation activates it | Not run |
| Fast modifier tap | Activation does not wait for animation | Not run |
| Switcher entrance | Visible desktop windows transform into the grid without a second desktop copy | Not run |
| Commit selected window/group | Visible windows return to desktop geometry; focus changes immediately | Not run |
| Held traversal | Every key press advances exactly one target | Not run |
| Forward rebound to Alt+Left or Alt+Space | Repeated presses advance forward without reversing or committing | Not run |
| Forward rebound to Alt+Menu or Alt+Shift+F10 | Repeated presses advance despite focused widget popup-menu handling | Not run |
| Modifier-free switching shortcut | No automatic timeout; navigation stays open until explicit confirmation or cancellation | Not run |
| Esc / Enter / Space | Esc leaves a group or cancels at top level; Enter and Space open a stack or activate a window | Not run |
| Mouse/touch target activation | Chosen target activates once | Not run |
| Click with small pointer movement inside target | Valid click still activates once | Not run |
| Press target, drag or slide outside, release/lift | Gesture cancels without activating | Not run |
| Press chevron, move just outside onto parent group, release | Neither group activation nor scope change occurs | Not run |
| Move pointer onto a direct target | Shared selection and title move to that target; exactly one target is highlighted | Not run |
| Pointer selection followed by keyboard navigation | Next/previous continues from the pointer-selected target within the current scope | Not run |
| Keyboard navigation with stationary pointer over another target | Keyboard selection remains; no independent hover outline appears | Not run |
| Open, animate, or rebuild beneath a stationary pointer | Selection does not change due to crossing/hover events | Not run |
| Move pointer onto empty space | Last selection remains | Not run |
| Hover/click a collapsed grouped preview | Hover selects the stack; click opens it at the top-left member | Not run |
| Hover an individual preview in an entered group | That window becomes the shared selection; keyboard continues from it | Not run |
| Collapsed group with one grouped window | No down-chevron appears; the selected group label sits below the app icon without a gap for the arrow | Not run |
| Collapsed group with multiple windows | The icon shows the group count. A clickable down-chevron sits below the icon. Selecting the group shows the app name below the chevron. | Not run |
| Multi-window group icon | The app icon and chevron are centered beneath the complete preview cluster | Not run |
| Enter group by key/chevron | Group windows form centered overview-style rows; surrounding targets dim in place | Not run |
| Accessible selection and scope | Selected target has key focus; background targets remain visible but inactive and unfocusable | Not run |
| Accessible chevron focus and held confirmation | Focus alone preserves scope; Enter/Space operates the visible chevron once; holding the key does not activate a window | Not run |
| Orca navigation and confirmation | Names, selected target and group context are announced; confirmation activates the announced destination | Not run |
| Entered group window title | Only the selected member shows a title; moving selection does not move the previews | Not run |
| Leave group by Esc or background click | Full frozen composition returns and the selected group title fades in near its destination | Not run |
| Tab / Shift+Tab in either view | Move through the visible rows in order or reverse, wrapping at the ends even when desktop placement differs from recency | Not run |
| Close button | Only the selected closable window without an attached dialog shows ×; clicking requests closure without activating the preview | Not run |
| Arrow keys in either view | Left/Right follow displayed row order; Up/Down select the closest horizontal match in the adjacent row and wrap at the edges | Not run |
| Entered group chrome | Each preview has an overlapping app icon; only the selected preview has a focus outline | Not run |
| Reverse group transition | Geometry continues from its interpolated position without jumping | Not run |
| Single representation through group transition | Each window keeps the same live preview | Not run |
| Interrupt group transition | Reversing, committing, or cancelling leaves no jumps or stale source suppression | Not run |
| Close entered group window | Gallery rebalances and scoped selection advances | Not run |
| Close final entered window | Full composition returns without stale actors or chevrons | Not run |
| Animations disabled | Enter, leave, and removal apply synchronously | Not run |
| Long selected title | Pill is centered, natural-width, ellipsized, and preview-constrained | Not run |
| Client changes a title while open or animating | Its label and accessible name update without changing selection or interrupting animations | Not run |
| Long title after repeated enter/leave and interrupted transitions | Title grows with the preview instead of retaining its previous width | Not run |
| Rebuild or disable while pointer is over a grouped preview | No cross-actor hover callbacks or destroyed-actor errors; rebuild does not steal selection | Not run |
| Window preview corners | Native corners, transparent edges and shadows remain visible through transitions | Not run |
| Focus at 100%, 200%, and fractional scale | The inner border edge clears the visible frame (all rotated frames for a collapsed stack) by 4 logical pixels | Not run |
| System modal while open or exiting | Session releases its grab; active presentation or detached exit animation is destroyed synchronously | Not run |
| Lock/unlock | No stale actor or input capture remains | Not run |
| Disable while open | UI and grab are synchronously destroyed | Not run |
| Shell theme change | Selection remains visible | Not run |
| Repeated enable/disable | Stock switching works after every disable | Not run |
| Competing switcher extension | Last-writer-wins limitation is observed | Not run |

## Automated Coverage

On 2026-11-07, all 245 Node tests and the full headless GNOME Shell/Mutter 51.1
suite passed. New closure regressions cover single-window application collapse,
selection retention, leaving an entered group, and confirmation. The Shell suite
also closes real client windows until one remains and verifies direct selection.
Physical-desktop scenarios above remain unverified.

The revised switcher was exercised on GNOME Shell/Mutter 51.0 on 2026-09-25
in a Fedora 45 Podman container with software rendering and a headless monitor.
The host remains on Shell 50.5. The container supplies mock login and power
services, so these runs do not validate physical lock, suspend, or power behavior.
Six-target grid and edge-context captures were also inspected using helper
windows and two synthetic application identities.
`npm test` passed all 235 tests, and `npm run test:shell` completed the full
GNOME 51.0 suite. The container emitted desktop-service and background warnings;
the suite reported no JavaScript exceptions or GJS critical diagnostics.
These checks complement, rather than complete, the physical-desktop matrix:

- Real virtual keyboard, pointer, and touchscreen events exercise shared
  selection, valid clicks with small movement, cancelled slides, chevrons,
  rebound Alt+Menu, modifier release, and explicit confirmation.
- Stage pixel reads verify that an owned presentation removes its source's
  desktop copy while preserving live clone content, and that releasing it
  restores the desktop pixels. Minimized preview pixels remain available
  without unminimizing the source. Source destruction releases the preview.
  The live-content fixture changes a colored actor inside a real window actor;
  it does not measure a continuously animating client application's frame rate.
- A two-window Shell regression checks actual preview paint order against
  compositor stacking during entrance, confirmation, quick switching, and a
  restack arriving during exit. A Node lifecycle check verifies that destroying
  the exiting view disconnects its desktop-stacking subscription. Re-recorded
  keyboard usage confirms that quick switching no longer flashes an unrelated
  foreground window before revealing the activated one.
- The actual controller/session handles Escape, system-modal interruption,
  final-window closure, rapid reopen, and disable during open/exiting states.
- Real system modals interrupt active sessions and detached commit/cancel exits.
  Selected entered-group window closure preserves scope and selects a survivor.
  While disabled, both stock switching bindings open the real stock popup and
  activate a different window before the extension is re-enabled.
- Monitor cancellation uses an injected `monitors-changed` signal on one
  headless monitor. Focus/visibility assertions do not constitute an Orca test.
- Node controller tests inject `workareas-changed` independently of monitor changes
  and cover active/exit cancellation, repeated notifications, reopening, and disconnect cleanup.
- Local `Atk.Component.grab_focus()` on a nonselected target updates selection
  and the activation destination for both Enter and modifier release. This does
  not test the AT-SPI bridge or screen-reader announcements.
- ATK focus on icon bins, icons, and title text normalizes to the owning target
  before confirmation. Visible chevrons retain focus and confirmation operates
  them without activating a window. Scope changes restore target focus; hidden
  chevron focus requests normalize to the selected target.
- Real held Return/Space input produces autorepeat events without committing
  after chevron activation. Return, keypad Enter, and Space use virtual input;
  ISO Enter uses a captured-event fixture because the headless keymap lacks it.
- Three real minimize/activate cycles verify that the exit preview destination
  matches the restored window's buffer rectangle, not its unminimize transform.
- ATK focus on a collapsed grouped preview selects and focuses its app group
  without entering it; Enter opens the group and modifier release activates its newest window.
- Real pointer clicks on the lower half of direct-window icons and selected
  titles activate their target; dragging outside cancels those clicks.
- Resizing a real helper window during a modifier-free session updates the
  preview aspect ratio without changing selection. The fixture restores its
  original frame and keeps the helper alive through its D-Bus interface.
- `npm test` additionally covers nested attached-dialog normalization/stacking,
  no-modifier deadlines, controller signal ownership, and shared-grid layouts
  using pure functions and stubbed GNOME APIs.
- Node regressions cover urgent-window MRU ordering, attached-dialog movement,
  entered-group geometry updates, and pending geometry-source cleanup.
- Node regressions also cover outlying attached-dialog destruction in full and
  entered layouts, and nonoverlapping direct-window icons for narrow previews.
- The Shell suite changes the live theme context to 200% scale and a larger font,
  checking icon/control backing sizes and title allocations in full and entered
  layouts without rebuilding clones. It restores the original scale and font.
  This is not a physical mixed-DPI or fractional-scaling test.
- Node regressions cover 30-day MRU intervals with and without timestamp rollover,
  scale-2 layout containment, and pending theme-refresh cleanup on exit/destruction.
- Node geometry regressions retain a closing dialog's own rectangle after compositor
  lookup becomes null while its clone survives. Full and entered galleries ignore
  source transforms; unchanged buffer notifications preserve active transitions.
  Entrance still uses transformed geometry, and exit still uses buffer rectangles.
- Node preview regressions cover edge placement with animations on/off, backing
  resize, interrupted return, and returning visible desktop windows on exit.
- Real preview wrappers and their `Clutter.Clone` children remain mapped through
  group entry and return. Edge targets are nonreactive and unfocusable. Rebuilding
  target controls retains the same live previews. These checks do not measure
  client suspension, power use, or physical animation appearance.
- A real `Meta.Window` title-signal fixture updates its St label and local
  ATK names, retargets active label animation endpoints, and preserves preview
  animations. It emits `notify::title` rather than renaming a client window.
  Node regressions additionally verify subscription and pending-refresh cleanup.
