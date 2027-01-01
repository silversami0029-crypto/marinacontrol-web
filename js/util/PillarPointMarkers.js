const originalDigest = 'c6abef6c26f3c10edd9a894fa8363c2af97ee58c8ef605d6ff12b6be6b84a06f';

// Original drawing pixels. Each side spans the outermost slip centres.
// Endpoints run from the dock entrance outward. These are demo positions.
const docks = [
    ['A', 54, [26, 275, 196], [26, 275, 219], false],
    ['B', 46, [29, 270, 289], [29, 270, 317], false],
    ['C', 41, [30, 271, 405], [29, 271, 438], true],
    ['D', 36, [507, 331, 121], [502, 334, 144], false],
    ['E', 25, [505, 354, 235], [505, 354, 269], false],
    ['F', 66, [557, 876, 113], [557, 876, 137], true],
    ['G', 56, [562, 870, 209], [562, 870, 238], true],
    ['H', 45, [560, 861, 334], [674, 860, 372], true]
];

export async function pillarPointMarkers(file, bitmap, clientId, records) {
    if (clientId !== 17 || bitmap.width !== 1128 || bitmap.height !== 475 ||
        records.length !== 369 || !globalThis.crypto?.subtle) return null;

    const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const digest = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
    if (digest !== originalDigest) return null;

    const ids = new Map(records.map(record => [record.berthNumber, record._docId]));
    const markers = new Map();
    const scale = 3200 / 1128;
    for (const [dock, count, top, bottom, oddAbove] of docks) {
        const rows = [[], []];
        for (let index = 1; index <= count; index++) {
            let number = index;
            if (dock === 'C' && index > 36) number += 5;
            if (dock === 'E' && index > 18) number += 7;
            const id = ids.get(dock + number);
            if (!id) return null;
            const above = dock === 'H' ? index <= 27 : Boolean(number % 2) === oddAbove;
            rows[above ? 0 : 1].push(id);
        }
        for (const [side, row] of rows.entries()) {
            const [first, last, y] = side === 0 ? top : bottom;
            const step = (last - first) / (row.length - 1);
            const width = Math.floor(Math.abs(step) * scale) - 4;
            const height = Math.floor(width * 0.87);
            row.forEach((id, index) => {
                const x = first + step * index;
                markers.set(id, {
                    x: Math.round(x * scale - width / 2),
                    y: Math.round(y * scale - height / 2),
                    width, height, rotation: 0
                });
            });
        }
    }
    return markers.size === records.length ? markers : null;
}
