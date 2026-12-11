// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Atk from 'gi://Atk';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {WorkspaceLayout} from 'resource:///org/gnome/shell/ui/workspace.js';
import {WindowPreview} from 'resource:///org/gnome/shell/ui/windowPreview.js';

import {
    calculateEnteredLayout,
    calculateFullLayout,
    rectInPreview,
    previewPointOnStage,
    CHEVRON_SIZE,
    ICON_SIZE,
} from './switcherLayout.js';
import {SwitcherPresentation} from './switcherPresentation.js';

const APP_ICON_CONTENT_SIZE = ICON_SIZE;
const ENTRANCE_TIME = 220;
const TRANSITION_TIME = 180;
const EXIT_TIME = 180;

function targetName(target) {
    if (target.kind === 'app-group')
        return target.application.get_name();
    return target.window.get_title();
}

function sourceGeometry(actor) {
    const [x, y] = actor.get_transformed_position();
    const [width, height] = actor.get_transformed_size();
    return {x, y, width, height};
}

function actorGeometry(actor) {
    return {
        x: actor.x,
        y: actor.y,
        width: actor.width,
        height: actor.height,
        opacity: actor.opacity,
    };
}

function transformedActorState(actor) {
    return {
        ...actorGeometry(actor),
        scale_x: actor.scale_x,
        scale_y: actor.scale_y,
    };
}

function previewGeometry(actor) {
    return {
        x: actor.x,
        y: actor.y,
        width: actor.width * actor.scale_x,
        height: actor.height * actor.scale_y,
        opacity: actor.opacity,
        rotation: actor.rotation_angle_z,
    };
}

function previewProperties(entry, geometry) {
    const properties = {
        x: geometry.x,
        y: geometry.y,
        scale_x: geometry.width / entry.baseWidth,
        scale_y: geometry.height / entry.baseHeight,
        rotation_angle_z: geometry.rotation ?? 0,
    };
    if (geometry.opacity !== undefined)
        properties.opacity = geometry.opacity;
    return properties;
}

function visitActorTree(actor, callback) {
    callback(actor);
    for (const child of actor.get_children())
        visitActorTree(child, callback);
}

function recordBounds(record) {
    const geometries = [record.window, ...record.auxiliarySurfaces]
        .filter(surface => surface.get_compositor_private() !== null)
        .map(surface => surface.get_buffer_rect());
    if (geometries.length === 0)
        return {x: 0, y: 0, width: 960, height: 600};

    const left = Math.min(...geometries.map(geometry => geometry.x));
    const top = Math.min(...geometries.map(geometry => geometry.y));
    const right = Math.max(...geometries.map(geometry => geometry.x + geometry.width));
    const bottom = Math.max(...geometries.map(geometry => geometry.y + geometry.height));
    return {
        frame: record.window.get_frame_rect(),
        x: left,
        y: top,
        width: Math.max(1, right - left),
        height: Math.max(1, bottom - top),
    };
}

function destinationForSurface(record, surface, geometry) {
    const bounds = recordBounds(record);
    const rect = rectInPreview(bounds, geometry, surface.get_buffer_rect());
    return {...previewPointOnStage(geometry, rect.x, rect.y), width: rect.width, height: rect.height, rotation: geometry.rotation};
}

export function createGroupBackdrop(area, leaveGroup) {
    const button = new St.Button({
        style_class: 'switcher-group-backdrop',
        accessible_name: 'Return to all windows',
        button_mask: St.ButtonMask.PRIMARY,
        visible: false,
    });
    button.connect('clicked', leaveGroup);
    button.set_position(area.x, area.y);
    button.set_size(area.width, area.height);
    return button;
}

