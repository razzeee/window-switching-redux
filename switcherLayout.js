// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

export const ICON_SIZE = 64;
export const CHEVRON_SIZE = 24;
const MARGIN = 48;

export function nearestAlignedTarget(targets, origin, coordinate) {
    return targets.reduce((best, target) =>
        Math.abs(target[coordinate] - origin[coordinate]) < Math.abs(best[coordinate] - origin[coordinate]) ? target : best);
}

export function spatialNeighbor(grids, monitor, index, horizontal, direction) {
    const {area, rows} = grids.get(monitor);
    const rowIndex = rows.findIndex(row => row.some(target => target.index === index));
    const row = rows[rowIndex];
    const column = row.findIndex(target => target.index === index);
    const origin = row[column];
    if (horizontal && row[column + direction])
        return row[column + direction].index;
    if (!horizontal && rows[rowIndex + direction])
        return nearestAlignedTarget(rows[rowIndex + direction], origin, 'centerX').index;

    const along = horizontal ? 'x' : 'y';
    const across = horizontal ? 'y' : 'x';
    const length = horizontal ? 'width' : 'height';
    const breadth = horizontal ? 'height' : 'width';
    const alignment = horizontal ? 'centerY' : 'centerX';
    const edge = direction > 0 ? 0 : -1;
    let next = null;
    let distance = Infinity;
    for (const {area: other, rows: otherRows} of grids.values()) {
        const gap = direction > 0 ? other[along] - area[along] - area[length] : area[along] - other[along] - other[length];
        const overlap = Math.min(area[across] + area[breadth], other[across] + other[breadth]) - Math.max(area[across], other[across]);
        if (gap < 0 || gap > distance || overlap <= 0)
            continue;
        const candidates = horizontal ? otherRows.map(line => line.at(edge)) : otherRows.at(edge);
        const candidate = nearestAlignedTarget(candidates, origin, alignment);
        next = gap < distance ? candidate : nearestAlignedTarget([next, candidate], origin, alignment);
        distance = gap;
    }
    if (next)
        return next.index;
    if (horizontal) {
        const targets = rows.flat();
        const offset = targets.indexOf(origin);
        return targets[(offset + direction + targets.length) % targets.length].index;
    }
    return nearestAlignedTarget(rows.at(direction > 0 ? 0 : -1), origin, 'centerX').index;
}

function inset(area, horizontal, vertical = horizontal) {
    return {x: area.x + horizontal, y: area.y + vertical,
        width: Math.max(1, area.width - horizontal * 2), height: Math.max(1, area.height - vertical * 2)};
}

function placeOverviewTargets(members, area, workArea, clearance, overviewSlots) {
    const rows = [];
    const available = {...area, height: Math.max(1, area.height - clearance)};
    const slots = members.length ? overviewSlots(members, available, workArea, clearance, rows) : [];
    return {slots, rows};
}

function windowGeometry(x, y, width, height, iconSize) {
    return {x, y, width, height, iconSize, chromeScale: 1, rotation: 0};
}

function fitStackMember(bounds, cell, themeScale) {
    const padding = Math.min(12 * themeScale, cell.width * 0.1, cell.height * 0.1);
    const availableWidth = Math.max(1, cell.width - padding * 2);
    const availableHeight = Math.max(1, cell.height - padding * 2);
    const scale = Math.min(availableWidth / Math.max(1, bounds.width), availableHeight / Math.max(1, bounds.height));
    const width = Math.max(1, bounds.width) * scale;
    const height = Math.max(1, bounds.height) * scale;
    return {
        x: cell.x + (cell.width - width) / 2,
        y: cell.y + padding + (availableHeight - height) / 2,
        width, height, chromeScale: 1, iconSize: ICON_SIZE * themeScale, rotation: 0,
    };
}

export function rectInPreview(bounds, geometry, rect = bounds.frame) {
    if (!rect)
        return {x: 0, y: 0, width: geometry.width, height: geometry.height};
    const scale = Math.min(geometry.width / bounds.width, geometry.height / bounds.height);
    return {x: (rect.x - bounds.x) * scale, y: (rect.y - bounds.y) * scale,
        width: rect.width * scale, height: rect.height * scale};
}

export function previewPointOnStage(geometry, x, y) {
    const angle = geometry.rotation * Math.PI / 180;
    return {x: geometry.x + x * Math.cos(angle) - y * Math.sin(angle),
        y: geometry.y + x * Math.sin(angle) + y * Math.cos(angle)};
}

