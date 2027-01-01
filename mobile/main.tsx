import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import logo from './myhug-logo.png';
import './style.css';

type Track = { title: string; artist: string; album: string; artwork: string };
type State = {
  extensionConnected: boolean; playerConnected: boolean; track?: Track | null;
  playing: boolean; currentTime: number; duration: number; volume: number; muted: boolean; computer?: string;
};
type SearchResult = { title: string; artist: string; artwork: string; url: string }; type RemoteItem={title:string;artist?:string;artwork:string;url:string};

const ERRORS: Record<string, string> = {
  extension_offline: 'Extension trên máy tính chưa kết nối.',
  command_timeout: 'Máy tính không phản hồi lệnh. Thử lại sau giây lát.',
  youtube_music_tab_not_found: 'Không tìm thấy tab YouTube Music đang mở trên máy tính.',
  reload_youtube_music: 'Hãy tải lại tab YouTube Music trên máy tính.',
  no_response_from_tab: 'Tab YouTube Music không phản hồi. Hãy tải lại tab.',
  invalid_track: 'Liên kết bài hát không hợp lệ.',
  invalid_query: 'Từ khóa tìm kiếm không hợp lệ.',
  player_not_ready: 'Trình phát YouTube Music chưa sẵn sàng.',
  volume_control_not_found: 'Không điều khiển được âm lượng YouTube Music.',
  unsupported_command: 'Lệnh này chưa được hỗ trợ.',
  invalid_command: 'Lệnh không hợp lệ.',
  invalid_value: 'Giá trị không hợp lệ.',
};
const errorText = (code?: string, fallback = 'Không thực hiện được lệnh.') => (code && ERRORS[code]) || fallback;

const fmt = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;

function Logo({ size = 44 }: { size?: number }) {
  return <img className="logo" src={logo} alt="MyHug" style={{ height: size, width: 'auto' }} />;
}

function Icon({ name }: { name: 'prev' | 'next' | 'play' | 'pause' | 'vol' | 'mute' }) {
  const paths: Record<string, string> = {
    prev: 'M6 5h2.4v14H6zm3.6 7 9-7v14z',
    next: 'M15.6 5H18v14h-2.4zM5.4 5l9 7-9 7z',
    play: 'M8 5.5v13l11-6.5z',
    pause: 'M7 5h3.6v14H7zm6.4 0H17v14h-3.6z',
    vol: 'M4 9.5h3.6L12 5.6v12.8L7.6 14.5H4zm10.6-.9a4.8 4.8 0 0 1 0 6.8l-1.2-1.2a3.1 3.1 0 0 0 0-4.4z',
    mute: 'M4 9.5h3.6L12 5.6v12.8L7.6 14.5H4zm10.2.9 1.3-1.3 1.6 1.6 1.6-1.6 1.3 1.3-1.6 1.6 1.6 1.6-1.3 1.3-1.6-1.6-1.6 1.6-1.3-1.3 1.6-1.6z',
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} fill="currentColor" /></svg>;
}

// Preload the next artwork before swapping so the image and ambient background never flash.
function useArtwork(url: string) {
  const [current, setCurrent] = useState('');
  const [previous, setPrevious] = useState('');
  useEffect(() => {
    if (!url) { setCurrent(''); setPrevious(''); return; }
    if (url === current) return;
    let alive = true;
    const img = new Image();
    img.onload = () => { if (!alive) return; setPrevious(current); setCurrent(url); };
    img.onerror = () => { if (!alive) return; setPrevious(''); setCurrent(''); };
    img.src = url;
    return () => { alive = false; };
  }, [url, current]);
  return { current, previous };
}

