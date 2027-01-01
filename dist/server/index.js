import express from 'express';
import { createServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { validCommand } from './protocol.js';
import { startDesktopHost, stopDesktopHost } from './browserHost.js';
const PORT = Number(process.env.MYHUG_PORT || 47831);
const PIN_TTL = 5 * 60_000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
const server = createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
const sockets = new Set();
const wsTokens = new Map();
const pending = new Map();
let desktopPeer = null;
let qrCode = crypto.randomBytes(32).toString('hex');
let qrExpires = Date.now() + 300000;
let pin = '';
let pinExpires = 0;
let tries = new Map();
let state = { desktopConnected: false, playerConnected: false, track: null, playing: false, currentTime: 0, duration: 0, volume: 1, muted: false, updatedAt: Date.now() };
const paired = new Map(); // token -> device label
const id = (n = 32) => crypto.randomBytes(n).toString('hex');
const staleState = () => { if (!desktopPeer || desktopPeer.readyState !== WebSocket.OPEN || Date.now() - state.updatedAt < 15000)
    return false; if (!state.playerConnected && !state.track && !state.playing)
    return false; state = { ...state, playerConnected: false, track: null, playing: false, currentTime: 0, duration: 0, updatedAt: Date.now() }; for (const c of sockets)
    if (c !== desktopPeer && c.readyState === WebSocket.OPEN)
        c.send(JSON.stringify({ type: 'state', state, computer: os.hostname() })); return true; };
setInterval(staleState, 5000).unref();
const COMMAND_TIMEOUT = (command) => command === 'search' ? 30000 : 15000;
const isLoopback = (ip = '') => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip);
const ips = () => Object.values(os.networkInterfaces()).flat().filter(x => x && x.family === 'IPv4' && !x.internal).map(x => x.address);
const hostOk = (req) => { const host = String(req.headers.host || '').split(':')[0].replace(/^\[|\]$/g, ''); return ['localhost', '127.0.0.1', ...ips()].includes(host); };
app.use((req, res, next) => { if (!hostOk(req))
    return res.status(421).json({ error: 'host_not_allowed' }); const origin = req.headers.origin; if (origin) {
    try {
        const h = new URL(origin).hostname;
        if (!['localhost', '127.0.0.1', ...ips()].includes(h))
            return res.status(403).json({ error: 'origin_not_allowed' });
    }
    catch {
        return res.status(403).end();
    }
} next(); });
const auth = (req, res, next) => { const token = String(req.headers.authorization || '').replace(/^Bearer /, ''); if (!paired.has(token))
    return res.status(401).json({ error: 'pairing_required' }); req.device = paired.get(token); next(); };
