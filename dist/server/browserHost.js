import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import WebSocket from 'ws';
const serverUrl = `ws://127.0.0.1:${process.env.MYHUG_PORT || 47831}/ws`;
const profile = path.join(process.env.LOCALAPPDATA || os.homedir(), 'MyHug Music Connect', 'ChromeProfile');
const chromeCandidates = [
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
];
let browser = null;
let page = null;
let socket = null;
let retry;
let publishing;
let stopping = false;
let snapshotBusy = false;
let ensuringPage = null;
const send = (data) => { if (socket?.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify(data)); };
const isOpen = () => !!page && !page.isClosed() && page.url().startsWith('https://music.youtube.com/');
async function ensurePage() {
    if (ensuringPage)
        return ensuringPage;
    const ensure = async () => {
        if (!browser)
            return false;
        if (page && !page.isClosed() && isOpen())
            return true;
        const pages = await browser.pages();
        const ytm = pages.find(candidate => !candidate.isClosed() && candidate.url().startsWith('https://music.youtube.com/'));
        if (ytm) {
            page = ytm;
            return true;
        }
        if (page && !page.isClosed()) {
            const url = page.url();
            if (/^https:\/\/(accounts\.google\.com|myaccount\.google\.com|consent\.youtube\.com)\//i.test(url) || /^https:\/\/(www\.)?youtube\.com\/signin(?:[/?#]|$)/i.test(url))
                return false;
            await page.goto('https://music.youtube.com', { waitUntil: 'domcontentloaded' });
            return true;
        }
        page = await browser.newPage();
        await page.goto('https://music.youtube.com', { waitUntil: 'domcontentloaded' });
        return true;
    };
    ensuringPage = ensure();
    try {
        return await ensuringPage;
    }
    finally {
        ensuringPage = null;
    }
}
async function stateSnapshot() {
    await ensurePage().catch(() => false);
    if (!isOpen())
        return { ytmReady: false, playerConnected: false, track: null, playing: false, currentTime: 0, duration: 0, volume: 0.5, muted: false };
    return page.evaluate(() => {
        const bar = document.querySelector('ytmusic-player-bar');
        const media = document.querySelector('video,audio');
        const title = (bar?.querySelector('.title[title],.title')?.getAttribute('title') || bar?.querySelector('.title')?.textContent || '').trim();
        const byline = (bar?.querySelector('.byline')?.textContent || '').trim();
        const image = bar?.querySelector('img')?.src || '';
        const artwork = image.replace(/=w\d+-h\d+(?:-[a-z0-9-]+)?$/i, '=w1200-h1200-l90-rj');
        const slider = document.querySelector('#volume-slider');
        const buttons = bar ? Array.from(bar.querySelectorAll('button,[role="button"]')) : [];
        const label = (el) => `${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''}`.trim().toLowerCase();
        const shuffleButton = buttons.find(el => /shuffle/.test(label(el)));
        const shuffleLabel = shuffleButton ? label(shuffleButton) : '';
        const repeatButton = buttons.find(el => /repeat/.test(label(el)));
        const repeatLabel = repeatButton ? label(repeatButton) : '';
        const likeButton = buttons.find(el => /^(like|unlike|remove like)/.test(label(el)));
        const repeat = /repeat one/.test(repeatLabel) ? 'one'
            : /repeat (all|playlist)/.test(repeatLabel) || /turn repeat off/.test(repeatLabel) ? 'all'
                : 'off';
        return {
            ytmReady: true,
            playerConnected: !!media || !!title,
            track: title ? { title, artist: byline, album: '', artwork } : null,
            playing: !!media && !media.paused && !media.ended,
            currentTime: media?.currentTime || 0,
            duration: media?.duration || 0,
            volume: slider ? Number(slider.value) / 100 : media?.volume ?? 0.5,
            muted: !!media?.muted,
            shuffle: !!shuffleButton && (/turn shuffle off|shuffle is on/.test(shuffleLabel) || shuffleButton.getAttribute('aria-pressed') === 'true' || getComputedStyle(shuffleButton).color !== 'rgb(144, 144, 144)'),
            repeat,
            liked: !!likeButton && /^(unlike|remove like)/.test(label(likeButton)),
        };
    }).catch(() => ({ ytmReady: false, playerConnected: false, track: null, playing: false, currentTime: 0, duration: 0, volume: 0.5, muted: false }));
}
async function openQueuePanel() {
    if (!isOpen())
        return;
    await page.evaluate(() => {
        const deep = (root, selector) => { const out = [], visit = (node) => { out.push(...Array.from(node.querySelectorAll(selector))); for (const el of Array.from(node.querySelectorAll('*')))
            if (el.shadowRoot)
                visit(el.shadowRoot); }; visit(root); return [...new Set(out)]; };
        const panel = deep(document, 'ytmusic-player-queue,ytmusic-playlist-panel').some(el => {
            const style = getComputedStyle(el), rect = el.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        });
        if (panel)
            return;
        const bar = deep(document, 'ytmusic-player-bar')[0];
        const toggle = bar && deep(bar, 'button,[role="button"]').find(el => /queue|up next/i.test(`${el.getAttribute('aria-label') || ''} ${el.title || ''} ${el.id}`));
        toggle?.click();
    });
    await new Promise(r => setTimeout(r, 300));
}
async function command(name, value) {
    if (!await ensurePage() || !isOpen())
        return { ok: false, error: 'youtube_music_tab_not_found' };
    if (name === 'search') {
        const beforeResults = await collectResults();
        const beforeSignature = beforeResults.map(item => item.url).join('|');
        const beforeQuery = await page.evaluate(() => {
            const deep = (selector) => { const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll(selector))); for (const el of Array.from(root.querySelectorAll('*')))
                if (el.shadowRoot)
                    visit(el.shadowRoot); }; visit(document); return [...new Set(out)]; };
            return deep('input').find(el => el instanceof HTMLInputElement && (el.id === 'input' || !!el.closest('ytmusic-search-box')))?.value?.trim().toLocaleLowerCase() || '';
        });
        const started = await page.evaluate(async (query) => {
            const deep = (selector) => {
                const out = [], visit = (root) => {
                    out.push(...Array.from(root.querySelectorAll(selector)));
                    for (const el of Array.from(root.querySelectorAll('*')))
                        if (el.shadowRoot)
                            visit(el.shadowRoot);
                };
                visit(document);
                return [...new Set(out)];
            };
            const findInput = () => deep('input').find(el => el instanceof HTMLInputElement && (el.id === 'input' || /search/i.test(el.getAttribute('aria-label') || el.placeholder || '') || !!el.closest('ytmusic-search-box')));
            let input = findInput();
            if (!input) {
                const openSearch = deep('button,[role="button"]').find(el => /initiate search|search/i.test(`${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''}`));
                openSearch?.click();
                for (let i = 0; i < 20 && !input; i++) {
                    await new Promise(r => setTimeout(r, 100));
                    input = findInput();
                }
            }
            if (!input)
                return false;
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
            setter?.call(input, query);
            input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: query }));
            input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
            const button = deep('button,[role="button"]').find(el => /search/i.test(`${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''} ${el.id}`));
            if (button)
                button.click();
            else
                input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, composed: true }));
            return true;
        }, String(value || ''));
        if (!started)
            return { ok: false, error: 'search_control_not_found' };
        const requestedQuery = String(value || '').trim().toLocaleLowerCase();
        for (let i = 0; i < 50; i++) {
            const results = await collectResults();
            const signature = results.map(item => item.url).join('|');
            if (results.length && (beforeQuery === requestedQuery || signature !== beforeSignature || i >= 8))
                return { ok: true, results };
            await new Promise(r => setTimeout(r, 300));
        }
        return { ok: false, results: [], error: 'search_no_results' };
    }
    if (name === 'queue') {
        await openQueuePanel();
        for (let i = 0; i < 20; i++) {
            const queue = await collectQueue();
            if (queue.length)
                return { ok: true, queue };
            await new Promise(r => setTimeout(r, 300));
        }
        return { ok: false, queue: [], error: 'queue_empty_or_unavailable' };
    }
    if (name === 'enqueue') {
        const videoId = new URL(String(value)).searchParams.get('v');
        const found = await page.evaluate((id) => {
            const deep = (selector) => { const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll(selector))); for (const el of Array.from(root.querySelectorAll('*')))
                if (el.shadowRoot)
                    visit(el.shadowRoot); }; visit(document); return [...new Set(out)]; };
            const links = deep('a[href*="watch?v="]');
            const link = links.find(a => new URL(a.href, location.origin).searchParams.get('v') === id);
            if (!link)
                return false;
            let parent = link;
            while (parent && !parent.matches('ytmusic-responsive-list-item-renderer,ytmusic-playlist-panel-video-renderer,ytmusic-two-row-item-renderer'))
                parent = parent.parentElement;
            const menu = parent && Array.from(parent.querySelectorAll('button,[role="button"]')).find(b => /action menu|more/i.test(`${b.getAttribute('aria-label') || ''} ${b.title}`));
            if (!menu)
                return false;
            menu.click();
            return true;
        }, videoId);
        if (!found)
            return { ok: false, error: 'queue_action_not_found' };
        for (let i = 0; i < 20; i++) {
            const clicked = await page.evaluate(() => {
                const deep = (selector) => { const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll(selector))); for (const el of Array.from(root.querySelectorAll('*')))
                    if (el.shadowRoot)
                        visit(el.shadowRoot); }; visit(document); return [...new Set(out)]; };
                const item = deep('[role="menuitem"],ytmusic-menu-service-item-renderer,tp-yt-paper-item').find(el => /add to queue/i.test(el.textContent || el.getAttribute('aria-label') || ''));
                item?.click();
                return !!item;
            });
            if (clicked) {
                await openQueuePanel();
                const queued = await collectQueue();
                if (queued.some(item => new URL(item.url).searchParams.get('v') === videoId))
                    return { ok: true };
                return { ok: false, error: 'queue_confirmation_missing' };
            }
            await new Promise(r => setTimeout(r, 150));
        }
        return { ok: false, error: 'queue_add_option_not_found' };
    }
    if (name === 'playlists') {
        const isLibrary = await page.evaluate(() => location.pathname.includes('/library'));
        if (!isLibrary) {
            const clicked = await page.evaluate(() => {
                const deep = (selector) => { const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll(selector))); for (const el of Array.from(root.querySelectorAll('*')))
                    if (el.shadowRoot)
                        visit(el.shadowRoot); }; visit(document); return [...new Set(out)]; };
                const link = deep('a[href*="/library"]').find(el => el.href.includes('/library'));
                link?.click();
                return !!link;
            });
            if (!clicked)
                await page.goto('https://music.youtube.com/library', { waitUntil: 'domcontentloaded' });
        }
        for (let i = 0; i < 30; i++) {
            const playlists = await collectPlaylists();
            if (playlists.length)
                return { ok: true, playlists };
            await new Promise(r => setTimeout(r, 350));
        }
        return { ok: false, playlists: [], error: 'playlists_unavailable' };
    }
    if (name === 'volume') {
        const target = Math.max(0, Math.min(100, Math.round(Number(value))));
        const actual = await page.evaluate((wanted) => {
            const found = [], visit = (root) => { found.push(...Array.from(root.querySelectorAll('#volume-slider'))); for (const el of Array.from(root.querySelectorAll('*')))
                if (el.shadowRoot)
                    visit(el.shadowRoot); };
            visit(document);
            const slider = found[0];
            if (!slider)
                return null;
            // YTM uses a Polymer tp-yt-paper-slider here, not a native range input.
            slider.value = wanted;
            slider.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
            slider.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
            return Number(slider.value);
        }, target);
        if (actual !== null)
            return Number.isFinite(actual) && Math.abs(actual - target) <= 1 ? { ok: true } : { ok: false, error: 'volume_control_not_found' };
        const changed = await page.evaluate(wanted => { const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll('video,audio'))); for (const el of Array.from(root.querySelectorAll('*')))
            if (el.shadowRoot)
                visit(el.shadowRoot); }; visit(document); const media = out[0]; if (!media)
            return false; media.volume = wanted / 100; return true; }, target);
        return { ok: changed, error: changed ? undefined : 'volume_control_not_found' };
    }
    if (name === 'playResult' || name === 'playPlaylist') {
        const url = new URL(String(value || ''));
        if (name === 'playPlaylist') {
            await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
            for (let i = 0; i < 24; i++) {
                const started = await page.evaluate(() => {
                    const deep = (root, selector) => { const out = [], visit = (node) => { out.push(...Array.from(node.querySelectorAll(selector))); for (const el of Array.from(node.querySelectorAll('*')))
                        if (el.shadowRoot)
                            visit(el.shadowRoot); }; visit(root); return [...new Set(out)]; };
                    const playlist = deep(document, 'ytmusic-playlist-page')[0] || deep(document, 'ytmusic-browse-response')[0];
                    if (!playlist)
                        return false;
                    const play = deep(playlist, 'button,[role="button"]').find(el => /^play(?:\b| playlist)/i.test(`${el.getAttribute('aria-label') || ''} ${el.title || ''}`));
                    if (play) {
                        play.click();
                        return true;
                    }
                    const firstTrack = deep(playlist, 'a[href*="watch?v="]')[0];
                    if (firstTrack) {
                        firstTrack.click();
                        return true;
                    }
                    return false;
                });
                if (started)
                    return { ok: true };
                await new Promise(r => setTimeout(r, 250));
            }
            return { ok: false, error: 'playlist_play_control_not_found' };
        }
        const linkClicked = await page.evaluate(({ kind, id }) => {
            const deep = (selector) => { const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll(selector))); for (const el of Array.from(root.querySelectorAll('*')))
                if (el.shadowRoot)
                    visit(el.shadowRoot); }; visit(document); return [...new Set(out)]; };
            const links = deep('a[href]').filter(el => {
                try {
                    const u = new URL(el.href, location.origin);
                    return kind === 'playlist' ? u.searchParams.get('list') === id : u.searchParams.get('v') === id;
                }
                catch {
                    return false;
                }
            });
            links[0]?.click();
            return !!links[0];
        }, { kind: 'track', id: url.searchParams.get('v') || '' });
        if (!linkClicked)
            await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
        await new Promise(r => setTimeout(r, 500));
        return { ok: true };
    }
    if (name === 'playQueueItem') {
        const id = new URL(String(value)).searchParams.get('v');
        const ok = await page.evaluate((videoId) => {
            const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll('a[href*="watch?v="]'))); for (const el of Array.from(root.querySelectorAll('*')))
                if (el.shadowRoot)
                    visit(el.shadowRoot); };
            visit(document);
            const link = out.find(a => new URL(a.href, location.origin).searchParams.get('v') === videoId);
            if (!link)
                return false;
            link.click();
            return true;
        }, id);
        return { ok, error: ok ? undefined : 'queue_item_not_found' };
    }
    const result = await page.evaluate((args) => {
        const deep = (root, selector) => { const out = [], visit = (node) => { out.push(...Array.from(node.querySelectorAll(selector))); for (const el of Array.from(node.querySelectorAll('*')))
            if (el.shadowRoot)
                visit(el.shadowRoot); }; visit(root); return [...new Set(out)]; };
        const media = deep(document, 'video,audio')[0];
        const bar = deep(document, 'ytmusic-player-bar')[0];
        const buttons = bar ? deep(bar, 'button,[role="button"]') : [];
        const click = (rx) => { const b = buttons.find(x => rx.test(`${x.getAttribute('aria-label') || ''} ${x.title || ''}`)); if (!b)
            return false; b.click(); return true; };
        switch (args.name) {
            case 'play':
                if (media)
                    void media.play();
                else
                    return { ok: click(/^play$/i) };
                return { ok: true };
            case 'pause':
                if (media)
                    media.pause();
                else
                    return { ok: click(/^pause$/i) };
                return { ok: true };
            case 'toggle':
                if (media)
                    media.paused ? void media.play() : media.pause();
                else
                    click(/^(play|pause)$/i);
                return { ok: true };
            case 'next': return { ok: click(/^next$/i) };
            case 'previous': return { ok: click(/^previous$/i) };
            case 'seek':
                if (!media)
                    return { ok: false, error: 'player_not_ready' };
                media.currentTime = Number(args.value);
                return { ok: true };
            case 'mute':
                if (!media)
                    return { ok: false, error: 'player_not_ready' };
                media.muted = !media.muted;
                return { ok: true };
            case 'shuffle': return { ok: click(/shuffle/i), error: 'shuffle_control_not_found' };
            case 'repeat': return { ok: click(/repeat/i), error: 'repeat_control_not_found' };
            case 'like': return { ok: click(/^(like|unlike|remove like)/i), error: 'like_control_not_found' };
            default: return { ok: false, error: 'unsupported_command' };
        }
    }, { name, value });
    return result;
}
async function collectResults() {
    if (!isOpen())
        return [];
    return page.evaluate(() => {
        const large = (url) => url.replace(/=w\d+-h\d+(?:-[a-z0-9-]+)?$/i, '=w1200-h1200-l90-rj').replace(/\/(?:default|mqdefault|hqdefault|sddefault)\.(?:jpg|webp)(?=\?|$)/i, '/maxresdefault.jpg');
        const deep = (selector) => { const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll(selector))); for (const el of Array.from(root.querySelectorAll('*')))
            if (el.shadowRoot)
                visit(el.shadowRoot); }; visit(document); return [...new Set(out)]; };
        const rows = deep('ytmusic-search-page ytmusic-responsive-list-item-renderer,ytmusic-responsive-list-item-renderer');
        const seen = new Set();
        return rows.flatMap(row => { const a = Array.from(row.querySelectorAll('a[href*="watch?v="]'))[0]; if (!a)
            return []; try {
            const u = new URL(a.href, location.origin), id = u.searchParams.get('v') || '';
            if (u.origin !== location.origin || !/^[\w-]{11}$/.test(id) || seen.has(id))
                return [];
            seen.add(id);
            const title = row.querySelector('.title')?.textContent?.trim() || a.textContent?.trim() || '';
            if (!title)
                return [];
            const secondary = (row.querySelector('.secondary-flex-columns')?.textContent || '').replace(/\s+/g, ' ').trim();
            const parts = secondary.split('•').map(x => x.trim()).filter(Boolean);
            if (/^(Song|Video|Single|Album|EP|Playlist|Artist|Profile|Podcast|Episode|Live)$/i.test(parts[0] || ''))
                parts.shift();
            const artist = parts.filter(x => !/\b(plays|views)\b/i.test(x)).join(' • ');
            const image = row.querySelector('img')?.src || '';
            return [{ title, artist, artwork: large(image), url: `https://music.youtube.com/watch?v=${id}` }];
        }
        catch {
            return [];
        } }).slice(0, 30);
    });
}
async function collectQueue() {
    if (!isOpen())
        return [];
    return page.evaluate(() => {
        const deep = (root, selector) => { const out = [], visit = (node) => { out.push(...Array.from(node.querySelectorAll(selector))); for (const el of Array.from(node.querySelectorAll('*')))
            if (el.shadowRoot)
                visit(el.shadowRoot); }; visit(root); return [...new Set(out)]; };
        const rows = deep(document, 'ytmusic-player-queue-item,ytmusic-playlist-panel-video-renderer'), seen = new Set();
        return rows.flatMap(row => { const a = deep(row, 'a[href*="watch?v="]')[0]; if (!a)
            return []; try {
            const u = new URL(a.href, location.origin), id = u.searchParams.get('v') || '';
            if (!/^[\w-]{11}$/.test(id) || seen.has(id))
                return [];
            seen.add(id);
            const title = (deep(row, '.song-title,.title')[0]?.textContent || a.textContent || '').trim();
            if (!title)
                return [];
            const image = deep(row, 'img')[0]?.src || '';
            const artist = (deep(row, '.byline')[0]?.textContent || '').trim();
            return [{ title, artist, artwork: image.replace(/=w\d+-h\d+(?:-[a-z0-9-]+)?$/i, '=w1200-h1200-l90-rj'), url: `https://music.youtube.com/watch?v=${id}` }];
        }
        catch {
            return [];
        } }).slice(0, 100);
    });
}
async function collectPlaylists() {
    if (!isOpen())
        return [];
    return page.evaluate(() => {
        const deep = (selector) => { const out = [], visit = (root) => { out.push(...Array.from(root.querySelectorAll(selector))); for (const el of Array.from(root.querySelectorAll('*')))
            if (el.shadowRoot)
                visit(el.shadowRoot); }; visit(document); return [...new Set(out)]; };
        const seen = new Set();
        return deep('a[href*="list="]').flatMap(el => { const a = el; try {
            const u = new URL(a.href, location.origin), id = u.searchParams.get('list') || '';
            if (!id || seen.has(id) || !/^(PL|OLAK5uy_|RD|VL)/.test(id))
                return [];
            const title = a.getAttribute('title') || a.querySelector('.title')?.textContent?.trim() || a.textContent?.trim() || '';
            if (!title)
                return [];
            seen.add(id);
            const image = a.querySelector('img')?.src || '';
            return [{ title, artwork: image.replace(/=w\d+-h\d+(?:-[a-z0-9-]+)?$/i, '=w1200-h1200-l90-rj'), url: `https://music.youtube.com/playlist?list=${encodeURIComponent(id)}` }];
        }
        catch {
            return [];
        } }).slice(0, 100);
    });
}
async function boot() {
    const executablePath = chromeCandidates.find(file => fs.existsSync(file));
    if (!executablePath)
        throw new Error('Google Chrome was not found. Install Chrome before starting MyHug.');
    fs.mkdirSync(profile, { recursive: true });
    browser = await puppeteer.launch({ executablePath, headless: false, userDataDir: profile, defaultViewport: null, ignoreDefaultArgs: ['--enable-automation'], args: ['--new-window', '--no-first-run', '--no-default-browser-check', '--disable-infobars'] });
    page = (await browser.pages())[0] || await browser.newPage();
    if (!page.url().startsWith('https://music.youtube.com/'))
        await page.goto('https://music.youtube.com', { waitUntil: 'domcontentloaded' });
    browser.on('disconnected', () => { browser = null; page = null; clearInterval(publishing); if (!stopping)
        retry = setTimeout(bootSafe, 4000); });
    await connectBridge();
}
async function connectBridge() {
    socket = new WebSocket(serverUrl);
    socket.on('open', () => {
        send({ type: 'desktop_hello' });
        clearInterval(publishing);
        publishing = setInterval(async () => {
            if (snapshotBusy)
                return;
            snapshotBusy = true;
            try {
                send({ type: 'state', state: await stateSnapshot() });
            }
            finally {
                snapshotBusy = false;
            }
        }, 500);
    });
    socket.on('message', async (data) => { let msg; try {
        msg = JSON.parse(data.toString());
    }
    catch {
        return;
    } if (msg.type !== 'command' || stopping)
        return; try {
        const result = await command(msg.command, msg.value);
        if (!stopping)
            send({ type: 'ack', requestId: msg.requestId, ...result });
    }
    catch (error) {
        if (!stopping) {
            send({ type: 'ack', requestId: msg.requestId, ok: false, error: 'command_failed' });
            console.error('[MyHug] YTM command failed', error);
        }
    } });
    socket.on('error', error => { if (!stopping)
        console.error('[MyHug] Desktop bridge disconnected', error.message); });
    socket.on('close', () => { clearInterval(publishing); if (!stopping)
        retry = setTimeout(connectBridge, 2000); });
}
async function bootSafe() { try {
    await boot();
}
catch (error) {
    console.error('[MyHug] Desktop YTM host failed', error);
    retry = setTimeout(bootSafe, 5000);
} }
export function startDesktopHost() { stopping = false; void bootSafe(); }
export async function stopDesktopHost() {
    stopping = true;
    clearInterval(publishing);
    if (retry)
        clearTimeout(retry);
    try {
        socket?.close();
    }
    catch { /* already closed */ }
    try {
        await browser?.close();
    }
    catch { /* Chrome already exited */ }
    socket = null;
    browser = null;
    page = null;
}