function App() {
  const [s, S] = useState<State | null>(null);
  const [ws, W] = useState(false);
  const [pin, P] = useState('');
  const [token, T] = useState(localStorage.getItem('myhug-token') || '');
  const [err, E] = useState('');
  const [seekVal, setSeekVal] = useState<number | null>(null);
  const [volVal, setVolVal] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchNote, setSearchNote] = useState('');const [queue,setQueue]=useState<RemoteItem[]>([]),[playlists,setPlaylists]=useState<RemoteItem[]>([]),[remoteBusy,setRemoteBusy]=useState('');const remoteRequest=useRef('');
  const [natural, setNatural] = useState(0);
  const searchRequest = useRef('');
  const volumeTimer = useRef<any>(null);
  const seekTimer = useRef<any>(null);
  const errorTimer = useRef<any>(null);
  const sock = useRef<WebSocket | null>(null);

  const showError = (msg: string) => {
    E(msg);
    clearTimeout(errorTimer.current);
    errorTimer.current = setTimeout(() => E(''), 5000);
  };

  useEffect(() => {
    if (!token) return;
    let timer: any;
    let closed = false;
    function join() {
      const x = new WebSocket(`ws://${location.host}/ws`);
      sock.current = x;
      x.onopen = () => { x.send(JSON.stringify({ type: 'auth', token })); W(true); };
      x.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.type === 'state') S(m.state);
        if (m.type === 'ack') {
          if (m.requestId === searchRequest.current) {
            setSearching(false);
            if (m.ok) { setResults(m.results || []); setSearchNote((m.results || []).length ? '' : 'Không tìm thấy bài hát phù hợp.'); }
            else setSearchNote(errorText(m.error, 'Không đọc được kết quả tìm kiếm.'));
          } else if(m.requestId===remoteRequest.current){setRemoteBusy('');if(m.ok){if(Array.isArray(m.queue))setQueue(m.queue);if(Array.isArray(m.playlists))setPlaylists(m.playlists)}else showError(errorText(m.error,'Không đọc được danh sách từ YouTube Music.'));} else if (m.ok === false) showError(errorText(m.error));
        }
        if (m.type === 'error') {
          if (m.requestId === searchRequest.current) { setSearching(false); setSearchNote(errorText(m.error, 'Tìm kiếm thất bại.')); }
          else showError(errorText(m.error));
        }
      };
      x.onclose = e => {
        W(false);
        if (e.code === 4401 || e.code === 4403) { localStorage.removeItem('myhug-token'); T(''); return; }
        if (!closed) timer = setTimeout(join, 1800);
      };
    }
    join();
    return () => { closed = true; clearTimeout(timer); sock.current?.close(); };
  }, [token]);

  const sendRaw = (payload: Record<string, unknown>) => {
    if (sock.current?.readyState !== 1) { showError('Mất kết nối máy tính. Đang thử kết nối lại…'); return; }
    sock.current.send(JSON.stringify(payload));
  };
  const command = (command: string, value?: number | string) =>
    sendRaw({ type: 'command', command, value, requestId: Date.now().toString(36) + Math.random().toString(36).slice(2) });

  useEffect(() => {
    const code = new URLSearchParams(location.hash.slice(1)).get('pair');
    if (code) { history.replaceState(null, '', location.pathname); pair(code); }
  }, []);

  async function pair(code?: string) {
    E('');
    try {
      const r = await fetch('/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin, code, device: navigator.userAgent.includes('iPhone') ? 'iPhone' : 'Phone' }) });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      localStorage.setItem('myhug-token', j.token);
      T(j.token);
    } catch {
      showError('PIN không hợp lệ hoặc đã hết hạn. Mở dashboard trên máy tính để lấy mã mới.');
    }
  }

  function requestRemote(kind:'queue'|'playlists'){const requestId=kind+'-'+Date.now();remoteRequest.current=requestId;setRemoteBusy(kind);sendRaw({type:'command',command:kind,requestId});}function search() {
    if (!query.trim()) return;
    setSearchNote('');
    setResults([]);
    setSearching(true);
    const requestId = 'search-' + Date.now();
    searchRequest.current = requestId;
    sendRaw({ type: 'command', command: 'search', value: query.trim(), requestId });
  }

  const artUrl = s?.track?.artwork || '';
  const art = useArtwork(artUrl);
  useEffect(() => setNatural(0), [art.current]);

  if (!token) return (
    <main className="pair">
      <div className="brand"><Logo size={56} /><div><b>MyHug</b><span>Music Connect</span></div></div>
      <h1>Kết nối thiết bị</h1>
      <p>Quét mã QR trên dashboard máy tính, hoặc nhập PIN dự phòng.</p>
      <input value={pin} onChange={e => P(e.target.value.toUpperCase())} maxLength={6} placeholder="Mã PIN" autoCapitalize="characters" />
      <button className="primary" onClick={() => pair()}>Ghép nối</button>
      {err && <p className="error">{err}</p>}
      <small>Điện thoại và máy tính cần cùng mạng Wi-Fi. Kết nối LAN chưa mã hóa.</small>
    </main>
  );

  const ext = ws && !!s?.extensionConnected;
  const player = ext && !!s?.playerConnected;
  const live = player && !!s?.track;
  const status = !ws ? { tone: 'off', text: 'Mất kết nối máy tính' }
    : !ext ? { tone: 'wait', text: 'Chưa thấy extension' }
    : !player ? { tone: 'wait', text: 'Chưa mở YouTube Music' }
    : !live ? { tone: 'on', text: 'Trình phát sẵn sàng' }
    : { tone: 'on', text: s?.playing ? 'Đang phát' : 'Đã kết nối' };

  const dur = live ? s?.duration || 0 : 0;
  const pos = Math.min(seekVal ?? s?.currentTime ?? 0, dur || 1);
  const volume = volVal ?? (s?.volume ?? 0) * 100;
  const artwork = live ? art : { current: '', previous: '' };
  const showPrev = !!artwork.previous;

  const commitSeek = () => {
    clearTimeout(seekTimer.current);
    if (seekVal !== null) command('seek', seekVal);
  };
  const commitVolume = (value: number) => {
    clearTimeout(volumeTimer.current);
    command('volume', value);
  };

  return (
    <main>
      {artwork.current && <div className="ambient" key={'prev-' + artwork.previous} style={{ backgroundImage: `url("${artwork.previous.replaceAll('"', '%22')}")` }} />}
      {artwork.current && <div className="ambient in" key={'cur-' + artwork.current} style={{ backgroundImage: `url("${artwork.current.replaceAll('"', '%22')}")` }} />}
      {!artwork.current && <div className="ambient fallback" />}

      <header className="top">
        <div className="brand"><Logo size={46} /><div><b>MyHug</b><span>Music Connect</span></div></div>
        <div className={`status ${status.tone}`}><i />{status.text}</div>
      </header>

      <article className="player">
        <div className="art-wrap">
          {artwork.current
            ? <img key={artwork.current} className={`art ${natural > 0 && natural < 180 ? 'small' : ''}`} src={artwork.current} alt={live ? s?.track?.title || '' : ''} onLoad={e => setNatural((e.target as HTMLImageElement).naturalWidth)} />
            : <div className="art empty"><span>♪</span></div>}
        </div>
        <div className="meta">
          <h1>{live ? s?.track?.title : player ? 'Chưa phát nhạc' : 'Chưa kết nối trình phát'}</h1>
          <p>{live ? (s?.track?.album ? `${s.track.artist} • ${s.track.album}` : s?.track?.artist) : player ? 'Phát một bài trên YouTube Music ở máy tính để bắt đầu.' : 'Mở music.youtube.com trong Chrome hoặc Edge trên máy tính.'}</p>
        </div>

        <div className={`timeline ${live ? '' : 'disabled'}`}>
          <input aria-label="Vị trí phát" type="range" min="0" max={dur || 1} step="1" value={pos} disabled={!live}
            onPointerDown={() => { clearTimeout(seekTimer.current); }}
            onChange={e => {
              const v = Number(e.target.value);
              setSeekVal(v);
              if (e.nativeEvent instanceof PointerEvent) { clearTimeout(seekTimer.current); seekTimer.current = setTimeout(() => command('seek', v), 150); }
            }}
            onPointerUp={() => { commitSeek(); setTimeout(() => setSeekVal(null), 500); }}
            onKeyUp={e => { if (/^Arrow|^Page|^Home|^End/.test((e as any).key)) { setTimeout(() => { commitSeek(); setSeekVal(null); }, 50); } }} />
          <div><span>{fmt(live ? pos : 0)}</span><span>{dur ? fmt(dur) : '--:--'}</span></div>
        </div>

        <div className="controls">
          <button onClick={() => command('previous')} disabled={!live} aria-label="Bài trước"><Icon name="prev" /></button>
          <button className="play" onClick={() => command(s?.playing ? 'pause' : 'play')} disabled={!player} aria-label={s?.playing ? 'Tạm dừng' : 'Phát'}><Icon name={s?.playing ? 'pause' : 'play'} /></button>
          <button onClick={() => command('next')} disabled={!live} aria-label="Bài tiếp"><Icon name="next" /></button>
        </div>

        <div className="volume-label"><span>Âm lượng</span><span>{Math.round(volume)}%</span></div>
        <div className="volume">
          <button onClick={() => command('mute')} disabled={!player} aria-label={s?.muted ? 'Bật tiếng' : 'Tắt tiếng'}><Icon name={s?.muted ? 'mute' : 'vol'} /></button>
          <input aria-label="Âm lượng" type="range" min="0" max="100" value={Math.round(volume)} disabled={!player}
            onChange={e => {
              const value = Number(e.target.value);
              setVolVal(value);
              clearTimeout(volumeTimer.current);
              volumeTimer.current = setTimeout(() => commitVolume(value), 160);
            }}
            onPointerUp={e => { commitVolume(Number((e.target as HTMLInputElement).value)); setTimeout(() => setVolVal(null), 350); }}
            onKeyUp={e => { if (/^Arrow|^Page|^Home|^End/.test((e as any).key)) { commitVolume(Number((e.target as HTMLInputElement).value)); setTimeout(() => setVolVal(null), 350); } }} />
        </div>
      </article>

      <section className="search-section"><div className="remote-actions"><button onClick={()=>requestRemote('queue')} disabled={!ext||remoteBusy==='queue'}>{remoteBusy==='queue'?'Đang đọc…':'Hàng đợi YTM'}</button><button onClick={()=>requestRemote('playlists')} disabled={!ext||remoteBusy==='playlists'}>{remoteBusy==='playlists'?'Đang đọc…':'Playlist của tôi'}</button></div>{queue.length>0&&<><h2>Hàng đợi hiện tại</h2><div className="results">{queue.map((r,i)=><button className="search-result" style={{animationDelay:`${Math.min(i,10)*25}ms`}} key={r.url} onClick={()=>command('playQueueItem',r.url)}>{r.artwork&&<img src={r.artwork} alt=""/>}<span><b>{r.title}</b><small>{r.artist}</small></span><span className="go"><Icon name="play"/></span></button>)}</div></>}{playlists.length>0&&<><h2>Playlist YouTube Music</h2><div className="results">{playlists.map((r,i)=><button className="search-result" style={{animationDelay:`${Math.min(i,10)*25}ms`}} key={r.url} onClick={()=>command('playPlaylist',r.url)}>{r.artwork&&<img src={r.artwork} alt=""/>}<span><b>{r.title}</b><small>Phát trên YouTube Music</small></span><span className="go"><Icon name="play"/></span></button>)}</div></>}
        <h2>Tìm bài hát</h2>
        <form onSubmit={e => { e.preventDefault(); search(); }}>
          <input aria-label="Tìm bài hát hoặc nghệ sĩ" placeholder="Tên bài hát, nghệ sĩ…" value={query} maxLength={200} onChange={e => setQuery(e.target.value)} />
          <button disabled={searching || !ext || !query.trim()}>{searching ? 'Đang tìm…' : 'Tìm'}</button>
        </form>
        <p className="search-note">Tìm trực tiếp trên trang YouTube Music đang mở ở máy tính.</p>
        {searchNote && <p className="search-note warn">{searchNote}</p>}
        <div className="results">
          {results.map((r, i) => (
            <button className="search-result" style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }} key={r.url} onClick={() => command('playResult', r.url)} disabled={!ext}>
              {r.artwork && <img src={r.artwork} alt="" loading="lazy" />}
              <span><b>{r.title}</b><small>{r.artist}</small></span>
              <span className="go" aria-hidden="true"><Icon name="play" /></span>
            </button>
          ))}
        </div>
      </section>
      {err && <p className="error">{err}</p>}
    </main>
  );
}