app.get('/api/status', (_req, res) => { staleState(); res.json({ ...state, desktopConnected: !!desktopPeer && desktopPeer.readyState === WebSocket.OPEN, connectedDevices: paired.size, computer: os.hostname() }); });
app.get('/api/pair-info', (req, res) => { if (!isLoopback(req.socket.remoteAddress))
    return res.status(403).end(); if (!pin || Date.now() > pinExpires) {
    pin = id(3).slice(0, 6).toUpperCase();
    pinExpires = Date.now() + PIN_TTL;
    tries.clear();
} const url = `http://${ips()[0] || '127.0.0.1'}:${PORT}/`; if (Date.now() > qrExpires) {
    qrCode = id();
    qrExpires = Date.now() + 300000;
} res.setHeader('Cache-Control', 'no-store'); res.json({ pin, expiresAt: pinExpires, url, qrExpires, ips: ips() }); });
app.get('/api/pair-qr', async (req, res) => { if (!isLoopback(req.socket.remoteAddress))
    return res.status(403).end(); if (Date.now() > qrExpires) {
    qrCode = id();
    qrExpires = Date.now() + 300000;
} res.setHeader('Cache-Control', 'no-store'); const url = `http://${ips()[0] || '127.0.0.1'}:${PORT}/`; res.type('png').send(await QRCode.toBuffer(url + '#pair=' + qrCode, { width: 240, margin: 1, color: { dark: '#eeeaff', light: '#111116' } })); });
app.post('/api/pair', (req, res) => { const ip = req.socket.remoteAddress || 'unknown'; const old = tries.get(ip); if (old && Date.now() < old.until && old.count >= 8)
    return res.status(429).json({ error: 'too_many_attempts' }); if (!(typeof req.body?.code === 'string' && req.body.code === qrCode && Date.now() < qrExpires) && (!pin || Date.now() > pinExpires || typeof req.body?.pin !== 'string' || req.body.pin.toUpperCase() !== pin)) {
    tries.set(ip, { count: (old?.count || 0) + 1, until: Date.now() + 10 * 60_000 });
    return res.status(401).json({ error: 'invalid_or_expired_pin' });
} pin = ''; qrCode = id(); qrExpires = Date.now() + 300000; const token = id(); paired.set(token, typeof req.body.device === 'string' ? req.body.device.slice(0, 60) : 'Phone'); res.json({ token, device: paired.get(token) }); });
app.get('/api/devices', (req, res) => { if (!isLoopback(req.socket.remoteAddress))
    return res.status(403).end(); res.json([...paired.entries()].map(([token, device]) => ({ device, tail: token.slice(-6) }))); });
app.delete('/api/devices/:tail', (req, res) => { if (!isLoopback(req.socket.remoteAddress))
    return res.status(403).end(); for (const [t] of paired)
    if (t.endsWith(req.params.tail)) {
        paired.delete(t);
        for (const [client, token] of wsTokens)
            if (token === t)
                client.close(4403, 'revoked');
    } res.json({ ok: true }); });
app.get('/api/desktop-status', (req, res) => { if (!isLoopback(req.socket.remoteAddress))
    return res.status(403).end(); res.json({ connected: !!desktopPeer && desktopPeer.readyState === WebSocket.OPEN }); });
app.post('/api/shutdown', (req, res) => { if (!isLoopback(req.socket.remoteAddress))
    return res.status(403).end(); res.json({ ok: true }); setTimeout(() => { void stopDesktopHost().finally(() => { for (const ws of sockets)
    ws.close(1001, 'server_shutdown'); server.close(); setTimeout(() => { for (const ws of sockets)
    ws.terminate(); }, 400).unref(); }); }, 100); });
