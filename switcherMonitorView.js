// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GObject from 'gi://GObject';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {createGroupBackdrop, SwitcherView} from './switcherView.js';
import {spatialNeighbor} from './switcherLayout.js';
import {getTopLevelIndices} from './windowModel.js';

export const MonitorSwitcherView = GObject.registerClass(
class MonitorSwitcherView extends St.Widget {
    constructor(targets, callbacks) {
        super({reactive: false});
        this.set_size(global.stage.width, global.stage.height);
        this._targets = targets;
        this._callbacks = callbacks;
        this._overlays = new Map();
        this._enteredMonitor = null;
    }

    build() {
        this.setTargets(this._targets);
    }

    setTargets(targets) {
        this._targets = targets;
        const byMonitor = new Map();
        targets.forEach(({monitor}, index) => {
            if (!byMonitor.has(monitor))
                byMonitor.set(monitor, []);
            byMonitor.get(monitor).push(index);
        });
        for (const [monitor, overlay] of this._overlays) {
            if (!byMonitor.has(monitor)) {
                overlay.view.destroy();
                overlay.shade.destroy();
                this._overlays.delete(monitor);
            }
        }
        for (const [monitor, indices] of byMonitor) {
            const localTargets = indices.map(index => targets[index]);
            const existing = this._overlays.get(monitor);
            if (existing) {
                existing.indices = indices;
                existing.view.setTargets(localTargets);
                continue;
            }
            const overlay = {indices};
            const callbacks = this._callbacks;
            const view = new SwitcherView(localTargets, {
                confirmTarget: (i, time) => callbacks.confirmTarget(overlay.indices[i], time),
                closeRequested: i => callbacks.closeRequested(overlay.indices[i]),
                pointerMoved: (i, event) => callbacks.pointerMoved(overlay.indices[i], event),
                targetFocused: i => callbacks.targetFocused(overlay.indices[i]),
                enterGroupRequested: callbacks.enterGroupRequested,
                leaveGroupRequested: callbacks.leaveGroupRequested,
            }, monitor);
            overlay.view = view;
            this.add_child(view);
            view.build();
            overlay.shade = createGroupBackdrop(view.workArea, callbacks.leaveGroupRequested);
            this.add_child(overlay.shade);
            this._overlays.set(monitor, overlay);
        }
        if (this._enteredMonitor !== null && !this._overlays.has(this._enteredMonitor))
            this.leaveGroup();
    }

    get hasMultipleOverlays() {
        return this._overlays.size > 1;
    }

    get topLevelOrder() {
        return getTopLevelIndices(this._targets);
    }

    get groupOrder() {
        const entered = this._overlays.get(this._enteredMonitor);
        if (!entered)
            return [];
        return entered.view.groupOrder.map(i => entered.indices[i]);
    }

    _rows(overlay) {
        return overlay.view.navigationRows.map(row => row.map(target =>
            ({...target, index: overlay.indices[target.index]})));
    }

    get navigationRows() {
        const entered = this._overlays.get(this._enteredMonitor);
        if (entered || !this.hasMultipleOverlays)
            return this._rows(entered ?? this._overlays.values().next().value);
        return [this.topLevelOrder.map(index => ({index}))];
    }

    spatialNeighbor(index, horizontal, direction) {
        const grids = new Map();
        for (const [monitor, overlay] of this._overlays)
            grids.set(monitor, {area: Main.layoutManager.monitors[monitor], rows: this._rows(overlay)});
        return spatialNeighbor(grids, this._targets[index].monitor, index, horizontal, direction);
    }

    enterGroup(group) {
        this._enteredMonitor = group.monitor;
        for (const [monitor, overlay] of this._overlays) {
            if (monitor === group.monitor) {
                overlay.view.enterGroup(group);
            } else {
                overlay.view.setInactive(true);
                overlay.shade.show();
            }
        }
    }

    leaveGroup() {
        if (this._enteredMonitor === null)
            return;
        for (const [monitor, overlay] of this._overlays) {
            if (monitor === this._enteredMonitor)
                overlay.view.leaveGroup();
            else
                overlay.view.setInactive(false);
            overlay.shade.fake_release();
            overlay.shade.hide();
        }
        this._enteredMonitor = null;
    }

    setSelection(index) {
        const current = this._overlays.get(this._targets[index].monitor);
        for (const overlay of this._overlays.values()) {
            if (overlay !== current)
                overlay.view.setSelection(-1);
        }
        current.view.setSelection(current.indices.indexOf(index));
    }

    activateFocusedScopeButton() {
        for (const overlay of this._overlays.values()) {
            if (overlay.shade.visible && global.stage.get_key_focus() === overlay.shade) {
                this._callbacks.leaveGroupRequested();
                return true;
            }
            if (!overlay.shade.visible && overlay.view.activateFocusedScopeButton())
                return true;
        }
        return false;
    }

    refreshCloseButton() {
        for (const {view} of this._overlays.values())
            view.refreshCloseButton();
    }

    setExitTarget(index) {
        for (const {view, indices} of this._overlays.values()) {
            const local = indices.indexOf(index);
            view.setExitTarget(local < 0 ? null : local);
        }
    }

    beginExit(onComplete) {
        let remaining = this._overlays.size;
        for (const {view, shade} of this._overlays.values()) {
            shade.hide();
            view.beginExit(() => {
                if (--remaining === 0)
                    onComplete();
            });
        }
    }

    destroy() {
        for (const {view, shade} of this._overlays.values()) {
            view.destroy();
            shade.destroy();
        }
        this._overlays.clear();
        this._enteredMonitor = null;
        this._targets = [];
        this._callbacks = null;
        super.destroy();
    }
});
