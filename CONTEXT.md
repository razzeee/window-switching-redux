# Window Switching

This context describes the user-visible concepts in a mixed window and application switcher for GNOME Shell.

## Language

**Monitor overlay**:
A grid of targets for eligible windows on one monitor. A window belongs to the
monitor it occupied when the switching session began. Mirrored displays share one grid.

**Window**:
An individual open application surface that can receive focus.

**Recent window**:
One of the four highest-ranked candidate windows in the most-recently-used order
across all monitors.
_Avoid_: Exposed window, ungrouped window

**Direct window target**:
A switcher target representing one recent window, or an older window from a
single-window application or without an associated application, independently
of any application group.
_Avoid_: Window item, thumbnail

**App group target**:
A switcher target representing the windows outside the recent four belonging to
one eligible application. Selecting it emphasizes the group as a whole;
activating it focuses the group's newest surviving window. In a monitor overlay,
the target represents only that application's grouped windows on that monitor.
_Avoid_: Older-window group, app icon

**Grouped window target**:
A switcher target representing one window within an app group target. Recent
windows never also appear as grouped window targets.
_Avoid_: Child item, nested window

**Eligible application**:
An application with multiple candidate windows and at least one window outside
the four recent windows. Its app group target contains only those older windows.
The switcher counts windows across all monitors. A group can contain one window
if the application's other windows are recent or belong to another monitor overlay.

**Switching session**:
The interval from invoking a switching shortcut until a target is activated or
switching is cancelled. Its window set and most-recently-used ranking are fixed
when it begins, except that closed windows cease to be targets. If an application
is reduced to one window, its group becomes a direct target in the same position.
An entered group then returns to the full composition with that window selected.

**Starting window**:
The focused window when a switching session begins. Its direct window target
is skipped on forward invocation but remains reachable by wrapping around.

**Switcher target**:
A selectable destination in the switcher. A target is a direct window target,
an app group target, or a grouped window target. Each window belongs to either
an individual target or a group. Releasing the switching modifier on a group activates its newest member; confirming the group opens it.
_Avoid_: Item, entry

**Selection**:
The single highlighted target across all visible overlays. Confirming a window
activates it. Confirming a group opens it. Keyboard
navigation and pointer movement update the same selection. The next keyboard
move continues from the pointer-selected target. A stationary pointer does not
change selection when the presentation moves beneath it.

**Navigation scope**:
The set of targets available for selection. In the full composition, these are
direct window targets and app group targets. An entered group exposes only its
grouped window targets. Hovering a preview in a collapsed group selects the
group without entering it. Entering a group in a monitor overlay restricts
selection to that group's local members.

**Dimmed grid**:
The inactive top-level targets that remain in place behind an entered group. They preserve the surrounding grid's spatial context
but cannot receive selection or activation until the group is left.

**Traversal sequence**:
The circular order within a navigation scope. At invocation, the four recent
windows come first, then older individual windows, then app groups ordered by
their newest member. The default shared grid keeps surviving groups in place
when a window closes. With separate monitor overlays, the newest surviving
member determines each group's place in the shared sequence. Each overlay
displays its targets in that relative order, in rows that read from top left
to bottom right. Inside a group, windows follow recency order.
_Avoid_: Tab order, focus order