app.use(express.static(path.join(root, 'mobile', 'dist')));
app.get('*path', (_req, res) => res.sendFile(path.join(root, 'mobile', 'dist', 'index.html')));
server.on('upgrade', (req, socket, head) => { try {
    const u = new URL(req.url || '/', `http://${req.headers.host}`);
    if (!hostOk(req) || u.pathname !== '/ws') {
        socket.destroy();
        return;
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
}
catch {
    socket.destroy();
} });
wss.on('connection', (ws, req) => { const loop = isLoopback(req.socket.remoteAddress || ''); let role = 'pending'; let last = Date.now(); sockets.add(ws); ws.on('message', raw => { last = Date.now(); try {
    const m = JSON.parse(raw.toString());
    if (role === 'pending') {
        if (loop && m.type === 'desktop_hello') {
            role = 'desktop';
            if (desktopPeer && desktopPeer !== ws)
                desktopPeer.close();
            desktopPeer = ws;
            state.desktopConnected = true;
            for (const client of sockets)
                if (client !== ws && client.readyState === WebSocket.OPEN)
                    client.send(JSON.stringify({ type: 'state', state, computer: os.hostname() }));
            ws.send(JSON.stringify({ type: 'state', state, computer: os.hostname() }));
            return;
        }
        if (m.type === 'auth' && typeof m.token === 'string' && paired.has(m.token)) {
            role = 'phone';
            wsTokens.set(ws, m.token);
            ws.send(JSON.stringify({ type: 'state', state, computer: os.hostname() }));
            return;
        }
        ws.close(4401, 'unauthorized');
        return;
    }
    if (role === 'desktop' && loop) {
        if (m.type === 'state' && m.state && typeof m.state === 'object') {
            state = { ...state, ...m.state, updatedAt: Date.now() };
            for (const c of sockets)
                if (c !== ws && c.readyState === WebSocket.OPEN)
                    c.send(JSON.stringify({ type: 'state', state, computer: os.hostname() }));
        }
        if (m.type === 'ack' && typeof m.requestId === 'string') {
            const p = pending.get(m.requestId);
            if (p) {
                clearTimeout(p.timer);
                pending.delete(m.requestId);
                if (p.phone.readyState === WebSocket.OPEN)
                    p.phone.send(JSON.stringify(m));
            }
        }
        return;
    }
    if (role === 'phone' && m.type === 'command') {
        if (!validCommand(m)) {
            ws.send(JSON.stringify({ type: 'error', error: 'invalid_command', requestId: m.requestId }));
            return;
        }
        if (!desktopPeer || desktopPeer.readyState !== WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'error', error: 'desktop_offline', requestId: m.requestId }));
            return;
        }
        if (['seek', 'volume'].includes(m.command) && (!Number.isFinite(Number(m.value)) || Number(m.value) < 0 || Number(m.value) > (m.command === 'volume' ? 100 : 86400))) {
            ws.send(JSON.stringify({ type: 'error', error: 'invalid_value', requestId: m.requestId }));
            return;
        }
        const requestId = String(m.requestId || id(8)).slice(0, 80);
        const old = pending.get(requestId);
        if (old)
            clearTimeout(old.timer);
        const timer = setTimeout(() => { pending.delete(requestId); if (ws.readyState === WebSocket.OPEN)
            ws.send(JSON.stringify({ type: 'error', error: 'command_timeout', requestId })); }, COMMAND_TIMEOUT(m.command));
        pending.set(requestId, { phone: ws, timer });
        desktopPeer.send(JSON.stringify({ type: 'command', command: m.command, value: m.value, requestId }));
    }
}
catch {
    ws.send(JSON.stringify({ type: 'error', error: 'invalid_message' }));
} }); ws.on('close', () => { sockets.delete(ws); wsTokens.delete(ws); for (const [rid, p] of pending)
    if (p.phone === ws) {
        clearTimeout(p.timer);
        pending.delete(rid);
    } if (desktopPeer === ws) {
    for (const [rid, p] of pending) {
        clearTimeout(p.timer);
        if (p.phone.readyState === WebSocket.OPEN)
            p.phone.send(JSON.stringify({ type: 'error', error: 'desktop_offline', requestId: rid }));
        pending.delete(rid);
    }
    desktopPeer = null;
    state = { ...state, desktopConnected: false, playerConnected: false, track: null, playing: false, currentTime: 0, duration: 0, updatedAt: Date.now() };
    for (const client of sockets)
        if (client !== ws && client.readyState === WebSocket.OPEN)
            client.send(JSON.stringify({ type: 'state', state, computer: os.hostname() }));
} }); ws.on('pong', () => last = Date.now()); });
setInterval(() => { for (const ws of sockets) {
    if (ws._lastPing && Date.now() - ws._lastPing > 30_000) {
        ws.terminate();
        continue;
    }
    ws._lastPing = Date.now();
    if (ws.readyState === WebSocket.OPEN)
        ws.ping();
} }, 10_000).unref();
server.listen(PORT, '0.0.0.0', () => { console.log(`MyHug Music Connect on http://127.0.0.1:${PORT}`); console.log(`LAN: ${(ips().map(x => `http://${x}:${PORT}`).join(', ') || 'no IPv4 LAN address detected')}`); console.log('LAN HTTP/WS traffic is unencrypted. Use only on a trusted private network.'); startDesktopHost(); });
