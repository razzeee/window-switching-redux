// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import assert from 'node:assert/strict';
import test from 'node:test';
import {calculateFullLayout, calculateEnteredLayout, ICON_SIZE, spatialNeighbor} from '../switcherLayout.js';
import {buildTraversal, getTopLevelIndices} from '../windowModel.js';

const area = {x: 100, y: 40, width: 1440, height: 856};
const bounds = target => target.window;
const app = {};
const other = {};
const record = (application = app, width = 800, height = 600) => ({window: {x: 0, y: 0, width, height}, application, auxiliarySurfaces: []});
const mixed = () => buildTraversal([
    record(), record(), record(), record(), record(app), record(app), record(other), record(other),
], 4);

test('arrows cross aligned monitor edges and otherwise wrap inside the local grid', () => {
    const target = (index, centerX, centerY) => ({index, centerX, centerY});
    const grids = new Map([
        [0, {area: {x: 0, y: 0, width: 100, height: 100},
            rows: [[target(0, 25, 30), target(2, 75, 30)], [target(4, 50, 80)]]}],
        [1, {area: {x: 100, y: 20, width: 100, height: 100},
            rows: [[target(1, 150, 40)], [target(3, 150, 90)]]}],
        [2, {area: {x: 0, y: -100, width: 100, height: 100},
            rows: [[target(5, 25, -40), target(6, 75, -40)]]}],
    ]);
    assert.equal(spatialNeighbor(grids, 0, 0, true, 1), 2);
    assert.equal(spatialNeighbor(grids, 0, 4, true, 1), 3);
    assert.equal(spatialNeighbor(grids, 1, 1, true, -1), 2);
    assert.equal(spatialNeighbor(grids, 0, 2, false, -1), 6);
    assert.equal(spatialNeighbor(grids, 2, 5, false, 1), 0);
    assert.equal(spatialNeighbor(grids, 1, 3, true, 1), 1);
});

test('right arrow chooses the better aligned target across two stacked neighboring monitors', () => {
    const grids = new Map([
        [0, {area: {x: 0, y: 0, width: 100, height: 200},
            rows: [[{index: 0, centerX: 50, centerY: 95}]]}],
        [1, {area: {x: 100, y: 0, width: 100, height: 100},
            rows: [[{index: 1, centerX: 150, centerY: 30}]]}],
        [2, {area: {x: 100, y: 100, width: 100, height: 100},
            rows: [[{index: 2, centerX: 150, centerY: 110}]]}],
    ]);
    assert.equal(spatialNeighbor(grids, 0, 0, true, 1), 2);
    grids.get(0).area.height = 100;
    assert.equal(spatialNeighbor(grids, 0, 0, true, 1), 1, 'a corner contact is not a right neighbor');
    grids.delete(1);
    assert.equal(spatialNeighbor(grids, 0, 0, true, 1), 0, 'without a right neighbor the row wraps');
});

function slots(members, available) {
    const columnWidth = available.width / members.length;
    return members.map((member, i) => {
        const {width, height} = member.boundingBox;
        const scale = Math.min(columnWidth / width, available.height / height, 0.95);
        return [available.x + i * columnWidth, available.y, width * scale, height * scale, member];
    });
}

test('group outline tightly encloses rotated wide window previews', () => {
    const targets = buildTraversal([record(app, 1600, 400), record(app, 1600, 400)], 0);
    const full = calculateFullLayout(targets, area, bounds, 1, slots);
    const group = full.geometries.get(0);
    const corners = full.groups[0].children.flatMap(({index}) => {
        const g = full.geometries.get(index);
        const angle = g.rotation * Math.PI / 180;
        return [0, 1].flatMap(x => [0, 1].map(y => ({
            x: g.x + x * g.width * Math.cos(angle) - y * g.height * Math.sin(angle),
            y: g.y + x * g.width * Math.sin(angle) + y * g.height * Math.cos(angle),
        })));
    });
    const minX = Math.min(...corners.map(p => p.x));
    const minY = Math.min(...corners.map(p => p.y));
    const maxX = Math.max(...corners.map(p => p.x));
    const maxY = Math.max(...corners.map(p => p.y));
    assert.ok(Math.abs(group.x + group.previewX - minX) < 3);
    assert.ok(Math.abs(group.y + (group.previewY ?? 0) - minY) < 3);
    assert.ok(Math.abs(group.previewWidth - (maxX - minX)) < 6);
    assert.ok(Math.abs(group.previewHeight - (maxY - minY)) < 6);
});

