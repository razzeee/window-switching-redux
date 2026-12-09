// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';

const areas = [
    {x: 0, y: 32, width: 1920, height: 1048},
    {x: 1920, y: 0, width: 1920, height: 1080},
    {x: 0, y: -1080, width: 3840, height: 1080},
];
const monitors = [{x: 0, y: 0, width: 1920, height: 1080}, ...areas.slice(1)];
const modules = new Map([
    ['resource:///org/gnome/shell/ui/workspace.js', 'export class WorkspaceLayout {}'],
    ['resource:///org/gnome/shell/ui/windowPreview.js', 'export class WindowPreview {}'],
    ['./switcherPresentation.js', 'export class SwitcherPresentation {}'],
    ['gi://GLib', 'export default {}'],
    ['gi://Gio', 'export default {Settings: class {}}'],
    ['gi://Atk', 'export default {Role: {MENU: 1}}'],
    ['gi://Clutter', 'export default {ShaderEffect: class {}}'],
    ['gi://Cogl', 'export default {}'],
    ['gi://GObject', 'export default {registerClass: klass => klass}'],
    ['gi://Meta', 'export default {}'],
    ['gi://Pango', 'export default {}'],
    ['gi://Shell', 'export default {}'],
    ['gi://St', `export default {ThemeContext: {get_for_stage: () => ({scale_factor: 1})}, ButtonMask: {PRIMARY: 1}, Widget: class {
        _init() {}
        set_size(width, height) { this.width = width; this.height = height; }
        add_child() {}
    }, Button: class {
        constructor(properties) { Object.assign(this, properties); }
        connect(signal, callback) { this[signal] = callback; }
        set_position() {}
        set_size() {}
        show() { this.visible = true; }
        hide() { this.visible = false; }
        fake_release() {}
        destroy() {}
    }}`],
    ['resource:///org/gnome/shell/ui/main.js', `export const layoutManager = {
        monitors: ${JSON.stringify(monitors)},
        getWorkAreaForMonitor(index) { return ${JSON.stringify(areas)}[index]; }
    }`],
]);
const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
        if (['../switcherView.js', '../switcherMonitorView.js'].some(path => context.parentURL === new URL(path, import.meta.url).href) && modules.has(specifier))
            return {url: `data:text/javascript,${encodeURIComponent(modules.get(specifier))}`, shortCircuit: true};
        return nextResolve(specifier, context);
    },
});
let SwitcherView;
let MonitorSwitcherView;
try {
    ({SwitcherView} = await import('../switcherView.js'));
    ({MonitorSwitcherView} = await import('../switcherMonitorView.js'));
} finally {
    hooks.deregister();
}

test('a remote backdrop returns to the local group and an emptied monitor releases the other grid', t => {
    const previousStage = globalThis.stage;
    globalThis.stage = {width: 3840, height: 1880};
    t.after(() => { globalThis.stage = previousStage; });
    t.mock.method(SwitcherView.prototype, 'build', () => {});
    const enterGroup = t.mock.method(SwitcherView.prototype, 'enterGroup', () => {});
    t.mock.method(SwitcherView.prototype, 'leaveGroup', () => {});
    t.mock.method(SwitcherView.prototype, 'setTargets', () => {});
    t.mock.method(SwitcherView.prototype, 'setInactive', function (inactive) { this._inactive = inactive; });
    t.mock.method(SwitcherView.prototype, 'destroy', () => {});
    t.mock.getter(SwitcherView.prototype, 'workArea', () => areas[0]);
    const targets = [{kind: 'app-group', monitor: 0}, {kind: 'direct-window', monitor: 1}];
    const view = new MonitorSwitcherView(targets, {leaveGroupRequested: () => view.leaveGroup()});
    view.build();
    const remote = view._overlays.get(1);
    view.enterGroup(targets[0]);
    assert.equal(enterGroup.mock.calls[0].arguments[0], targets[0]);
    assert.ok(remote.shade.visible && remote.view._inactive);
    remote.shade.clicked();
    assert.ok(!remote.shade.visible && !remote.view._inactive);
    view.enterGroup(targets[0]);
    view.setTargets([targets[1]]);
    assert.ok(!view.hasMultipleOverlays && !remote.shade.visible && !remote.view._inactive);
    assert.deepEqual(view.groupOrder, []);
});

test('Down crosses to the aligned monitor even when its panel reduces the work area', () => {
    const view = Object.create(MonitorSwitcherView.prototype);
    view._targets = monitors.map((_, monitor) => ({monitor}));
    view._overlays = new Map(areas.map((workArea, monitor) => {
        const centerX = monitor === 1 ? 2880 : 960;
        const row = [{index: 0, centerX, centerY: workArea.y + 100}];
        return [monitor, {indices: [monitor], view: {workArea, navigationRows: [row]}}];
    }));
    assert.equal(view.spatialNeighbor(2, false, 1), 0);
});

for (const initialMonitor of [0, 1, 2]) {
    test(`open switcher retains the work area of invocation monitor ${initialMonitor}`, t => {
        for (const property of ['stage', 'display']) {
            const previous = Object.getOwnPropertyDescriptor(globalThis, property);
            t.after(() => {
                if (previous)
                    Object.defineProperty(globalThis, property, previous);
                else
                    delete globalThis[property];
            });
        }
        let pointerMonitor = initialMonitor;
        globalThis.stage = {width: 3840, height: 1880};
        globalThis.display = {get_current_monitor: () => pointerMonitor};
        const view = Object.create(SwitcherView.prototype);
        view._init([], {});
        const expected = pointerMonitor;
        assert.deepEqual(view._workArea, areas[expected]);

        pointerMonitor = (expected + 1) % monitors.length;
        assert.deepEqual(view._workArea, areas[expected], 'moving the pointer must not move an open switcher');
    });
}
