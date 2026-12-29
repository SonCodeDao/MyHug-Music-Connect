(() => {
  // extension/src/content.ts
  function adapter() {
    const media = Array.from(document.querySelectorAll("video,audio")).find((x) => x instanceof HTMLMediaElement && !x.paused) || document.querySelector("video,audio");
    const el = media instanceof HTMLMediaElement ? media : null;
    const text = (selectors) => {
      for (const s of selectors) {
        const x = document.querySelector(s);
        const v = x?.getAttribute("title") || x?.textContent?.trim();
        if (v) return v;
      }
      return "";
    };
    const button = (re) => Array.from(document.querySelectorAll("button,[role=button]")).find((x) => re.test((x.getAttribute("aria-label") || "") + " " + (x.getAttribute("title") || "")));
    return { el, read() {
      const title = text(["ytmusic-player-bar .title[title]", "ytmusic-player-bar .content-info-wrapper .title", "ytmusic-player-bar .title", "ytmusic-player-bar [title]", "[slot=player-bar] .title"]);
      const artist = text(["ytmusic-player-bar .byline", "ytmusic-player-bar .subtitle", "[slot=player-bar] .byline"]);
      const img = document.querySelector("ytmusic-player-bar img");
      const slider = document.querySelector("#volume-slider");
      const volume = el?.volume ?? Number(slider?.value) / 100;
      return { playerConnected: !!el, track: title ? { title, artist, album: "", artwork: img?.src || "" } : null, playing: !!el && !el.paused, currentTime: el?.currentTime || 0, duration: el?.duration || 0, volume: Number.isFinite(volume) ? volume : 1, muted: !!el?.muted };
    }, cmd(c, v) {
      const b = (r) => button(r);
      switch (c) {
        case "play":
        case "toggle":
          if (el?.paused) el.play().catch(() => {
          });
          else if (c === "toggle") el?.pause();
          break;
        case "pause":
          el?.pause();
          break;
        case "next":
          b(/next/i)?.click();
          break;
        case "previous":
          b(/previous|prev/i)?.click();
          break;
        case "seek":
          if (el && Number.isFinite(v)) el.currentTime = Math.max(0, Math.min(el.duration || 0, Number(v)));
          break;
        case "volume": {
          if (el && Number.isFinite(v)) el.volume = Math.max(0, Math.min(100, Number(v))) / 100;
          const x = document.querySelector("#volume-slider");
          if (x) {
            x.value = String(Math.max(0, Math.min(100, Number(v))));
            x.dispatchEvent(new Event("input", { bubbles: true }));
            x.dispatchEvent(new Event("change", { bubbles: true }));
          }
          break;
        }
        case "mute":
          if (el) el.muted = !el.muted;
          else b(/mute|unmute/i)?.click();
          break;
        default:
          return false;
      }
      return true;
    } };
  }
  var last = "";
  var lastSent = 0;
  function publish(force = false) {
    const a = adapter();
    const state = a.read();
    const key = JSON.stringify(state);
    if (force || key !== last || Date.now() - lastSent > 4e3) {
      last = key;
      lastSent = Date.now();
      chrome.runtime.sendMessage({ type: "state", state }).catch(() => {
      });
    }
  }
  setInterval(() => publish(), 700);
  document.addEventListener("click", () => setTimeout(publish, 150));
  document.addEventListener("timeupdate", () => publish(), true);
  chrome.runtime.onMessage.addListener((m, _s, reply) => {
    if (m?.type === "snapshot") {
      publish(true);
      reply({ ok: true });
      return true;
    }
    if (m?.type === "command" && m.command === "search") {
      const query = String(m.value || "").trim();
      if (!query || query.length > 200) {
        reply({ type: "ack", requestId: m.requestId, ok: false, error: "invalid_query" });
        return;
      }
      sessionStorage.setItem("myhug-search", JSON.stringify({ requestId: m.requestId, query, at: Date.now() }));
      location.assign("/search?q=" + encodeURIComponent(query));
      return true;
    }
    if (m?.type === "command" && m.command === "playResult") {
      try {
        const url = new URL(m.value);
        if (url.origin !== location.origin || url.pathname !== "/watch" || !url.searchParams.get("v")) throw Error("invalid_track");
        reply({ type: "ack", requestId: m.requestId, ok: true });
        location.assign(url.href);
      } catch {
        reply({ type: "ack", requestId: m.requestId, ok: false, error: "invalid_track" });
      }
      return true;
    }
    if (m?.type === "command") {
      let ok = false, error;
      try {
        ok = adapter().cmd(m.command, m.value);
      } catch (e) {
        error = String(e);
      }
      reply({ type: "ack", requestId: m.requestId, ok, error });
      publish();
      return true;
    }
  });
  var pendingSearch = sessionStorage.getItem("myhug-search");
  if (pendingSearch) {
    sessionStorage.removeItem("myhug-search");
    try {
      const task = JSON.parse(pendingSearch);
      if (Date.now() - task.at < 2e4) {
        let attempts = 0;
        const timer = setInterval(() => {
          const rows = Array.from(document.querySelectorAll("ytmusic-search-page ytmusic-responsive-list-item-renderer"));
          const results = rows.map((row) => {
            const link = row.querySelector('a[href*="watch?v="]');
            const title = row.querySelector(".title")?.textContent?.trim() || link?.textContent?.trim();
            return link && title ? { title, artist: row.querySelector(".secondary-flex-columns")?.textContent?.trim() || "", url: link.href, artwork: row.querySelector("img")?.src || "" } : null;
          }).filter(Boolean);
          if (results.length || ++attempts >= 20) {
            clearInterval(timer);
            chrome.runtime.sendMessage({ type: "ack", requestId: task.requestId, ok: results.length > 0, results: results.slice(0, 30), error: results.length ? void 0 : "Kh\xF4ng t\xECm th\u1EA5y b\xE0i h\xE1t ho\u1EB7c giao di\u1EC7n YouTube Music ch\u01B0a t\u1EA3i xong" }).catch(() => {
            });
          }
        }, 500);
      }
    } catch {
    }
  }
})();
