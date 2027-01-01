const planDigest = '493f9cedde2fd747f7354bf8fcca5b688aa1a043bce9855493eda42f01f01092';

// Demo positions in the clean 2400 × 1600 Bandar drawing, scaled to editor units.
const pontoons = [
    {letter: 'A', count: 34, start: [818, 420], end: [1346, 378]},
    {letter: 'B', count: 48, start: [565, 557], end: [1364, 491]},
    {letter: 'C', count: 46, start: [822, 705], end: [1394, 650]},
    {letter: 'D', count: 58, start: [531, 930], end: [1435, 855]},
    {letter: 'E', count: 34, start: [1724, 475], end: [1826, 846]}
];

export async function bandarMarkers(file, bitmap, clientId, records) {
    if (clientId !== 5 || records.length !== 220 || bitmap.width !== 2400 ||
        bitmap.height !== 1600 || !globalThis.crypto?.subtle) return null;

    const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const digest = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
    if (digest !== planDigest) return null;

    const ids = new Map(records.map(record => [record.berthNumber, record._docId]));
    const markers = new Map();
    const scale = 3200 / bitmap.width;
    for (const {letter, count, start, end} of pontoons) {
        const sidePier = letter === 'E';
        const width = letter === 'C' ? 29 : 37;
        const height = letter === 'C' ? 23 : 26;
        for (let n = 1; n <= count; n++) {
            const id = ids.get(letter + n);
            if (!id) return null;
            const fraction = Math.floor((n - 1) / 2) / (count / 2 - 1);
            const side = n % 2 ? -1 : 1;
            let x = start[0] + fraction * (end[0] - start[0]);
            let y = start[1] + fraction * (end[1] - start[1]);
            if (sidePier) {
                // Follow the bend at the southern end of the side pontoon.
                x = 1724 + (y - 475) * 0.21 + Math.max(0, y - 720) * 0.19 + side * 42;
            } else {
                y += side * 38;
            }
            markers.set(id, {
                x: Math.round(x * scale - width / 2),
                y: Math.round(y * scale - height / 2),
                width, height, rotation: 0
            });
        }
    }
    return markers.size === records.length ? markers : null;
}
