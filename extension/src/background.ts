const SERVER = 'ws://127.0.0.1:47831/ws';
let sock: WebSocket | null = null;
let reconnect: any;

function send(m: any) { if (sock?.readyState === 1) sock.send(JSON.stringify(m)); }

function snapshot() {
  chrome.tabs.query({ url: 'https://music.youtube.com/*' }, tabs => {
    for (const t of tabs) if (t.id) chrome.tabs.sendMessage(t.id, { type: 'snapshot' }).catch(() => {});
  });
}

function forwardCommand(m: any) {
  chrome.tabs.query({ url: 'https://music.youtube.com/*' }, tabs => {
    const t = tabs.find(x => x.active && !x.discarded) || tabs.find(x => x.active) || tabs.find(x => !x.discarded) || tabs[0];
    if (!t?.id) { send({ type: 'ack', requestId: m.requestId, ok: false, error: 'youtube_music_tab_not_found' }); return; }
    chrome.tabs.sendMessage(t.id, m).then(resp => {
      if (resp) { send(resp); return; }
      // Search and playlist discovery reply after the YTM page has navigated.
      if (m.command !== 'search' && m.command !== 'playlists') send({ type: 'ack', requestId: m.requestId, ok: false, error: 'no_response_from_tab' });
    }).catch(() => {
      if (m.command !== 'search' && m.command !== 'playlists') send({ type: 'ack', requestId: m.requestId, ok: false, error: 'reload_youtube_music' });
    });
  });
}

function connect() {
  if (sock && sock.readyState < 2) return;
  clearTimeout(reconnect);
  sock = new WebSocket(SERVER);
  sock.onopen = () => { send({ type: 'extension_hello' }); snapshot(); };
  sock.onmessage = e => {
    let m: any;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === 'command') forwardCommand(m);
  };
  sock.onclose = () => { reconnect = setTimeout(connect, 2000); };
  sock.onerror = () => sock?.close();
}

chrome.runtime.onMessage.addListener((m, sender) => {
  if (sender.tab?.url?.startsWith('https://music.youtube.com/')) {
    connect();
    if (m.type === 'state' || m.type === 'ack') send(m);
  }
});

chrome.alarms.create('myhug-reconnect', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(() => { connect(); snapshot(); });
chrome.runtime.onStartup.addListener(connect);
chrome.runtime.onInstalled.addListener(connect);
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: 'http://127.0.0.1:47831/dashboard' }));
setInterval(() => { connect(); send({ type: 'heartbeat' }); snapshot(); }, 15000);
connect();