function contained(rect, container) {
    assert.ok(rect.width > 0 && rect.height > 0);
    assert.ok(rect.x >= container.x - 1e-6 && rect.y >= container.y - 1e-6);
    assert.ok(rect.x + rect.width <= container.x + container.width + 1e-6);
    assert.ok(rect.y + rect.height <= container.y + container.height + 1e-6);
}

test('top-level layout passes each window or front stack member to Shell and honors its returned slot', () => {
    const targets = mixed();
    const indices = getTopLevelIndices(targets);
    const overviewSlots = (members, available, workArea, clearance) => {
        assert.deepEqual(members.map(member => member.index), indices);
        assert.equal(workArea, area);
        assert.equal(clearance, ICON_SIZE / 2 + 48);
        for (const member of members) {
            const target = targets[member.index];
            const front = target.kind === 'app-group' ? target.windows[0] : target;
            assert.equal(member.boundingBox, bounds(front));
        }
        return slots(members.reverse(), available);
    };
    const full = calculateFullLayout(targets, area, bounds, 1, overviewSlots);
    assert.deepEqual([...full.cells.keys()], [...indices].reverse());
    for (const [index, cell] of full.cells) {
        contained(cell, area);
        const geometry = full.geometries.get(index);
        assert.equal(geometry.x, cell.x);
        assert.equal(geometry.y, cell.y);
        assert.equal(geometry.width, cell.width);
    }
});

test('stack footprint is independent of its window count and every member preserves aspect', () => {
    let footprint;
    for (const count of [2, 3, 30]) {
        const targets = buildTraversal(Array.from({length: count}, (_, i) => record(app, i % 2 ? 400 : 800, 600)), 0);
        const full = calculateFullLayout(targets, area, bounds, 1, slots);
        const group = full.geometries.get(0);
        const size = [group.width, group.height];
        if (footprint)
            assert.deepEqual(size, footprint);
        footprint = size;
        for (const {index} of full.groups[0].children) {
            const preview = full.geometries.get(index);
            assert.ok(Math.abs(preview.width / preview.height - targets[index].window.width / 600) < 1e-6);
            contained(preview, full.cells.get(0));
            assert.ok(Math.abs(preview.rotation) <= 4);
        }
        assert.equal(full.geometries.get(1).rotation, 0);
        assert.equal(group.iconSize, ICON_SIZE);
    }
});

test('entered layout gives overview slots only to members and preserves their target indices', () => {
    const targets = mixed();
    const slots = (members, available, workArea, clearance) => {
        assert.equal(members.length, 2);
        assert.equal(workArea, area);
        assert.equal(clearance, ICON_SIZE / 2 + 8);
        contained(available, area);
        return members.reverse().map((member, i) => [available.x + i * 220, available.y, 40, 150, member]);
    };
    const {geometries} = calculateEnteredLayout(targets, app, area, bounds, 1, slots);
    const indices = [...geometries.keys()];
    assert.ok(indices[0] > indices[1]);
    for (const index of indices) {
        assert.equal(geometries.get(index).iconSize, 40);
        assert.equal(targets[index].application, app);
        assert.equal(targets[index].kind, 'grouped-window');
        contained(geometries.get(index), area);
    }
});

for (const scale of [1, 2]) {
    for (const count of [1, 4, 6, 30]) {
        test(`${count} windows retain positive aspect-preserving previews at scale ${scale}`, () => {
            const targets = buildTraversal(Array.from({length: count}, (_, i) => record(null, i % 2 ? 300 : 1200, 600)), 4);
            const workArea = {x: -1920, y: 100, width: 1920 * scale, height: 1080 * scale};
            const full = calculateFullLayout(targets, workArea, bounds, scale, slots);
            for (const [index, geometry] of full.geometries) {
                contained(geometry, workArea);
                assert.ok(Math.abs(geometry.width / geometry.height - targets[index].window.width / 600) < 1e-6);
                assert.equal(geometry.iconSize, ICON_SIZE * scale);
            }
        });
    }
}

test('empty traversal and absent groups have no presentation', () => {
    assert.equal(calculateFullLayout([], area, bounds, 1, slots).geometries.size, 0);
    assert.equal(calculateEnteredLayout([], app, area, bounds), null);
});
