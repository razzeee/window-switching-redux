// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
    buildTraversal,
    getGroupIndices,
    getInitialSelection,
    getScopedRemovalSelection,
    getTopLevelIndices,
    moveInScope,
    moveSelection,
    removeWindowFromTraversal,
} from '../windowModel.js';

const windows = Object.fromEntries(
    ['F1', 'T1', 'F2', 'B1', 'T2', 'F3', 'U1'].map(name => [name, {name}]));
const apps = Object.fromEntries(
    ['Files', 'Text Editor', 'Browser'].map(name => [name, {name}]));

function record(windowName, appName = null) {
    return {
        window: windows[windowName],
        auxiliarySurfaces: Object.freeze([]),
        application: appName === null ? null : apps[appName],
    };
}

function labels(targets) {
    return targets.map(target => {
        if (target.kind === 'app-group')
            return `${target.application.name} group`;

        return `${target.window.name} ${target.kind === 'direct-window' ? 'direct' : 'grouped'}`;
    });
}

test('zero windows returns no targets', () => {
    assert.deepEqual(buildTraversal([], 4), []);
});

test('monitor groups share the recent limit and collapse only for a globally single-window app', () => {
    const records = ['F1', 'T1', 'F2', 'B1', 'T2', 'F3', 'U1'].map((name, i) =>
        ({...record(name, i < 4 ? null : 'Files'), monitor: i % 2}));
    const targets = buildTraversal(records, 4);
    assert.deepEqual(getTopLevelIndices(targets), [0, 1, 2, 3, 4, 7]);
    assert.deepEqual(getGroupIndices(targets, targets[4]), [5, 6]);
    assert.deepEqual(getGroupIndices(targets, targets[7]), [8]);
    const first = removeWindowFromTraversal(targets, 7, windows.T2, 1);
    assert.equal(first.targets[first.selectedIndex].monitor, 1);
    assert.equal(first.targets[first.selectedIndex].kind, 'app-group');
    const second = removeWindowFromTraversal(first.targets, first.selectedIndex, windows.U1, 1);
    assert.equal(second.targets[second.selectedIndex].window, windows.F3);
    assert.equal(second.targets[second.selectedIndex].kind, 'direct-window');
});

test('monitor groups follow their newest surviving member across successive closures', () => {
    const records = ['A', 'B', 'C', 'D', 'L1', 'R1', 'L2', 'R2'].map((name, index) => ({
        window: {name}, auxiliarySurfaces: [], application: index < 4 ? null : apps.Files,
        monitor: name.startsWith('R') ? 1 : 0,
    }));
    const targets = buildTraversal(records, 4);
    const first = removeWindowFromTraversal(targets, 4, records[4].window, 1);
    assert.deepEqual(labels(first.targets), [
        'A direct', 'B direct', 'C direct', 'D direct', 'Files group', 'R1 grouped', 'R2 grouped', 'Files group', 'L2 grouped',
    ]);
    assert.equal(first.selectedIndex, 7);
    assert.equal(first.targets[5], targets[8], 'the surviving preview keeps its target when the group moves');
    const second = removeWindowFromTraversal(first.targets, first.selectedIndex, records[5].window, 1);
    assert.deepEqual(labels(second.targets.slice(4)), ['Files group', 'L2 grouped', 'Files group', 'R2 grouped']);
    assert.equal(second.selectedIndex, 4);
});

for (const monitor of [undefined, 0]) {
    test(`reordering preserves collapsed direct slots and respects monitor mode: monitor=${monitor}`, () => {
        const records = [
            record('F1', 'Files'), record('T1', 'Text Editor'), record('B1', 'Browser'), record('U1', 'Browser'),
            record('F2', 'Files'), record('T2', 'Text Editor'), record('F3', 'Files'),
        ].map(entry => ({...entry, monitor}));
        const targets = buildTraversal(records, 0);
        const collapsed = removeWindowFromTraversal(targets, 0, windows.T1, 1);
        const result = removeWindowFromTraversal(collapsed.targets, collapsed.selectedIndex, windows.F1, 1);
        const topLevel = getTopLevelIndices(result.targets).map(index => labels([result.targets[index]])[0]);
        assert.deepEqual(topLevel, monitor === undefined
            ? ['Files group', 'T2 direct', 'Browser group']
            : ['Browser group', 'T2 direct', 'Files group']);
    });
}

