export const ALLOWED = new Set(['play', 'pause', 'toggle', 'next', 'previous', 'seek', 'volume', 'mute', 'shuffle', 'repeat', 'like', 'search', 'playResult', 'queue', 'playQueueItem', 'playlists', 'playPlaylist', 'enqueue']);
export function validCommand(x) { if (!x || typeof x !== 'object')
    return false; const c = x; if (!ALLOWED.has(c.command))
    return false; if (c.command === 'search')
    return typeof c.value === 'string' && c.value.trim().length > 0 && c.value.length <= 200; if (c.command === 'playPlaylist') {
    try {
        const u = new URL(c.value);
        return u.origin === 'https://music.youtube.com' && u.pathname === '/playlist' && !!u.searchParams.get('list');
    }
    catch {
        return false;
    }
} if (c.command === 'enqueue' || c.command === 'playQueueItem' || c.command === 'playResult') {
    try {
        const u = new URL(c.value);
        return u.origin === 'https://music.youtube.com' && u.pathname === '/watch' && /^[a-zA-Z0-9_-]{11}$/.test(u.searchParams.get('v') || '');
    }
    catch {
        return false;
    }
} if (c.command === 'seek')
    return Number.isFinite(c.value) && c.value >= 0 && c.value <= 86400; if (c.command === 'volume')
    return Number.isFinite(c.value) && c.value >= 0 && c.value <= 100; return true; }