function Dashboard() {
  const [info, I] = useState<any>(null);
  const [devices, D] = useState<any[]>([]);
  const [ext, X] = useState(false);
  async function refresh() {
    try {
      const [a, b, c] = await Promise.all([fetch('/api/pair-info').then(r => r.json()), fetch('/api/devices').then(r => r.json()), fetch('/api/extension-status').then(r => r.json())]);
      I(a); D(b); X(c.connected);
    } catch { /* keep last known status */ }
  }
  useEffect(() => { refresh(); const id = setInterval(refresh, 5000); return () => clearInterval(id); }, []);
  return (
    <main className="dashboard">
      <header className="top">
        <div className="brand"><Logo size={46} /><div><b>MyHug</b><span>Music Connect</span></div></div>
        <div className={`status ${ext ? 'on' : 'wait'}`}><i />{ext ? 'Extension trực tuyến' : 'Chưa thấy extension'}</div>
      </header>
      <h1 className="dash-title">Ghép nối điện thoại</h1>
      <p className="dash-copy">Quét mã QR bằng camera điện thoại để kết nối trực tiếp. Mã dùng một lần, hết hạn sau 5 phút.</p>
      <div className="pairbox">
        <img key={info?.qrExpires} src={'/api/pair-qr?t=' + (info?.qrExpires || 0)} alt="Mã QR ghép nối" />
        <div><small>Địa chỉ trên mạng nội bộ</small><span>{info?.url}</span></div>
      </div>
      <h2>Thiết bị đã ghép nối</h2>
      {devices.length ? devices.map(d => (
        <div className="devrow" key={d.tail}>
          <span>{d.device}</span>
          <button onClick={async () => { await fetch('/api/devices/' + d.tail, { method: 'DELETE' }); refresh(); }}>Thu hồi</button>
        </div>
      )) : <p className="dash-copy">Chưa có thiết bị.</p>}
      <h2>Trạng thái</h2>
      <p className="dash-copy">Server đang chạy · LAN HTTP/WS không mã hóa. Chỉ dùng trên mạng riêng đáng tin cậy.</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(location.pathname === '/dashboard' ? <Dashboard /> : <App />);
