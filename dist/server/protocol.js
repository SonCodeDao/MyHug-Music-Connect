export const ALLOWED = new Set(['play', 'pause', 'toggle', 'next', 'previous', 'seek', 'volume', 'mute', 'shuffle', 'repeat', 'like', 'search', 'playResult', 'queue', 'playQueueItem']);
export function validCommand(x) { if (!x || typeof x !== 'object')
    return false; const c = x; if (!ALLOWED.has(c.command))
    return false; if (c.command === 'seek')
    return Number.isFinite(c.value) && c.value >= 0 && c.value <= 86400; if (c.command === 'volume')
    return Number.isFinite(c.value) && c.value >= 0 && c.value <= 100; return true; }