function groupChrome(cell, front, themeScale) {
    const iconSize = ICON_SIZE * themeScale;
    const iconX = front.x - cell.x + (front.width - iconSize) / 2;
    const iconY = front.y - cell.y + front.height - iconSize / 2;
    return {
        x: cell.x, y: cell.y, width: cell.width,
        height: iconY + iconSize + (CHEVRON_SIZE + 24) * themeScale,
        iconSize, iconX, iconY, chromeScale: 1, rotation: 0,
    };
}

export function calculateFullLayout(targets, workArea, getBounds, themeScale, overviewSlots) {
    const area = inset(workArea, Math.min(MARGIN * themeScale, workArea.width / 8, workArea.height / 8));
    const hasChevron = targets.some(target => target.kind === 'app-group' && target.windows.length > 1);
    const clearance = (ICON_SIZE / 2 + (hasChevron ? CHEVRON_SIZE + 24 : 8)) * themeScale;
    const members = targets.flatMap((target, index) => {
        if (target.kind === 'grouped-window')
            return [];
        const front = target.kind === 'app-group' ? target.windows[0] : target;
        return [{index, boundingBox: getBounds(front)}];
    });
    const cells = new Map();
    const geometries = new Map();
    const groups = [];
    const {slots, rows} = placeOverviewTargets(members, area, workArea, clearance, overviewSlots);
    for (const [x, y, width, height, {index}] of slots) {
        const target = targets[index];
        const cell = {x, y, width, height};
        cells.set(index, cell);
        if (target.kind === 'direct-window') {
            geometries.set(index, windowGeometry(x, y, width, height, ICON_SIZE * themeScale));
            continue;
        }
        const children = targets.flatMap((child, childIndex) =>
            child.kind === 'grouped-window' && child.application === target.application ? [{target: child, index: childIndex}] : []);
        children.forEach((child, depth) => {
            const geometry = fitStackMember(getBounds(child.target), cell, themeScale);
            const offset = Math.min(10 * themeScale, cell.width * 0.03, cell.height * 0.03);
            const slot = depth === 0 ? 0 : 1 + (depth - 1) % 4;
            geometry.x += slot % 2 ? -offset : slot === 0 ? 0 : offset;
            geometry.y += slot === 0 ? 0 : offset;
            geometry.rotation = slot === 0 ? 0 : slot % 2 ? -3 : 3;
            geometries.set(child.index, geometry);
        });
        const corners = children.flatMap(child => {
            const geometry = geometries.get(child.index);
            const frame = rectInPreview(getBounds(child.target), geometry);
            return [frame.x, frame.x + frame.width].flatMap(x => [frame.y, frame.y + frame.height].map(y => previewPointOnStage(geometry, x, y)));
        });
        const left = Math.min(...corners.map(point => point.x));
        const top = Math.min(...corners.map(point => point.y));
        geometries.set(index, {
            ...groupChrome(cell, geometries.get(children[0].index), themeScale),
            previewX: left - cell.x,
            previewY: top - cell.y,
            previewWidth: Math.max(...corners.map(point => point.x)) - left,
            previewHeight: Math.max(...corners.map(point => point.y)) - top,
        });
        groups.push({target, index, children});
    }
    return {geometries, groups, cells, rows};
}

export function calculateEnteredLayout(targets, application, workArea, getBounds, themeScale, overviewSlots) {
    const groupIndex = targets.findIndex(target => target.kind === 'app-group' && target.application === application);
    if (groupIndex < 0)
        return null;

    const area = inset(workArea, workArea.width * 0.16, workArea.height * 0.14);
    const clearance = (ICON_SIZE / 2 + 8) * themeScale;
    const windows = targets.flatMap((target, index) => {
        if (target.kind !== 'grouped-window' || target.application !== application)
            return [];
        return [{index, boundingBox: getBounds(target)}];
    });
    const geometries = new Map();
    const {slots, rows} = placeOverviewTargets(windows, area, workArea, clearance, overviewSlots);
    for (const [x, y, width, height, member] of slots)
        geometries.set(member.index, windowGeometry(x, y, width, height, Math.min(width, ICON_SIZE * themeScale)));
    return {groupIndex, geometries, rows};
}
