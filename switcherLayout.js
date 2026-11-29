// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

export const ICON_SIZE = 64;
export const CHEVRON_SIZE = 24;
const GAP = 32;
const MARGIN = 48;

function inset(area, horizontal, vertical = horizontal) {
    return {x: area.x + horizontal, y: area.y + vertical,
        width: Math.max(1, area.width - horizontal * 2), height: Math.max(1, area.height - vertical * 2)};
}

function grid(indices, area, clearance, themeScale) {
    const cells = new Map();
    if (indices.length === 0)
        return cells;
    const gap = Math.min(GAP * themeScale, area.width / (indices.length * 2), area.height / (indices.length * 2));
    let best = null;
    for (let columns = 1; columns <= indices.length; columns++) {
        const rows = Math.ceil(indices.length / columns);
        const width = Math.max(1, (area.width - (columns - 1) * gap) / columns);
        const height = Math.max(1, (area.height - (rows - 1) * gap) / rows);
        const previewHeight = Math.max(1, height - clearance);
        const score = Math.min(width, previewHeight * 1.4);
        if (best === null || score > best.score)
            best = {columns, rows, width, height, score};
    }
    const width = Math.min(best.width, 360 * themeScale);
    const height = Math.min(best.height, width / 1.4 + clearance);
    const top = area.y + (area.height - best.rows * height - (best.rows - 1) * gap) / 2;
    indices.forEach((index, position) => {
        const row = Math.floor(position / best.columns);
        const column = position % best.columns;
        const count = Math.min(best.columns, indices.length - row * best.columns);
        cells.set(index, {
            x: area.x + (area.width - count * width - (count - 1) * gap) / 2 + column * (width + gap),
            y: top + row * (height + gap), width, height,
        });
    });
    return cells;
}

function fit(bounds, cell, clearance, themeScale, stack = false) {
    const padding = stack ? Math.min(12 * themeScale, cell.width * 0.1, cell.height * 0.1) : 0;
    const availableWidth = Math.max(1, cell.width - padding * 2);
    const availableHeight = Math.max(1, cell.height - clearance - padding * 2);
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

function groupChrome(cell, previewHeight, themeScale) {
    const iconSize = ICON_SIZE * themeScale;
    const iconY = previewHeight - iconSize / 2;
    return {
        x: cell.x, y: cell.y, width: cell.width,
        height: iconY + iconSize + (CHEVRON_SIZE + 24) * themeScale,
        previewHeight, previewWidth: cell.width, previewX: 0, previewY: 0,
        iconSize, iconX: (cell.width - iconSize) / 2, iconY, chromeScale: 1, rotation: 0,
    };
}

export function calculateFullLayout(targets, workArea, getBounds, themeScale = 1) {
    const area = inset(workArea, Math.min(MARGIN * themeScale, workArea.width / 8, workArea.height / 8));
    const clearance = (ICON_SIZE / 2 + CHEVRON_SIZE + 24) * themeScale;
    const topLevel = targets.flatMap((target, index) => target.kind === 'grouped-window' ? [] : [index]);
    const cells = grid(topLevel, area, clearance, themeScale);
    const geometries = new Map();
    const groups = [];
    for (const index of topLevel) {
        const target = targets[index];
        const cell = cells.get(index);
        if (target.kind === 'direct-window') {
            geometries.set(index, fit(getBounds(target), cell, clearance, themeScale));
            continue;
        }
        const children = targets.flatMap((child, childIndex) =>
            child.kind === 'grouped-window' && child.application === target.application ? [{target: child, index: childIndex}] : []);
        const previewHeight = Math.max(1, cell.height - clearance);
        geometries.set(index, groupChrome(cell, previewHeight, themeScale));
        children.forEach((child, depth) => {
            const geometry = fit(getBounds(child.target), cell, clearance, themeScale, true);
            const offset = Math.min(10 * themeScale, cell.width * 0.03, previewHeight * 0.03);
            const slot = depth === 0 ? 0 : 1 + (depth - 1) % 4;
            geometry.x += slot % 2 ? -offset : slot === 0 ? 0 : offset;
            geometry.y += slot === 0 ? 0 : offset;
            geometry.rotation = slot === 0 ? 0 : slot % 2 ? -3 : 3;
            geometries.set(child.index, geometry);
        });
        if (children.length > 0) {
            const corners = children.flatMap(child => {
                const geometry = geometries.get(child.index);
                const frame = rectInPreview(getBounds(child.target), geometry);
                return [frame.x, frame.x + frame.width].flatMap(x => [frame.y, frame.y + frame.height].map(y => previewPointOnStage(geometry, x, y)));
            });
            const x = Math.min(...corners.map(point => point.x));
            const y = Math.min(...corners.map(point => point.y));
            Object.assign(geometries.get(index), {
                previewX: x - cell.x,
                previewY: y - cell.y,
                previewWidth: Math.max(...corners.map(point => point.x)) - x,
                previewHeight: Math.max(...corners.map(point => point.y)) - y,
            });
        }
        groups.push({target, index, children});
    }
    return {geometries, groups, cells};
}

export function calculateEnteredLayout(targets, application, workArea, getBounds, themeScale, overviewSlots) {
    const groupIndex = targets.findIndex(target => target.kind === 'app-group' && target.application === application);
    if (groupIndex < 0)
        return null;

    const area = inset(workArea, workArea.width * 0.16, workArea.height * 0.14);
    const clearance = (ICON_SIZE / 2 + 8) * themeScale;
    area.height = Math.max(1, area.height - clearance);
    const windows = targets.flatMap((target, index) => {
        if (target.kind !== 'grouped-window' || target.application !== application)
            return [];
        const boundingBox = getBounds(target);
        const windowCenter = {x: boundingBox.x + boundingBox.width / 2, y: boundingBox.y + boundingBox.height / 2};
        return [{index, boundingBox, windowCenter, window: target.window}];
    });
    const gap = Math.min(20 * themeScale, area.width / (2 * windows.length));
    const geometries = new Map();
    if (windows.length) {
        for (const [x, y, width, height, member] of overviewSlots(windows, area, clearance + gap, gap))
            geometries.set(member.index, {x, y, width, height, iconSize: Math.min(width, ICON_SIZE * themeScale), chromeScale: 1, rotation: 0});
    }
    return {groupIndex, geometries};
}