export const SwitcherView = GObject.registerClass(
class SwitcherView extends St.Widget {
    _init(targets, {confirmTarget, enterGroupRequested, leaveGroupRequested, pointerMoved, targetFocused, closeRequested}, monitor = global.display.get_current_monitor()) {
        super._init({
            style_class: 'window-switching-redux',
            accessible_role: Atk.Role.MENU,
            reactive: false,
        });
        this._targets = targets;
        this._confirmTarget = confirmTarget;
        this._enterGroupRequested = enterGroupRequested;
        this._leaveGroupRequested = leaveGroupRequested;
        this._pointerMoved = pointerMoved;
        this._targetFocused = targetFocused;
        this._closeRequested = closeRequested;
        this._enteredApplication = null;
        this._inactive = false;
        this._targetActors = [];
        this._cloneEntries = [];
        this._sourceGeometrySignals = new Map();
        this._presentation = new SwitcherPresentation(
            (source, entry) => {
                entry.targetActor._previewActors = entry.targetActor._previewActors.filter(actor => actor !== entry.clone);
                const signals = this._sourceGeometrySignals.get(source);
                if (signals !== undefined) {
                    for (const signal of signals)
                        source.disconnect(signal);
                    this._sourceGeometrySignals.delete(source);
                    this._queueGeometryRefresh();
                }
            });
        this._windowSignals = new Map();
        this._closeCapabilityTimer = 0;
        this._pendingTitleLabels = new Set();
        this._titleLaterId = 0;
        this._geometryLaterId = 0;
        this._themeContext = St.ThemeContext.get_for_stage(global.stage);
        this._chevronIcon = null;
        this._themeScale = this._themeContext.scale_factor;
        this._wmSettings = new Gio.Settings({schema_id: 'org.gnome.desktop.wm.preferences'});
        this._buttonLayoutSignal = 0;
        this._themeSignalId = 0;
        this._keyFocusSignalId = 0;
        this._desktopStackSignalId = 0;
        this._clickActions = [];
        this._chromeActors = [];
        this._selectedIndex = -1;
        this._exitTargetIndex = null;
        this._backdropActor = null;
        this._fullLayout = null;
        this._monitorIndex = monitor;
        this._workArea = Main.layoutManager.getWorkAreaForMonitor(this._monitorIndex);
        this.set_size(global.stage.width, global.stage.height);
    }

    build() {
        this._buttonLayoutSignal = this._wmSettings.connect('changed::button-layout', () => this._queueGeometryRefresh());
        // GSettings emits changed only for keys read since connecting.
        this._wmSettings.get_string('button-layout');
        this._build();
        this._themeSignalId = this._themeContext.connect('changed', () => this._queueGeometryRefresh());
        this._keyFocusSignalId = global.stage.connect('notify::key-focus', () => {
            const focused = global.stage.get_key_focus();
            if (focused === null)
                return;
            const index = this._targetActors.findIndex(actor =>
                actor.contains(focused) || actor._returnButton === focused || actor._groupOutline?.contains(focused) ||
                actor._previewActors?.some(preview => preview.contains(focused)));
            if (index < 0)
                return;
            if (this._targetActors[index].reactive && index !== this._selectedIndex)
                this._targetFocused(index);
            const owner = this._targetActors[index];
            const scopeButton = [owner._downChevron, owner._returnButton].find(button =>
                button?.visible && button.reactive && button.can_focus && button.contains(focused));
            if (scopeButton !== undefined) {
                if (scopeButton !== global.stage.get_key_focus())
                    scopeButton.grab_key_focus();
                return;
            }
            // ATK can focus descendants and targets outside the navigation scope.
            const selected = this._targetActors[this._selectedIndex];
            if (selected?.can_focus && selected !== global.stage.get_key_focus())
                selected.grab_key_focus();
        });
    }

    _disconnectKeyFocus() {
        if (this._keyFocusSignalId !== 0) {
            global.stage.disconnect(this._keyFocusSignalId);
            this._keyFocusSignalId = 0;
        }
    }

    activateFocusedScopeButton() {
        const focused = global.stage.get_key_focus();
        for (const [index, actor] of this._targetActors.entries()) {
            if (this._targets[index].kind !== 'app-group')
                continue;
            for (const button of [actor._downChevron, actor._returnButton]) {
                if (focused !== button || !button.visible || !button.reactive || !button.can_focus)
                    continue;
                if (button === actor._downChevron)
                    this._enterGroupRequested(this._targets[index]);
                else
                    this._leaveGroupRequested();
                return true;
            }
        }
        return false;
    }

    _disconnectTheme() {
        if (this._themeSignalId !== 0) {
            this._themeContext.disconnect(this._themeSignalId);
            this._themeSignalId = 0;
        }
        if (this._buttonLayoutSignal !== 0) {
            this._wmSettings.disconnect(this._buttonLayoutSignal);
            this._buttonLayoutSignal = 0;
        }
        this._wmSettings = null;
        this._themeContext = null;
    }

    _createIcon(application, size) {
        // St.Icon applies the theme scale to this logical size itself.
        const icon = application !== null ? application.create_icon_texture(size)
            : new St.Icon({icon_name: 'application-x-executable', icon_size: size});
        icon.add_style_class_name('icon-dropshadow');
        return icon;
    }

    _connectActivation(actor, index) {
        actor.connect('motion-event', (_actor, event) => {
            this._pointerMoved(index, event);
            // Consuming motion cancels Clutter's in-progress click gestures.
            return Clutter.EVENT_PROPAGATE;
        });
        const gesture = new Clutter.ClickGesture({required_button: Clutter.BUTTON_PRIMARY});
        const signal = gesture.connect('recognize', click => {
            const timestamp = click.get_point_event(-1).get_time();
            this._confirmTarget(index, timestamp);
        });
        actor.add_action(gesture);
        actor._clickGesture = gesture;
        const clickAction = {actor, gesture, signal, sequenceSignal: 0};
        this._clickActions.push(clickAction);
        return clickAction;
    }

    _excludeButton(clickAction, button) {
        clickAction.sequenceSignal = clickAction.gesture.connect(
            'should-handle-sequence', (_gesture, event) => {
                const [x, y] = event.get_coords();
                const pressedActor = global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, x, y);
                return pressedActor === null || !button.contains(pressedActor);
            });
    }

    _watchCloseCapability(index) {
        this._stopCloseCapabilityWatch();
        const selected = this._targetActors[index];
        // Mutter exposes no change signal for an X11 client's Motif close hint.
        if (selected?._closeButton && this._targets[index].window.get_client_type() === Meta.WindowClientType.X11) {
            this._closeCapabilityTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 250, () => {
                this.refreshCloseButton();
                return GLib.SOURCE_CONTINUE;
            });
        }
    }

    _stopCloseCapabilityWatch() {
        if (this._closeCapabilityTimer !== 0) {
            GLib.source_remove(this._closeCapabilityTimer);
            this._closeCapabilityTimer = 0;
        }
    }

    refreshCloseButton() {
        const actor = this._targetActors[this._selectedIndex];
        if (actor?._closeButton)
            actor._closeButton.visible = actor.can_focus && this._canClose(this._targets[this._selectedIndex]);
    }

    _outlineRect(x, y, width, height) {
        const frameClearance = 4;
        const borderWidth = 3;
        const outset = (frameClearance + borderWidth) * this._themeScale;
        return {x: x - outset, y: y - outset, width: width + 2 * outset, height: height + 2 * outset};
    }

    _canClose(target) {
        if (!target.window.can_close())
            return false;
        let attached = false;
        target.window.foreach_transient(dialog => {
            attached = dialog.is_attached_dialog();
            return !attached;
        });
        return !attached;
    }

    _positionLabel(label, layout, animate = false, titleOnly = false) {
        const {width: previewWidth, chromeScale, parentY = 0} = layout;
        let {y} = layout;
        label._titleLayout = layout;
        // St.Label applies its font in style-changed, even when hidden.
        label.ensure_style();
        // Bypass explicit dimensions from the previous layout or rebuild.
        const [, naturalWidth] = label.vfunc_get_preferred_width(-1);
        const width = Math.min(previewWidth / chromeScale, naturalWidth);
        const [, height] = label.vfunc_get_preferred_height(-1);
        const lastY = this._workArea.y + this._workArea.height - parentY - height * chromeScale;
        if (y > lastY)
            y = Math.max(this._workArea.y - parentY, Math.min(layout.previewY ?? 0, lastY));
        const rect = {x: (previewWidth - width * chromeScale) / 2, y, width, height};
        if (titleOnly) {
            // Retarget the existing timeline without resetting its opacity or completion callback.
            for (const [property, value] of Object.entries(rect)) {
                const transition = label.get_transition(property);
                if (transition !== null)
                    transition.set_to(value);
                else
                    label[property] = value;
            }
            return;
        }
        this._setActorProperties(label, {
            ...rect,
            scale_x: chromeScale,
            scale_y: chromeScale,
        }, animate);
    }

    _createWindowTarget(target, index) {
        const actor = new St.Widget({
            style_class: 'switcher-target',
            reactive: true,
            accessible_role: Atk.Role.MENU_ITEM,
            accessible_name: targetName(target),
        });
        actor._previewActors = [];
        const clickAction = this._connectActivation(actor, index);
        this.add_child(actor);

        actor._selectionActor = new St.Widget({style_class: 'switcher-window-outline'});
        actor.add_child(actor._selectionActor);

        const iconBin = new St.Bin({style_class: 'switcher-window-app-icon', reactive: true});
        iconBin.set_child(this._createIcon(target.application, ICON_SIZE));
        iconBin.set_size(ICON_SIZE * this._themeScale, ICON_SIZE * this._themeScale);
        actor.add_child(iconBin);
        actor._windowIcon = iconBin;

        const label = new St.Label({
            text: targetName(target),
            style_class: 'switcher-window-title',
            reactive: true,
            visible: false,
        });
        label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        label.clutter_text.single_line_mode = true;
        actor.add_child(label);
        actor.label_actor = label;
        actor._selectionLabel = label;
        const button = new St.Button({
            style_class: 'window-close',
            icon_name: 'preview-close-symbolic',
            accessible_name: `Close ${targetName(target)}`,
            visible: false,
        });
        button.connect('clicked', () => {
            if (this._canClose(target))
                this._closeRequested(index);
        });
        actor.add_child(button);
        actor._closeButton = button;
        this._excludeButton(clickAction, button);
        this._chromeActors.push(actor);
        this._targetActors[index] = actor;
        if (!this._windowSignals.has(target.window)) {
            const signal = target.window.connect('notify::title', () => {
                const title = target.window.get_title();
                this._targets.forEach((candidate, targetIndex) => {
                    if (candidate.kind === 'app-group' || candidate.window !== target.window)
                        return;
                    const targetActor = this._targetActors[targetIndex];
                    targetActor._selectionLabel.text = title;
                    targetActor.accessible_name = title;
                    targetActor._closeButton.accessible_name = `Close ${title}`;
                    this._queueTitleRefresh(targetActor._selectionLabel);
                });
            });
            const refreshFrame = () => this._queueGeometryRefresh();
            this._windowSignals.set(target.window, [signal,
                target.window.connect('position-changed', refreshFrame),
                target.window.connect('size-changed', refreshFrame)]);
        }
    }

    _queueTitleRefresh(label) {
        this._pendingTitleLabels.add(label);
        if (this._titleLaterId !== 0)
            return;
        this._titleLaterId = global.compositor.get_laters().add(Meta.LaterType.BEFORE_REDRAW, () => {
            this._titleLaterId = 0;
            for (const pendingLabel of this._pendingTitleLabels)
                this._positionLabel(pendingLabel, pendingLabel._titleLayout, false, true);
            this._pendingTitleLabels.clear();
            return false;
        });
    }

    _disconnectWindowSignals() {
        this._stopCloseCapabilityWatch();
        if (this._titleLaterId !== 0) {
            global.compositor.get_laters().remove(this._titleLaterId);
            this._titleLaterId = 0;
        }
        this._pendingTitleLabels.clear();
        for (const [window, signals] of this._windowSignals) {
            for (const signal of signals)
                window.disconnect(signal);
        }
        this._windowSignals.clear();
    }

    _positionWindowIcon(actor, geometry, animate) {
        const backingSize = ICON_SIZE * this._themeScale;
        const iconSize = geometry.iconSize;
        this._setActorProperties(actor._windowIcon, {
            x: (geometry.width - iconSize) / 2,
            y: geometry.height - iconSize / 2,
            width: backingSize,
            height: backingSize,
            scale_x: iconSize / backingSize,
            scale_y: iconSize / backingSize,
        }, animate);
    }

    _createChevron(accessibleName, callback) {
        const button = new St.Button({
            style_class: 'switcher-group-chevron',
            can_focus: false,
            track_hover: false,
            button_mask: St.ButtonMask.PRIMARY,
            accessible_name: accessibleName,
            child: new St.Icon({gicon: this._chevronIcon, icon_size: CHEVRON_SIZE}),
        });
        button.set_size((CHEVRON_SIZE + 16) * this._themeScale, (CHEVRON_SIZE + 8) * this._themeScale);
        button.connect('clicked', callback);
        return button;
    }

    _createGroupTarget(group) {
        const {target, index} = group;
        const actor = new St.Widget({
            style_class: 'switcher-group-target',
            reactive: true,
            accessible_role: Atk.Role.MENU_ITEM,
            accessible_name: targetName(target),
        });
        const clickAction = this._connectActivation(actor, index);
        this.add_child(actor);

        const outline = new St.Widget({
            style_class: 'switcher-group-outline',
            reactive: false,
        });
        this.add_child(outline);
        actor._groupOutline = outline;
        actor.add_accessible_state(Atk.StateType.EXPANDABLE);

        const iconBin = new St.Widget({
            style_class: 'switcher-app-icon',
            layout_manager: new Clutter.BinLayout(),
        });
        iconBin.add_child(this._createIcon(target.application, APP_ICON_CONTENT_SIZE));
        if (target.windows.length > 1) {
            iconBin.add_child(new St.Label({
                style_class: 'switcher-group-count',
                text: `${target.windows.length}`,
                x_align: Clutter.ActorAlign.END,
                y_align: Clutter.ActorAlign.END,
                x_expand: true,
                y_expand: true,
            }));
        }
        iconBin.set_size(ICON_SIZE * this._themeScale, ICON_SIZE * this._themeScale);
        actor.add_child(iconBin);
        actor._iconBin = iconBin;

        if (this._chevronIcon === null) {
            const extensionDir = Gio.File.new_for_uri(import.meta.url).get_parent();
            this._chevronIcon = new Gio.FileIcon({file: extensionDir.get_child('arrow-wide-symbolic.svg')});
        }
        const downChevron = this._createChevron(
            `Show ${target.windows.length} ${targetName(target)} windows`,
            () => this._enterGroupRequested(target));
        actor.add_child(downChevron);
        actor._downChevron = downChevron;

        const returnButton = createGroupBackdrop(this._workArea, this._leaveGroupRequested);
        this.add_child(returnButton);
        this._chromeActors.push(returnButton);
        actor._returnButton = returnButton;

        // A cancelled chevron press must not become a click on its parent group.
        this._excludeButton(clickAction, downChevron);

        const label = new St.Label({
            text: targetName(target),
            style_class: 'switcher-app-name',
            visible: false,
        });
        label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        label.clutter_text.single_line_mode = true;
        actor.add_child(label);
        actor.label_actor = label;
        actor._selectionLabel = label;
        actor._selectionActor = outline;
        this._chromeActors.push(actor);
        this._chromeActors.push(outline);
        this._targetActors[index] = actor;
    }

    _positionGroupChrome(
        actor, geometry, entered, isEntered, memberCount, animate,
        duration = TRANSITION_TIME, lateFade = false) {
        const backingSize = ICON_SIZE * this._themeScale;
        const iconScale = geometry.iconSize / backingSize;
        const {chromeScale} = geometry;
        const spacingScale = this._themeScale * chromeScale;
        const iconX = geometry.iconX;
        const chevronX = iconX + (geometry.iconSize - (CHEVRON_SIZE + 16) * spacingScale) / 2;
        const downChevronY = geometry.iconY + geometry.iconSize;
        const showDown = !isEntered && memberCount > 1;
        for (const [button, visible] of [[actor._downChevron, showDown], [actor._returnButton, isEntered]]) {
            button.reactive = visible && (!entered || isEntered);
            button.can_focus = button.reactive;
            if (visible)
                button.show();
            else {
                button.fake_release();
                if (button === actor._returnButton)
                    button.hide();
            }
        }
        if (isEntered)
            actor.add_accessible_state(Atk.StateType.EXPANDED);
        else
            actor.remove_accessible_state(Atk.StateType.EXPANDED);
        const outlineProperties = {
            ...this._outlineRect(geometry.x + geometry.previewX, geometry.y + geometry.previewY, geometry.previewWidth, geometry.previewHeight),
            opacity: entered ? 0 : 255,
        };
        if (lateFade)
            this._setLateFadeProperties(actor._groupOutline, outlineProperties, animate, duration);
        else
            this._setActorProperties(actor._groupOutline, outlineProperties, animate, duration);
        this._setActorProperties(actor._iconBin, {
            x: iconX,
            y: geometry.iconY,
            width: backingSize,
            height: backingSize,
            scale_x: iconScale,
            scale_y: iconScale,
        }, animate, duration);
        this._setActorProperties(
            actor._downChevron, {
                x: chevronX,
                y: downChevronY,
                width: (CHEVRON_SIZE + 16) * this._themeScale,
                height: (CHEVRON_SIZE + 8) * this._themeScale,
                scale_x: chromeScale,
                scale_y: chromeScale,
                opacity: showDown ? 255 : 0,
            }, animate, duration, showDown ? null : () => actor._downChevron.hide());
        actor._iconBin.visible = !isEntered;
        this._positionLabel(
            actor._selectionLabel,
            {width: geometry.width, y: downChevronY + (16 + (showDown ? CHEVRON_SIZE : 0)) * spacingScale, chromeScale, parentY: geometry.y, previewY: geometry.previewY}, animate);
    }

    _createClones(record, index, geometry, targetActor, initialPositions) {
        const parentActor = record.window.get_compositor_private();
        if (parentActor === null)
            return false;

        for (const surface of [record.window, ...record.auxiliarySurfaces]) {
            const source = surface.get_compositor_private();
            if (source === null)
                continue;
            const destination = destinationForSurface(record, surface, geometry);
            const savedState = initialPositions?.get(record)?.get(surface);
            const desktopVisible = source.visible && surface.showing_on_its_workspace();
            const initial = savedState ?? (desktopVisible ? sourceGeometry(source) : {...destination, opacity: 0});
            let backingGeometry = destination;
            if (savedState !== undefined) {
                backingGeometry = {
                    width: Math.max(savedState.baseWidth, destination.width),
                    height: Math.max(savedState.baseHeight, destination.height),
                };
            } else if (desktopVisible && St.Settings.get().enable_animations) {
                backingGeometry = initial;
            }
            const baseWidth = Math.max(1, Math.round(backingGeometry.width));
            const baseHeight = Math.max(1, Math.round(backingGeometry.height));
            const entry = this._presentation.acquire(surface, baseWidth, baseHeight);
            const preview = entry.clone;
            if (savedState === undefined)
                this._setActorProperties(preview, previewProperties(entry, initial), false);
            this.add_child(preview);
            this.set_child_below_sibling(preview, targetActor);
            targetActor._previewActors.push(preview);
            entry.targetIndex = index;
            entry.targetActor = targetActor;
            this._cloneEntries.push(entry);
            if (!this._sourceGeometrySignals.has(source)) {
                let previousRect = surface.get_buffer_rect();
                const geometryChanged = () => {
                    const rect = surface.get_buffer_rect();
                    // Shell effects transform actors without changing window geometry.
                    if (['x', 'y', 'width', 'height'].every(property => rect[property] === previousRect[property]))
                        return;
                    previousRect = rect;
                    this._queueGeometryRefresh();
                };
                const signals = ['position', 'size', 'allocation', 'scale-x', 'scale-y', 'translation-x', 'translation-y']
                    .map(property => source.connect(`notify::${property}`, geometryChanged));
                this._sourceGeometrySignals.set(source, signals);
            }
        }
        return true;
    }

    _queueGeometryRefresh() {
        if (this._geometryLaterId !== 0)
            return;
        this._geometryLaterId = global.compositor.get_laters().add(Meta.LaterType.BEFORE_REDRAW, () => {
            this._geometryLaterId = 0;
            this._refreshGeometry();
            return false;
        });
    }

    _disconnectSourceGeometry() {
        if (this._geometryLaterId !== 0) {
            global.compositor.get_laters().remove(this._geometryLaterId);
            this._geometryLaterId = 0;
        }
        for (const [source, signals] of this._sourceGeometrySignals) {
            for (const signal of signals)
                source.disconnect(signal);
        }
        this._sourceGeometrySignals.clear();
    }

    _updateFullLayout() {
        this._fullLayout = calculateFullLayout(
            this._targets, this._workArea, recordBounds, this._themeScale, this._overviewSlots.bind(this));
    }

    _refreshGeometry() {
        this._themeScale = this._themeContext.scale_factor;
        this._updateFullLayout();
        // Settle immediately: tweening from the old aspect ratio stretches resized sources.
        this._applyComposition(false);
        if (this._selectedIndex >= 0)
            this._targetActors[this._selectedIndex]._selectionLabel.opacity = 255;
    }

    _createUnavailableTarget(target, index, geometry, targetActor) {
        const iconSize = Math.max(1, Math.floor(Math.min(ICON_SIZE, geometry.width / this._themeScale, geometry.height / this._themeScale)));
        const icon = this._createIcon(target.application, iconSize);
        const placeholder = new St.Bin({
            style_class: 'switcher-preview-unavailable',
            child: icon,
        });
        placeholder.set_position(geometry.x, geometry.y);
        placeholder.set_size(geometry.width, geometry.height);
        this.add_child(placeholder);
        this.set_child_below_sibling(placeholder, targetActor);
        targetActor._previewActors.push(placeholder);
        this._cloneEntries.push({
            clone: placeholder,
            source: null,
            surface: null,
            signal: 0,
            targetIndex: index,
            targetActor,
            baseWidth: geometry.width,
            baseHeight: geometry.height,
            exitComplete: null,
        });
    }

    _build(initialState = null) {
        this._themeScale = this._themeContext.scale_factor;
        this._backdropActor = new St.Widget({
            style_class: 'window-picker switcher-backdrop',
            reactive: false,
        });
        this._backdropActor.set_position(this._workArea.x, this._workArea.y);
        this._backdropActor.set_size(this._workArea.width, this._workArea.height);
        this.add_child(this._backdropActor);
        this._chromeActors.push(this._backdropActor);
        this._targets.forEach((target, index) => {
            if (target.kind === 'app-group')
                this._createGroupTarget({target, index});
            else
                this._createWindowTarget(target, index);
        });
        this._updateFullLayout();
        this._applyComposition(false);

        this._targets.forEach((target, index) => {
            if (target.kind === 'app-group')
                return;
            const geometry = this._fullLayout.geometries.get(index);
            const targetActor = this._targetActors[index];
            if (!this._createClones(target, index, geometry, targetActor, initialState?.surfaces))
                this._createUnavailableTarget(target, index, geometry, targetActor);
        });

        if (initialState !== null) {
            this._backdropActor.opacity = initialState.backdropOpacity;
            this._targets.forEach((target, index) => {
                const state = target.kind === 'app-group'
                    ? initialState.groups.get(target.application)
                    : initialState.targets.get(target);
                if (state === undefined)
                    return;
                this._setActorProperties(this._targetActors[index], state.actor, false);
                if (target.kind === 'app-group') {
                    this._setActorProperties(this._targetActors[index]._iconBin, state.icon, false);
                    this._setActorProperties(this._targetActors[index]._downChevron, state.downChevron, false);
                    this._setActorProperties(this._targetActors[index]._selectionLabel, state.label, false);
                    this._setActorProperties(
                        this._targetActors[index]._groupOutline, state.outline, false);
                } else {
                    this._setActorProperties(this._targetActors[index]._windowIcon, state.icon, false);
                    this._setActorProperties(this._targetActors[index]._selectionLabel, state.label, false);
                }
            });
        }

        this._restackPickerPreviews();

        if (initialState === null)
            this._beginEntrance();
        else {
            this._applyComposition(true);
            this._setActorProperties(
                this._backdropActor,
                {opacity: 255},
                St.Settings.get().enable_animations);
        }
    }

    _syncDesktopStack() {
        const previews = new Map(this._cloneEntries
            .filter(entry => entry.source !== null && entry.clone !== null)
            .map(entry => [entry.surface, entry.clone]));
        let sibling = this._backdropActor;
        for (const window of global.display.sort_windows_by_stacking([...previews.keys()])) {
            const preview = previews.get(window);
            this.set_child_above_sibling(preview, sibling);
            sibling = preview;
        }
    }

    _followDesktopStack() {
        if (this._desktopStackSignalId === 0) {
            this._desktopStackSignalId = global.display.connect('restacked', () =>
                this._syncDesktopStack());
        }
        this._syncDesktopStack();
    }

    _disconnectDesktopStack() {
        if (this._desktopStackSignalId !== 0) {
            global.display.disconnect(this._desktopStackSignalId);
            this._desktopStackSignalId = 0;
        }
    }

    _restackPickerPreviews() {
        this._disconnectDesktopStack();
        for (const group of this._fullLayout.groups) {
            let sibling = this._targetActors[group.index];
            const expanded = group.target.application === this._enteredApplication;
            if (expanded) {
                sibling = sibling._returnButton;
                this.set_child_above_sibling(sibling, null);
            }
            for (let i = group.children.length - 1; i >= 0; i--) {
                const targetActor = this._targetActors[group.children[i].index];
                for (const previewActor of targetActor._previewActors) {
                    this.set_child_above_sibling(previewActor, sibling);
                    sibling = previewActor;
                }
                this.set_child_above_sibling(targetActor, sibling);
                sibling = targetActor;
            }
            if (expanded)
                continue;
            this.set_child_above_sibling(
                this._targetActors[group.index]._groupOutline, sibling);
            this.set_child_above_sibling(
                this._targetActors[group.index], this._targetActors[group.index]._groupOutline);
        }
        const selected = this._targetActors[this._selectedIndex];
        if (selected?.can_focus)
            this.set_child_above_sibling(selected, null);
    }

    _beginEntrance() {
        const animationsEnabled = St.Settings.get().enable_animations;
        this._followDesktopStack();
        for (const actor of this._chromeActors)
            actor.opacity = animationsEnabled && actor.visible ? 0 : 255;
        if (animationsEnabled) {
            for (const entry of this._cloneEntries) {
                if (entry.clone === null || entry.source !== null)
                    continue;
                const target = this._targets[entry.targetIndex];
                const geometry = this._fullLayout.geometries.get(entry.targetIndex);
                const destination = entry.surface === null
                    ? geometry
                    : destinationForSurface(target, entry.surface, geometry);
                const properties = entry.surface === null
                    ? destination
                    : previewProperties(entry, destination);
                this._setActorProperties(entry.clone, {...properties, opacity: 0}, false);
            }
        }
        this._applyComposition(animationsEnabled, ENTRANCE_TIME, true);
        this._setActorProperties(
            this._backdropActor, {opacity: 255}, animationsEnabled, ENTRANCE_TIME,
            () => this._restackPickerPreviews());
    }

    _setActorProperties(
        actor, properties, animate, duration = TRANSITION_TIME, onComplete = null) {
        actor.remove_all_transitions();
        if (!animate) {
            for (const [property, value] of Object.entries(properties))
                actor[property] = value;
            if (onComplete !== null)
                onComplete();
            return;
        }
        const params = {
            ...properties,
            duration,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        };
        if (onComplete !== null)
            params.onComplete = onComplete;
        actor.ease(params);
    }

    _setLateFadeProperties(actor, properties, animate, duration, onComplete = null) {
        if (!animate) {
            this._setActorProperties(actor, properties, false, duration, onComplete);
            return;
        }

        const fadeDuration = Math.ceil(duration / 3);
        this._setActorProperties(
            actor,
            {...properties, opacity: 1},
            true,
            duration - fadeDuration,
            () => this._setActorProperties(
                actor, {opacity: properties.opacity}, true, fadeDuration, onComplete));
    }

    _setLateOpacity(actor, opacity, animate, duration) {
        actor.remove_transition('opacity');
        if (!animate) {
            actor.opacity = opacity;
            return;
        }

        actor.opacity = 0;
        const fadeDuration = Math.ceil(duration / 3);
        actor.ease({
            opacity: 1,
            duration: duration - fadeDuration,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => actor.ease({
                opacity,
                duration: fadeDuration,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            }),
        });
    }

    _rebasePreview(entry, geometry, presentedGeometry = null) {
        const baseWidth = Math.max(1, Math.round(geometry.width));
        const baseHeight = Math.max(1, Math.round(geometry.height));
        const sizeChanged = entry.baseWidth !== baseWidth || entry.baseHeight !== baseHeight;
        if (presentedGeometry === null && !sizeChanged)
            return;

        entry.clone.remove_all_transitions();
        presentedGeometry ??= previewGeometry(entry.clone);
        entry.baseWidth = baseWidth;
        entry.baseHeight = baseHeight;
        if (sizeChanged)
            entry.clone.set_size(baseWidth, baseHeight);
        this._setActorProperties(
            entry.clone, previewProperties(entry, presentedGeometry), false);
    }

    _overviewSlots(windows, area, workArea, clearance, rows) {
        const sample = this._targetActors.find(actor => actor._closeButton);
        const left = Meta.prefs_get_button_layout().left_buttons.includes(Meta.ButtonFunction.CLOSE);
        const chrome = {_closeButton: sample._closeButton, _icon: sample._windowIcon.child,
            _closeButtonSide: left ? St.Side.LEFT : St.Side.RIGHT};
        // Shell sorts by center Y to fill rows, then by center X within each row.
        const windowsByTraversalRank = windows.map((member, rank) => ({...member, windowCenter: {x: rank, y: rank}}));
        // WorkspaceLayout measures only the first preview, taking the maximum on all sides.
        windowsByTraversalRank[0].chromeHeights = () => WindowPreview.prototype.chromeHeights.call(chrome);
        windowsByTraversalRank[0].chromeWidths = () => WindowPreview.prototype.chromeWidths.call(chrome);
        const input = {
            _monitorIndex: this._monitorIndex,
            _sortedWindows: windowsByTraversalRank,
            _spacing: this._backdropActor.get_theme_node().get_length('spacing'),
            _adjustSpacingAndPadding: WorkspaceLayout.prototype._adjustSpacingAndPadding,
            _isBetterScaleAndSpace: WorkspaceLayout.prototype._isBetterScaleAndSpace,
        };
        const layout = WorkspaceLayout.prototype._createBestLayout.call(input, workArea);
        const strategy = input._layoutStrategy;
        const extraRowGap = Math.min(Math.max(0, clearance - strategy._rowSpacing), area.height / (2 * layout.numRows));
        const slots = strategy.computeWindowSlots(layout, {...area, height: area.height - extraRowGap * (layout.numRows - 1)});
        let position = 0;
        for (const row of layout.rows) {
            if (row.windows.length > 0) {
                rows.push(row.windows.map(member => {
                    const slot = slots[position++];
                    slot[1] += rows.length * extraRowGap;
                    const [x, , width] = slot;
                    return {index: member.index, centerX: x + width / 2, centerY: slot[1] + slot[3] / 2};
                }));
            }
        }
        return slots;
    }

    _enteredLayout(application) {
        return calculateEnteredLayout(this._targets, application, this._workArea, recordBounds,
            this._themeScale, this._overviewSlots.bind(this));
    }

    _geometryFor(index, entered) {
        return entered?.geometries.get(index) ?? this._fullLayout.geometries.get(index);
    }

    get topLevelOrder() {
        return [...this._fullLayout.cells.keys()];
    }

    get hasMultipleOverlays() {
        return false;
    }

    get workArea() {
        return this._workArea;
    }

    _applyComposition(animate, duration = TRANSITION_TIME, lateChrome = false,
        entered = this._enteredApplication === null ? null : this._enteredLayout(this._enteredApplication)) {
        animate &&= St.Settings.get().enable_animations;
        // Shell 51 emits overview slots one row at a time, left to right.
        this.groupOrder = entered === null ? [] : [...entered.geometries.keys()];
        this.navigationRows = (entered ?? this._fullLayout).rows;
        this._backdropActor.set_style_pseudo_class(entered ? 'expanded' : null);
        if (entered !== null)
            this.set_clip(this._workArea.x, this._workArea.y, this._workArea.width, this._workArea.height);
        else
            this.remove_clip();

        this._targets.forEach((target, index) => {
            const actor = this._targetActors[index];
            const geometry = this._geometryFor(index, entered);
            const member = entered !== null && entered.geometries.has(index);
            const active = !this._inactive && (entered === null || member);
            actor.show();
            actor.can_focus = active && (entered === null
                ? target.kind !== 'grouped-window'
                : target.kind === 'grouped-window');
            actor._clickGesture.set_enabled(active && (target.kind !== 'app-group' || entered === null));
            const properties = {
                x: geometry.x,
                y: geometry.y,
                width: geometry.width,
                height: geometry.height,
                opacity: 255,
            };
            if (lateChrome) {
                this._setLateFadeProperties(actor, properties, animate, duration);
            } else {
                this._setActorProperties(
                    actor, properties, animate, duration);
            }

            if (target.kind === 'app-group') {
                const isEntered = entered !== null && index === entered.groupIndex;
                actor.reactive = !this._inactive && (entered === null || isEntered);
                this._positionGroupChrome(
                    actor, geometry, entered !== null || this._inactive, isEntered, target.windows.length,
                    animate, duration, lateChrome);
            } else {
                const frame = rectInPreview(recordBounds(target), geometry);
                this._setActorProperties(actor._selectionActor, this._outlineRect(frame.x, frame.y, frame.width, frame.height), animate, duration);
                const button = actor._closeButton;
                button.ensure_style();
                const left = Meta.prefs_get_button_layout().left_buttons.includes(Meta.ButtonFunction.CLOSE);
                const [, width] = button.vfunc_get_preferred_width(-1);
                const [, height] = button.vfunc_get_preferred_height(-1);
                this._setActorProperties(button, {
                    x: frame.x + (left ? 0 : frame.width) - width / 2,
                    y: frame.y - height / 2,
                }, animate, duration);
                if (index === this._selectedIndex)
                    this.refreshCloseButton();
                actor.reactive = active;
                actor._selectionLabel.reactive = active;
                const showIcon = target.kind === 'direct-window' || member;
                actor._windowIcon.visible = showIcon;
                actor._windowIcon.reactive = active && showIcon;
                this._positionWindowIcon(actor, geometry, animate);
                actor._selectionLabel.visible = active && index === this._selectedIndex;
                if (member)
                    actor._selectionLabel.opacity = 255;
                const labelY = geometry.height + 8 * this._themeScale * geometry.chromeScale + (showIcon
                    ? geometry.iconSize / 2
                    : 0);
                this._positionLabel(actor._selectionLabel, {width: geometry.width, y: labelY, chromeScale: geometry.chromeScale, parentY: geometry.y}, animate);
            }
        });

        for (const entry of this._cloneEntries) {
            if (entry.clone === null)
                continue;
            const target = this._targets[entry.targetIndex];
            entry.clone.show();
            const geometry = this._geometryFor(entry.targetIndex, entered);
            const destination = entry.surface === null
                ? geometry
                : destinationForSurface(target, entry.surface, geometry);
            if (entry.surface === null) {
                entry.clone.child.icon_size = Math.max(1, Math.floor(Math.min(
                    ICON_SIZE, geometry.width / this._themeScale, geometry.height / this._themeScale)));
            }
            const properties = entry.surface === null
                ? destination
                : previewProperties(entry, destination);
            const settle = () => {
                if (entry.surface !== null) {
                    this._rebasePreview(entry, destination, {
                        ...destination,
                        opacity: 255,
                    });
                }
            };
            this._setActorProperties(entry.clone, {...properties, opacity: 255}, animate, duration, settle);
        }
    }

    enterGroup(group) {
        const entered = this._enteredLayout(group.application);
        for (const entry of this._cloneEntries) {
            if (entry.clone === null || entry.surface === null)
                continue;
            const target = this._targets[entry.targetIndex];
            const geometry = this._geometryFor(entry.targetIndex, entered);
            const destination = destinationForSurface(target, entry.surface, geometry);
            const baseWidth = Math.max(1, Math.round(destination.width));
            const baseHeight = Math.max(1, Math.round(destination.height));
            if (baseWidth > entry.baseWidth || baseHeight > entry.baseHeight)
                this._rebasePreview(entry, destination);
        }
        this._enteredApplication = group.application;
        this._applyComposition(true, TRANSITION_TIME, false, entered);
        this._restackPickerPreviews();
    }

    leaveGroup() {
        if (this._enteredApplication === null)
            return;
        this._enteredApplication = null;
        this._applyComposition(true);
        this._restackPickerPreviews();
    }

    setInactive(inactive) {
        this._inactive = inactive;
        this._applyComposition(false);
    }

    setTargets(targets) {
        const initialState = {
            backdropOpacity: this._backdropActor.opacity,
            surfaces: new Map(),
            targets: new Map(),
            groups: new Map(),
        };
        for (const entry of this._cloneEntries) {
            if (entry.clone === null || entry.surface === null)
                continue;
            const target = this._targets[entry.targetIndex];
            if (!initialState.surfaces.has(target))
                initialState.surfaces.set(target, new Map());
            initialState.surfaces.get(target).set(entry.surface, {
                ...previewGeometry(entry.clone),
                baseWidth: entry.baseWidth,
                baseHeight: entry.baseHeight,
            });
        }
        this._targets.forEach((target, index) => {
            const actor = this._targetActors[index];
            if (target.kind === 'app-group') {
                initialState.groups.set(target.application, {
                    actor: actorGeometry(actor),
                    icon: transformedActorState(actor._iconBin),
                    downChevron: transformedActorState(actor._downChevron),
                    label: transformedActorState(actor._selectionLabel),
                    outline: actorGeometry(actor._groupOutline),
                });
            } else {
                initialState.targets.set(target, {
                    actor: actorGeometry(actor),
                    icon: transformedActorState(actor._windowIcon),
                    label: transformedActorState(actor._selectionLabel),
                });
            }
        });
        this._clearActors(true);
        this._presentation.retain(new Set(targets.flatMap(target =>
            target.kind === 'app-group' ? [] : [target.window, ...target.auxiliarySurfaces])));
        this._targets = targets;
        this._targetActors = [];
        this._chromeActors = [];
        this._selectedIndex = -1;
        this._build(initialState);
    }

    setSelection(index) {
        this._watchCloseCapability(index);
        if (this._selectedIndex >= 0) {
            const previous = this._targetActors[this._selectedIndex];
            if (previous !== undefined) {
                previous._selectionActor.remove_style_class_name('switcher-selected');
                previous._selectionLabel.remove_transition('opacity');
                previous._selectionLabel.visible = false;
                if (previous._closeButton)
                    previous._closeButton.hide();
                previous._selectionLabel.opacity = 255;
                previous.remove_accessible_state(Atk.StateType.SELECTED);
            }
        }

        this._selectedIndex = index;
        const selected = this._targetActors[index];
        if (selected === undefined)
            return;
        selected._selectionActor.add_style_class_name('switcher-selected');
        this.set_child_above_sibling(selected, null);
        selected._selectionLabel.visible = true;
        const target = this._targets[index];
        this.refreshCloseButton();
        const geometryIsMoving = [selected, selected._selectionLabel].some(actor =>
            ['x', 'y', 'width', 'height']
                .some(property => actor.get_transition(property) !== null));
        const isGroupTransitionTitle = target.kind === 'app-group';
        if (isGroupTransitionTitle && geometryIsMoving) {
            this._setLateOpacity(
                selected._selectionLabel,
                255,
                St.Settings.get().enable_animations,
                TRANSITION_TIME);
        } else {
            selected._selectionLabel.remove_transition('opacity');
            selected._selectionLabel.opacity = 255;
        }
        selected.add_accessible_state(Atk.StateType.SELECTED);
        selected.grab_key_focus();
    }

    setExitTarget(index) {
        this._exitTargetIndex = index;
    }

    beginExit(onComplete) {
        this._disconnectWindowSignals();
        this._disconnectKeyFocus();
        this._disconnectTheme();
        this._disconnectSourceGeometry();
        for (const {gesture} of this._clickActions)
            gesture.set_enabled(false);
        for (const actor of this._targetActors) {
            if (actor === undefined)
                continue;
            if (actor._returnButton) {
                actor._returnButton.fake_release();
                actor._returnButton.reactive = false;
                actor._returnButton.can_focus = false;
            }
            visitActorTree(actor, child => {
                if (child instanceof St.Button)
                    child.fake_release();
                child.reactive = false;
                if (child instanceof St.Widget)
                    child.can_focus = false;
                child.remove_all_transitions();
            });
        }
        for (const actor of this._chromeActors)
            actor.remove_all_transitions();
        for (const {clone} of this._cloneEntries) {
            if (clone !== null)
                clone.remove_all_transitions();
        }

        this.remove_clip();
        this._followDesktopStack();
        for (const actor of this._chromeActors) {
            if (St.Settings.get().enable_animations) {
                actor.ease({
                    opacity: 0,
                    duration: EXIT_TIME,
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });
            } else {
                actor.opacity = 0;
            }
        }

        const exits = this._cloneEntries
            .filter(({clone}) => clone !== null)
            .map(entry => ({
                entry,
                sourceRect: entry.source !== null && entry.source.visible && entry.surface.showing_on_its_workspace()
                    ? entry.source.get_meta_window().get_buffer_rect()
                    : null,
            }));
        for (const {entry, sourceRect} of exits) {
            if (sourceRect !== null)
                entry.clone.show();
        }
        if (!St.Settings.get().enable_animations) {
            for (const {entry, sourceRect} of exits) {
                if (sourceRect !== null) {
                    this._setActorProperties(
                        entry.clone, {...previewProperties(entry, sourceRect), opacity: 255}, false);
                } else {
                    entry.clone.opacity = 0;
                }
            }
            onComplete();
            return;
        }
        if (exits.length === 0) {
            this.remove_all_transitions();
            this.ease({
                opacity: 0,
                duration: EXIT_TIME,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete,
            });
            return;
        }

        for (const {entry, sourceRect} of exits) {
            if (sourceRect !== null)
                this._rebasePreview(entry, sourceRect);
        }

        let pending = exits.length;
        for (const {entry, sourceRect} of exits) {
            const {clone} = entry;
            entry.exitComplete = () => {
                if (entry.exitComplete === null)
                    return;
                entry.exitComplete = null;
                pending--;
                if (pending === 0)
                    onComplete();
            };
            const properties = sourceRect !== null
                ? {
                    ...previewProperties(entry, sourceRect),
                    opacity: 255,
                }
                : {opacity: 0};
            clone.ease({
                ...properties,
                duration: EXIT_TIME,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: entry.exitComplete,
            });
        }
    }

    _clearActors(preservePreviews = false) {
        this._disconnectDesktopStack();
        this._disconnectWindowSignals();
        this._disconnectSourceGeometry();
        if (!preservePreviews && this._presentation !== null)
            this._presentation.retain(new Set());
        for (const {actor, gesture, signal, sequenceSignal} of this._clickActions) {
            gesture.disconnect(signal);
            if (sequenceSignal !== 0)
                gesture.disconnect(sequenceSignal);
            actor.remove_action(gesture);
            actor._clickGesture = null;
        }
        this._clickActions = [];
        visitActorTree(this, actor => actor.remove_all_transitions());
        if (preservePreviews) {
            for (const {clone, source} of this._cloneEntries) {
                if (clone !== null && source !== null)
                    this.remove_child(clone);
            }
        }
        this._cloneEntries = [];
        this._targetActors = [];
        this.destroy_all_children();
        this._backdropActor = null;
    }

    destroy() {
        this._disconnectDesktopStack();
        this._disconnectKeyFocus();
        this._disconnectTheme();
        this._presentation.destroy();
        this._presentation = null;
        this._clearActors();
        this._chevronIcon = null;
        this._targets = Object.freeze([]);
        this._targetActors = [];
        this._chromeActors = [];
        this._backdropActor = null;
        this._fullLayout = null;
        this._workArea = null;
        this._enteredApplication = null;
        this._exitTargetIndex = null;
        this._confirmTarget = null;
        this._enterGroupRequested = null;
        this._leaveGroupRequested = null;
        this._pointerMoved = null;
        this._targetFocused = null;
        this._closeRequested = null;
        super.destroy();
    }
});
