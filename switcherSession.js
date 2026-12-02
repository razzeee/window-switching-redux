// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {
    getGroupIndices,
    getInitialSelection,
    getScopedRemovalSelection,
    getTopLevelIndices,
    moveInScope,
    removeWindowFromTraversal,
} from './windowModel.js';
import {SwitcherView} from './switcherView.js';

function primaryModifier(mask) {
    let primary = 0;
    while (mask > 0) {
        primary = mask;
        mask &= mask - 1;
    }
    return primary;
}

export const SwitcherSession = GObject.registerClass(
class SwitcherSession extends St.Widget {
    _init({targets, startingWindow, direction, modifierMask, timestamp, onFinished}) {
        super._init({reactive: true, can_focus: true, track_hover: false});

        this._targets = targets;
        this._selectedIndex = getInitialSelection(targets, startingWindow, direction);
        this._enteredApplication = null;
        this._lastDirection = direction;
        this._modifierMask = primaryModifier(modifierMask);
        this._timestamp = timestamp;
        this._onFinished = onFinished;
        this._grab = null;
        this._view = null;
        this._windowSignals = new Map();
        this._closeRequests = new Map();
        this._dialogSignal = 0;
        this._restackedSignal = 0;
        this._pointerPosition = global.get_pointer().slice(0, 2);
    }

    start() {
        this.set_size(global.stage.width, global.stage.height);
        Main.uiGroup.add_child(this);

        this._view = new SwitcherView(this._targets, {
            confirmTarget: (index, timestamp) => this._confirmIndex(index, timestamp),
            enterGroupRequested: application => this._enterGroup(application),
            leaveGroupRequested: () => this._leaveGroup(),
            pointerMoved: (index, event) => this._onPointerMotion(index, event),
            targetFocused: index => this._selectIndex(index),
            closeRequested: index => this._requestClose(index),
        });
        this.add_child(this._view);
        this._view.build();
        this._connectWindowSignals();

        this._grab = Main.pushModal(this);
        this._view.setSelection(this._selectedIndex);

        if (this._modifierMask !== 0) {
            const [, , modifiers] = global.get_pointer();
            if ((modifiers & this._modifierMask) === 0)
                this._finish(true, false, global.get_current_time());
        }
    }

    _connectWindowSignals() {
        this._dialogSignal = global.display.connect('window-created', (_display, dialog) => {
            const parent = dialog.get_transient_for();
            if (this._closeRequests.has(parent)) {
                this._focusCloseConfirmation(dialog);
            } else if (dialog.is_attached_dialog() && this._windowSignals.has(parent)) {
                this._view.refreshCloseButton();
            }
        });
        this._restackedSignal = global.display.connect('restacked', () => this._view.refreshCloseButton());
        const windows = new Set();
        for (const target of this._targets) {
            if (target.kind === 'app-group') {
                for (const record of target.windows)
                    windows.add(record.window);
            } else {
                windows.add(target.window);
            }
        }

        for (const window of windows) {
            const signal = window.connect('unmanaged', () => this._removeWindow(window));
            this._windowSignals.set(window, signal);
        }
    }

    _disconnectInput() {
        if (this._dialogSignal !== 0) {
            global.display.disconnect(this._dialogSignal);
            this._dialogSignal = 0;
        }
        if (this._restackedSignal !== 0) {
            global.display.disconnect(this._restackedSignal);
            this._restackedSignal = 0;
        }
        for (const timer of this._closeRequests.values())
            GLib.source_remove(timer);
        this._closeRequests.clear();
        if (this._grab !== null) {
            const grab = this._grab;
            this._grab = null;
            Main.popModal(grab);
        }
        for (const [window, signal] of this._windowSignals)
            window.disconnect(signal);
        this._windowSignals.clear();
    }

    advance(direction) {
        if (this._grab === null)
            return;

        const indices = this._view.navigationRows.flatMap(row => row.map(target => target.index));
        this._moveSelection(moveInScope(this._selectedIndex, direction, indices), direction);
    }

    _moveSelection(index, direction) {
        this._pointerPosition = global.get_pointer().slice(0, 2);
        if (index !== this._selectedIndex && this._selectIndex(index))
            this._lastDirection = direction;
    }

    _enterGroup(application = null) {
        const target = application === null
            ? this._targets[this._selectedIndex]
            : this._targets.find(candidate =>
                candidate.kind === 'app-group' &&
                candidate.application === application);
        if (target === undefined || target.kind !== 'app-group')
            return;

        if (target.windows.length === 0)
            return;
        this._pointerPosition = global.get_pointer().slice(0, 2);
        this._enteredApplication = target.application;
        this._view.enterGroup(target.application);
        this._selectedIndex = this._view.groupOrder[0];
        this._view.setSelection(this._selectedIndex);
    }

    _moveByArrow(symbol) {
        const rows = this._view.navigationRows;
        const backwards = symbol === Clutter.KEY_Left || symbol === Clutter.KEY_Up;
        const direction = backwards ? -1 : 1;
        if (symbol === Clutter.KEY_Left || symbol === Clutter.KEY_Right) {
            this.advance(direction);
            return;
        }

        const rowIndex = rows.findIndex(row => row.some(target => target.index === this._selectedIndex));
        if (rowIndex < 0 || rows.length < 2)
            return;
        const {centerX} = rows[rowIndex].find(target => target.index === this._selectedIndex);
        const nextRow = rows[(rowIndex + direction + rows.length) % rows.length];
        const nearest = nextRow.reduce((best, target) =>
            Math.abs(target.centerX - centerX) < Math.abs(best.centerX - centerX) ? target : best);
        this._moveSelection(nearest.index, direction);
    }

    _leaveGroup() {
        if (this._enteredApplication === null)
            return;

        this._pointerPosition = global.get_pointer().slice(0, 2);
        const groupIndex = this._targets.findIndex(target =>
            target.kind === 'app-group' &&
            target.application === this._enteredApplication);
        this._enteredApplication = null;
        if (groupIndex === -1)
            return;
        this._selectedIndex = groupIndex;
        this._view.leaveGroup();
        this._view.setSelection(this._selectedIndex);
    }

    _removeWindow(window) {
        if (this._closeRequests.has(window)) {
            GLib.source_remove(this._closeRequests.get(window));
            this._closeRequests.delete(window);
        }
        const signal = this._windowSignals.get(window);
        if (signal !== undefined) {
            window.disconnect(signal);
            this._windowSignals.delete(window);
        }

        const previousTargets = this._targets;
        const previousSelected = previousTargets[this._selectedIndex];
        const previousApplication = this._enteredApplication;
        const result = removeWindowFromTraversal(
            previousTargets, this._selectedIndex, window, this._lastDirection);
        this._targets = result.targets;
        this._selectedIndex = result.selectedIndex;

        if (this._targets.length === 0) {
            this._finish(false, true);
            return;
        }

        if (previousApplication !== null) {
            const previousGroupIndices = this._view.groupOrder;
            const groupIndices = getGroupIndices(this._targets, previousApplication);
            if (groupIndices.length === 0) {
                this._enteredApplication = null;
                const previousGroupIndex = previousTargets.findIndex(target =>
                    target.kind === 'app-group' &&
                    target.application === previousApplication);
                const topLevelIndices = getTopLevelIndices(this._targets);
                const appWindows = topLevelIndices.filter(index => this._targets[index].application === previousApplication);
                this._selectedIndex = appWindows.length === 1 ? appWindows[0] : getScopedRemovalSelection(
                    previousTargets,
                    this._targets,
                    previousGroupIndex,
                    this._lastDirection,
                    this._view.topLevelOrder,
                    topLevelIndices);
            } else {
                this._selectedIndex = getScopedRemovalSelection(
                    previousTargets,
                    this._targets,
                    previousTargets.indexOf(previousSelected),
                    this._lastDirection,
                    previousGroupIndices,
                    groupIndices);
            }
        } else {
            const topLevelIndices = getTopLevelIndices(this._targets);
            this._selectedIndex = getScopedRemovalSelection(
                previousTargets,
                this._targets,
                previousTargets.indexOf(previousSelected),
                this._lastDirection,
                this._view.topLevelOrder,
                topLevelIndices);
        }

        this._view.setTargets(this._targets);
        if (this._enteredApplication === null)
            this._view.leaveGroup();
        else
            this._view.enterGroup(this._enteredApplication);
        this._view.setSelection(this._selectedIndex);
    }

    _activationWindow(target) {
        if (target.kind === 'app-group') {
            if (target.windows.length === 0)
                return null;
            return target.windows[0].window;
        }
        return target.window;
    }

    _selectIndex(index) {
        if (this._grab === null || index < 0 || index >= this._targets.length)
            return false;

        const target = this._targets[index];
        if (this._enteredApplication !== null) {
            if (target.kind !== 'grouped-window' || target.application !== this._enteredApplication)
                return false;
        } else if (target.kind === 'grouped-window') {
            index = this._targets.findIndex(candidate =>
                candidate.kind === 'app-group' && candidate.application === target.application);
            if (index < 0)
                return false;
        }

        if (index !== this._selectedIndex) {
            this._selectedIndex = index;
            this._view.setSelection(index);
        }
        return true;
    }

    _onPointerMotion(index, event) {
        if (this._grab === null ||
            (event.get_flags() & Clutter.EventFlags.FLAG_SYNTHETIC) !== 0 ||
            event.is_pointer_emulated())
            return;

        // Shell's pointer query uses integers; event coordinates can be fractional.
        const position = event.get_coords().map(Math.trunc);
        if (position[0] === this._pointerPosition[0] && position[1] === this._pointerPosition[1])
            return;
        this._pointerPosition = position;
        this._selectIndex(index);
    }

    vfunc_motion_event(event) {
        this._onPointerMotion(-1, event);
        return Clutter.EVENT_PROPAGATE;
    }

    _confirmIndex(index, timestamp) {
        if (!this._selectIndex(index))
            return;
        if (this._targets[this._selectedIndex].kind === 'app-group')
            this._enterGroup();
        else
            this._finish(true, false, timestamp);
    }

    _focusCloseConfirmation(window) {
        this._finish(false, true);
        Main.activateWindow(window, global.get_current_time());
    }

    _requestClose(index) {
        if (this._grab === null || index !== this._selectedIndex)
            return;
        const {window} = this._targets[index];
        if (this._closeRequests.has(window))
            return;
        // In-window confirmations do not create a Meta.Window. Give the client
        // time to close normally before handing input back to its own window.
        const timer = GLib.timeout_add_once(GLib.PRIORITY_DEFAULT, 1000, () => {
            this._closeRequests.delete(window);
            this._focusCloseConfirmation(window);
        });
        this._closeRequests.set(window, timer);
        this._lastDirection = 1;
        window.delete(global.get_current_time());
    }

    _finish(activate, synchronous = false, timestamp = this._timestamp) {
        if (this._grab === null)
            return;

        const target = this._targets[this._selectedIndex];
        const window = target === undefined ? null : this._activationWindow(target);
        this._disconnectInput();
        if (this._onFinished === null)
            return;

        if (activate && window !== null)
            Main.activateWindow(window, timestamp);

        // Activation can synchronously open a system modal and cancel this session.
        if (this._onFinished === null)
            return;

        const view = this._view;
        this._view = null;
        if (view !== null) {
            view.setExitTarget(activate ? this._selectedIndex : null);
            this.remove_child(view);
        }

        const onFinished = this._onFinished;
        this._onFinished = null;

        if (synchronous) {
            if (view !== null)
                view.destroy();
            onFinished(this, null);
        } else {
            onFinished(this, view);
        }
        this.destroy();
    }

    vfunc_captured_event(event) {
        if (event.type() === Clutter.EventType.KEY_PRESS)
            return this.vfunc_key_press_event(event);
        if (event.type() === Clutter.EventType.KEY_RELEASE)
            return this.vfunc_key_release_event(event);
        return Clutter.EVENT_PROPAGATE;
    }

    vfunc_key_press_event(event) {
        if (this._grab === null)
            return Clutter.EVENT_STOP;
        const symbol = event.get_key_symbol();
        const arrow = [Clutter.KEY_Left, Clutter.KEY_Right, Clutter.KEY_Up, Clutter.KEY_Down].includes(symbol);
        if (this._enteredApplication !== null && (symbol === Clutter.KEY_Left || symbol === Clutter.KEY_Right)) {
            this._moveByArrow(symbol);
            return Clutter.EVENT_STOP;
        }
        const tab = symbol === Clutter.KEY_Tab || symbol === Clutter.KEY_ISO_Left_Tab;
        if (symbol === Clutter.KEY_Escape) {
            if (!(event.get_flags() & Clutter.EventFlags.FLAG_REPEATED)) {
                if (this._enteredApplication !== null)
                    this._leaveGroup();
                else
                    this._finish(false, false, event.get_time());
            }
            return Clutter.EVENT_STOP;
        }
        const action = this._enteredApplication !== null && tab ? Meta.KeyBindingAction.NONE :
            global.display.get_keybinding_action(event.get_key_code(), event.get_state());
        if (action === Meta.KeyBindingAction.SWITCH_APPLICATIONS) {
            this.advance(1);
            return Clutter.EVENT_STOP;
        }
        if (action === Meta.KeyBindingAction.SWITCH_APPLICATIONS_BACKWARD) {
            this.advance(-1);
            return Clutter.EVENT_STOP;
        }
        if (tab) {
            const backwards = symbol === Clutter.KEY_ISO_Left_Tab || (event.get_state() & Clutter.ModifierType.SHIFT_MASK) !== 0;
            this.advance(backwards ? -1 : 1);
            return Clutter.EVENT_STOP;
        }

        if (symbol === Clutter.KEY_Return || symbol === Clutter.KEY_KP_Enter || symbol === Clutter.KEY_ISO_Enter || symbol === Clutter.KEY_space) {
            // Chevron activation restores target focus; a held key must not confirm that target.
            if (event.get_flags() & Clutter.EventFlags.FLAG_REPEATED)
                return Clutter.EVENT_STOP;
            if (!this._view.activateFocusedScopeButton())
                this._confirmIndex(this._selectedIndex, event.get_time());
            return Clutter.EVENT_STOP;
        }
        if (arrow)
            this._moveByArrow(symbol);

        return Clutter.EVENT_STOP;
    }

    vfunc_key_release_event(event) {
        const [, , modifiers] = global.get_pointer();
        if (this._modifierMask !== 0 && (modifiers & this._modifierMask) === 0)
            this._finish(true, false, event.get_time());
        return Clutter.EVENT_STOP;
    }

    destroy() {
        this._disconnectInput();
        if (this._view !== null) {
            this._view.destroy();
            this._view = null;
        }
        this._targets = Object.freeze([]);
        this._enteredApplication = null;
        this._onFinished = null;
        this._pointerPosition = null;
        super.destroy();
    }
});