test('one through four windows return only direct targets', () => {
    const records = [record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'), record('B1', 'Browser')];

    for (let count = 1; count <= 4; count++)
        assert.deepEqual(labels(buildTraversal(records.slice(0, count), 4)), records.slice(0, count).map(({window}) => `${window.name} direct`));
});

test('canonical mixed traversal has the exact target sequence', () => {
    const targets = buildTraversal([
        record('F1', 'Files'),
        record('T1', 'Text Editor'),
        record('F2', 'Files'),
        record('B1', 'Browser'),
        record('T2', 'Text Editor'),
        record('F3', 'Files'),
    ], 4);

    assert.deepEqual(labels(targets), [
        'F1 direct', 'T1 direct', 'F2 direct', 'B1 direct',
        'Text Editor group', 'T2 grouped',
        'Files group', 'F3 grouped',
    ]);
});

test('top-level navigation excludes grouped windows', () => {
    const targets = buildTraversal([
        record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'),
        record('B1', 'Browser'), record('T2', 'Text Editor'), record('F3', 'Files'),
    ], 4);

    assert.deepEqual(getTopLevelIndices(targets).map(index => labels([targets[index]])[0]), [
        'F1 direct', 'T1 direct', 'F2 direct', 'B1 direct',
        'Text Editor group', 'Files group',
    ]);
});

test('group navigation contains only app-local grouped windows', () => {
    const targets = buildTraversal([
        record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'),
        record('B1', 'Browser'), record('T2', 'Text Editor'), record('F3', 'Files'),
    ], 4);

    assert.deepEqual(getGroupIndices(targets, {application: apps.Files}).map(index => labels([targets[index]])[0]), [
        'F3 grouped',
    ]);
});

test('scoped movement wraps within the provided target indices', () => {
    const scope = Object.freeze([4, 7, 10]);

    assert.equal(moveInScope(4, 1, scope), 7);
    assert.equal(moveInScope(10, 1, scope), 4);
    assert.equal(moveInScope(4, -1, scope), 10);
});

test('scoped removal skips grouped representations at top level', () => {
    const targets = buildTraversal([
        record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'),
        record('B1', 'Browser'), record('T2', 'Text Editor'), record('F3', 'Files'),
    ], 4);
    const removedIndex = targets.findIndex(target =>
        target.kind === 'direct-window' && target.window === windows.B1);
    const result = removeWindowFromTraversal(targets, removedIndex, windows.B1, 1);
    const selectedIndex = getScopedRemovalSelection(
        targets,
        result.targets,
        removedIndex,
        1,
        getTopLevelIndices(targets),
        getTopLevelIndices(result.targets));

    assert.equal(result.targets[selectedIndex].kind, 'app-group');
    assert.equal(result.targets[selectedIndex].application, apps['Text Editor']);
});

test('scoped removal advances within an entered group', () => {
    const targets = buildTraversal([
        record('F1', 'Files'), record('T1', 'Text Editor'), record('T2', 'Text Editor'),
        record('B1', 'Browser'), record('F2', 'Files'), record('F3', 'Files'),
    ], 4);
    const removedIndex = targets.findIndex(target =>
        target.kind === 'grouped-window' && target.window === windows.F2);
    const result = removeWindowFromTraversal(targets, removedIndex, windows.F2, 1);
    const selectedIndex = getScopedRemovalSelection(
        targets,
        result.targets,
        removedIndex,
        1,
        getGroupIndices(targets, {application: apps.Files}),
        getGroupIndices(result.targets, {application: apps.Files}));

    assert.equal(result.targets[selectedIndex].window, windows.F3);
});

test('reverse invocation starts at the final top-level target', () => {
    const targets = buildTraversal([
        record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'),
        record('B1', 'Browser'), record('T2', 'Text Editor'), record('F3', 'Files'),
    ], 4);

    const selectedIndex = getInitialSelection(targets, windows.F1, -1);
    assert.equal(targets[selectedIndex].kind, 'app-group');
    assert.equal(targets[selectedIndex].application, apps.Files);
});

test('a recent single-window application receives no app group', () => {
    const targets = buildTraversal([
        record('B1', 'Browser'), record('F1', 'Files'), record('F2', 'Files'), record('F3', 'Files'), record('T1', 'Text Editor'),
    ], 4);

    assert.equal(targets.some(target => target.kind === 'app-group' && target.application === apps.Browser), false);
});

test('an older single-window application remains a direct window', () => {
    const targets = buildTraversal([
        record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'),
        record('B1', 'Files'), record('U1', 'Browser'),
    ], 4);

    assert.deepEqual(labels(targets), [
        'F1 direct', 'T1 direct', 'F2 direct', 'B1 direct', 'U1 direct',
    ]);
});

test('recent windows appear once and group activation resolves only to remaining windows', () => {
    const targets = buildTraversal([record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'), record('B1', 'Browser'), record('F3', 'Files')], 4);

    assert.equal(labels(targets).filter(label => label.startsWith('F1 ')).length, 1);
    assert.equal(labels(targets).filter(label => label.startsWith('F2 ')).length, 1);
    assert.deepEqual(targets.find(target => target.kind === 'app-group').windows.map(entry => entry.window), [windows.F3]);
});

test('unassociated windows stay direct and never form a group', () => {
    const targets = buildTraversal([record('U1'), record('F1', 'Files'), record('T1', 'Text Editor'), record('B1', 'Browser'), record('F2', 'Files')], 4);

    assert.equal(labels(targets)[0], 'U1 direct');
    assert.equal(targets.some(target => target.kind === 'app-group' && target.application === null), false);
});

test('more than four unassociated windows remain direct targets in MRU order', () => {
    const records = Object.keys(windows).map(name => record(name));
    const targets = buildTraversal(records, 4);

    assert.deepEqual(labels(targets), records.map(({window}) => `${window.name} direct`));
    assert.ok(targets.every(target => target.application === null));
    assert.deepEqual(getTopLevelIndices(targets), records.map((_, index) => index));
    assert.equal(targets[getInitialSelection(targets, windows.F1, -1)].window, windows.U1);
});

test('older unassociated windows follow recent direct targets before application groups', () => {
    const targets = buildTraversal([
        record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'),
        record('B1', 'Browser'), record('T2'), record('F3', 'Files'), record('U1'),
    ], 4);

    assert.deepEqual(labels(targets), [
        'F1 direct', 'T1 direct', 'F2 direct', 'B1 direct', 'T2 direct', 'U1 direct',
        'Files group', 'F3 grouped',
    ]);
    assert.equal(targets[4].application, null);
    assert.equal(targets[5].application, null);

    for (const [direction, expectedLabel] of [[1, 'Files group'], [-1, 'T2 direct']]) {
        const result = removeWindowFromTraversal(targets, 5, windows.U1, direction);
        const selectedIndex = getScopedRemovalSelection(
            targets, result.targets, 5, direction,
            getTopLevelIndices(targets), getTopLevelIndices(result.targets));
        assert.equal(labels(result.targets)[selectedIndex], expectedLabel);
        assert.equal(result.targets.some(target => target.window === windows.U1), false);
        assert.equal(result.targets.find(target => target.window === windows.T2).application, null);
    }

    const result = removeWindowFromTraversal(targets, 5, windows.F1, 1);
    assert.equal(result.targets[result.selectedIndex].window, windows.U1);
});

test('group order uses each application newest remaining window', () => {
    const targets = buildTraversal([
        record('F1', 'Files'), record('T1', 'Text Editor'), record('B1', 'Browser'), record('F2', 'Files'), record('T2', 'Text Editor'), record('F3', 'Files'),
    ], 4);

    assert.deepEqual(targets.filter(target => target.kind === 'app-group').map(target => target.application.name), ['Text Editor', 'Files']);
});

test('forward and reverse traversal are exact circular inverses', () => {
    const targets = buildTraversal([record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'), record('B1', 'Browser'), record('F3', 'Files')], 4);

    for (let index = 0; index < targets.length; index++) {
        assert.equal(moveSelection(moveSelection(index, 1, targets.length), -1, targets.length), index);
        assert.equal(moveSelection(moveSelection(index, -1, targets.length), 1, targets.length), index);
    }
});

test('the starting direct target remains reachable after forward wrap', () => {
    const targets = buildTraversal([record('F1', 'Files'), record('T1', 'Text Editor')], 4);
    let selectedIndex = getInitialSelection(targets, windows.F1, 1);

    selectedIndex = moveSelection(selectedIndex, 1, targets.length);
    assert.equal(targets[selectedIndex].window, windows.F1);
});

test('removal selects the next target in each traversal direction', () => {
    const targets = buildTraversal([record('F1', 'Files'), record('T1', 'Text Editor'), record('B1', 'Browser')], 4);

    const forward = removeWindowFromTraversal(targets, 1, windows.T1, 1);
    assert.equal(forward.targets[forward.selectedIndex].window, windows.B1);

    const reverse = removeWindowFromTraversal(targets, 1, windows.T1, -1);
    assert.equal(reverse.targets[reverse.selectedIndex].window, windows.F1);
});

test('removing a recent window does not promote a group member', () => {
    const targets = buildTraversal([record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'), record('B1', 'Browser'), record('F3', 'Files')], 4);
    const result = removeWindowFromTraversal(targets, 0, windows.F1, 1);

    assert.equal(result.targets.some(target => target.window === windows.F1), false);
    assert.equal(result.targets[result.selectedIndex].window, windows.T1);
    assert.equal(result.targets.filter(target => target.kind === 'direct-window').length, 3);
    assert.deepEqual(result.targets.find(target => target.kind === 'app-group').windows.map(entry => entry.window), [windows.F3]);
});

test('a selected group stays selected when its newest window closes', () => {
    const targets = buildTraversal([record('T1', 'Text Editor'), record('T2', 'Text Editor'), record('U1'), record('B1', 'Browser'),
        record('F1', 'Files'), record('F2', 'Files'), record('F3', 'Files')], 4);
    const groupIndex = targets.findIndex(target => target.kind === 'app-group');
    const result = removeWindowFromTraversal(targets, groupIndex, windows.F1, 1);

    assert.equal(result.targets[result.selectedIndex].kind, 'app-group');
    assert.equal(result.targets[result.selectedIndex].application, apps.Files);
    assert.equal(result.targets[result.selectedIndex].windows[0].window, windows.F2);
});

test('a group disappears when its final remaining window closes', () => {
    const targets = buildTraversal([record('F1', 'Files'), record('T1', 'Text Editor'), record('F2', 'Files'), record('B1', 'Browser'), record('F3', 'Files')], 4);
    const result = removeWindowFromTraversal(targets, 0, windows.F3, 1);
    const group = result.targets.find(target => target.kind === 'app-group');

    assert.equal(group, undefined);
    assert.deepEqual(labels(result.targets), ['F1 direct', 'T1 direct', 'F2 direct', 'B1 direct']);
});

for (const direction of [-1, 1]) {
    for (const recentLimit of [0, 1]) {
        test(`closure collapses a single-window app in place, recent=${recentLimit}, direction=${direction}`, () => {
            const targets = buildTraversal([
                record('F1', 'Files'), record('F2', 'Files'), record('T1', 'Text Editor'),
            ], recentLimit);
            const groupIndex = targets.findIndex(target => target.kind === 'app-group');
            const result = removeWindowFromTraversal(targets, groupIndex, windows.F1, direction);
            const remaining = result.targets.find(target => target.window === windows.F2);
            assert.equal(remaining.kind, 'direct-window');
            assert.equal(result.targets.some(target => target.kind === 'app-group'), false);
            assert.equal(result.targets[result.selectedIndex], remaining);
            assert.deepEqual(getGroupIndices(result.targets, targets[groupIndex]), []);
            const selected = getScopedRemovalSelection(targets, result.targets, groupIndex, direction,
                getTopLevelIndices(targets), getTopLevelIndices(result.targets));
            assert.equal(result.targets[selected], remaining);
            assert.deepEqual(labels(result.targets), ['T1 direct', 'F2 direct']);
        });
    }
}
