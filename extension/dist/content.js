(() => {
  // extension/src/content.ts
  var playerBar = () => document.querySelector("ytmusic-player-bar");
  function media() {
    const all = Array.from(document.querySelectorAll("video,audio")).filter((x) => x instanceof HTMLMediaElement);
    return all.find((x) => !x.paused) || all[0] || null;
  }
  function visibleButtons(rx) {
    const root = playerBar() || document;
    return Array.from(root.querySelectorAll("button,[role=button]")).filter((el) => {
      const label = (el.getAttribute("aria-label") || el.getAttribute("title") || "").trim();
      return rx.test(label) && el.offsetParent !== null;
    });
  }
  function clickButton(rx) {
    const btn = visibleButtons(rx)[0];
    if (!btn) return false;
    btn.click();
    return true;
  }
  function hiResArtwork(src) {
    if (!src) return "";
    try {
      const url = new URL(src);
      if (/(^|\.)googleusercontent\.com$/.test(url.hostname)) {
        url.pathname = url.pathname.replace(/=w\d+-h\d+(-[a-z0-9-]+)?$/i, "=w544-h544-l90-rj");
        return url.href;
      }
      if (url.hostname === "i.ytimg.com") {
        url.pathname = url.pathname.replace(/\/(hq|mq|sd|maxres)?default\.(jpg|jpeg|webp)$/i, "/hqdefault.$2");
        return url.href;
      }
    } catch {
    }
    return src;
  }
  function splitByline(text) {
    const parts = text.split(/\s+•\s+/).map((s) => s.trim()).filter(Boolean);
    return { artist: parts[0] || "", album: parts[1] || "" };
  }
  function readTrack() {
    const bar = playerBar();
    if (!bar) return null;
    const titleEl = bar.querySelector(".title[title], .title");
    const title = (titleEl?.getAttribute("title") || titleEl?.textContent || "").trim();
    if (!title) return null;
    const byline = (bar.querySelector(".byline")?.textContent || "").trim();
    const { artist, album } = splitByline(byline);
    const img = bar.querySelector("img");
    return { title, artist, album, artwork: hiResArtwork(img?.src || "") };
  }
  function volumeSlider() {
    return document.querySelector("#volume-slider");
  }
  function sliderValue() {
    const s = volumeSlider();
    if (!s) return null;
    const v = Number(s.value);
    return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : null;
  }
  function readState() {
    const el = media();
    const slider = sliderValue();
    const track = readTrack();
    const volume = slider !== null ? slider / 100 : el ? el.volume : 1;
    return {
      playerConnected: !!el || !!track,
      track,
      playing: !!el && !el.paused && !el.ended,
      currentTime: el && Number.isFinite(el.currentTime) ? el.currentTime : 0,
      duration: el && Number.isFinite(el.duration) ? el.duration : 0,
      volume: Number.isFinite(volume) ? volume : 1,
      muted: el ? el.muted : false
    };
  }
  function setVolume(value) {
    const target = Math.max(0, Math.min(100, Math.round(value)));
    const slider = volumeSlider();
    if (slider) {
      slider.focus?.();
      const key = (key2, code, keyCode) => slider.dispatchEvent(new KeyboardEvent("keydown", { key: key2, code, keyCode, which: keyCode, bubbles: true, cancelable: true }));
      key("Home", "Home", 36);
      for (let i = 0; i < target; i++) key("ArrowRight", "ArrowRight", 39);
      const now = sliderValue();
      if (now !== null && Math.abs(now - target) <= 1) return true;
    }
    const el = media();
    if (el) {
      el.volume = target / 100;
      return true;
    }
    return false;
  }
  function collectQueue() {
    const rows = Array.from(document.querySelectorAll("ytmusic-player-queue-item"));
    const seen = /* @__PURE__ */ new Set();
    return rows.flatMap((row) => {
      const a = row.querySelector('a[href*="watch?v="]');
      if (!a) return [];
      try {
        const u = new URL(a.href, location.origin), id = u.searchParams.get("v") || "";
        if (u.origin !== location.origin || !/[\w-]{11}/.test(id) || seen.has(id)) return [];
        seen.add(id);
        const title = row.querySelector(".song-title,.title")?.textContent?.trim() || a.textContent?.trim() || "";
        const img = row.querySelector("img");
        return title ? [{ title, artist: cleanArtist(row.querySelector(".byline")?.textContent || ""), artwork: hiResArtwork(img?.src || ""), url: "https://music.youtube.com/watch?v=" + id }] : [];
      } catch {
        return [];
      }
    }).slice(0, 100);
  }
  function collectPlaylists() {
    const seen = /* @__PURE__ */ new Set();
    return Array.from(document.querySelectorAll('a[href*="list="]')).flatMap((a) => {
      try {
        const u = new URL(a.href, location.origin), id = u.searchParams.get("list") || "";
        if (u.origin !== location.origin || !id || seen.has(id) || !/(PL|OLAK5uy_|RD)/.test(id)) return [];
        const title = (a.getAttribute("title") || a.querySelector(".title")?.textContent || a.textContent || "").replace(/\s+/g, " ").trim();
        if (!title) return [];
        seen.add(id);
        const img = a.querySelector("img");
        return [{ title, artwork: hiResArtwork(img?.src || ""), url: "https://music.youtube.com/playlist?list=" + encodeURIComponent(id) }];
      } catch {
        return [];
      }
    }).slice(0, 100);
  }
  function runCommand(command, value) {
    const el = media();
    switch (command) {
      case "play":
        if (el) {
          el.play().catch(() => clickButton(/^Play$/i));
        } else if (!clickButton(/^Play$/i)) return { ok: false, error: "player_not_ready" };
        return { ok: true };
      case "pause":
        if (el) el.pause();
        else if (!clickButton(/^Pause$/i)) return { ok: false, error: "player_not_ready" };
        return { ok: true };
      case "toggle":
        if (el) {
          if (el.paused) el.play().catch(() => {
          });
          else el.pause();
        } else if (!clickButton(/^(Play|Pause)$/i)) return { ok: false, error: "player_not_ready" };
        return { ok: true };
      case "next":
        return clickButton(/^Next$/i) ? { ok: true } : { ok: false, error: "next_button_not_found" };
      case "previous":
        return clickButton(/^Previous$/i) ? { ok: true } : { ok: false, error: "previous_button_not_found" };
      case "seek": {
        if (!el || !Number.isFinite(Number(value))) return { ok: false, error: "player_not_ready" };
        const max = Number.isFinite(el.duration) ? el.duration : 0;
        el.currentTime = Math.max(0, Math.min(max, Number(value)));
        return { ok: true };
      }
      case "volume": {
        if (!Number.isFinite(Number(value))) return { ok: false, error: "invalid_value" };
        return setVolume(Number(value)) ? { ok: true } : { ok: false, error: "volume_control_not_found" };
      }
      case "mute": {
        if (!el) return { ok: false, error: "player_not_ready" };
        const label = el.muted ? /^(Unmute|Mute)$/i : /^(Mute|Unmute)$/i;
        const buttons = visibleButtons(label);
        const target = buttons.find((b) => /unmute/i.test(b.getAttribute("aria-label") || "") === el.muted) || buttons[0];
        if (target) target.click();
        else el.muted = !el.muted;
        return { ok: true };
      }
      default:
        return { ok: false, error: "unsupported_command" };
    }
  }
  var lastKey = "";
  var lastSent = 0;
  function publish(force = false) {
    const state = readState();
    const key = JSON.stringify({ ...state, currentTime: Math.floor(state.currentTime) });
    if (force || key !== lastKey || Date.now() - lastSent > 4e3) {
      lastKey = key;
      lastSent = Date.now();
      chrome.runtime.sendMessage({ type: "state", state }).catch(() => {
      });
    }
  }
  setInterval(() => publish(), 700);
  document.addEventListener("click", () => setTimeout(() => publish(true), 150));
  document.addEventListener("timeupdate", () => publish(), true);
  document.addEventListener("play", () => publish(true), true);
  document.addEventListener("pause", () => publish(true), true);
  document.addEventListener("loadedmetadata", () => publish(true), true);
  function startSearch(query, requestId) {
    sessionStorage.setItem("myhug-search", JSON.stringify({ requestId, query, at: Date.now() }));
    location.assign("/search?q=" + encodeURIComponent(query));
  }
  function cleanArtist(secondary) {
    let s = secondary.replace(/\s+/g, " ").trim();
    s = s.replace(/^(Song|Video|Single|Album|EP|Playlist|Artist|Profile|Podcast|Episode|Live)\s*•\s*/i, "");
    const parts = s.split(/\s+•\s+/);
    let first = parts[0] || "";
    first = first.replace(/\s*\d[\d.,]*\s*[KMB]?\s*(plays|views)$/i, "").trim();
    if (/^\d[\d.,]*\s*[KMB]?\s*(plays|views)$/i.test(first) && parts[1]) first = parts[1].replace(/\s*\d[\d.,]*\s*[KMB]?\s*(plays|views)$/i, "").trim();
    return first;
  }
  function collectResults() {
    const rows = Array.from(document.querySelectorAll("ytmusic-search-page ytmusic-responsive-list-item-renderer"));
    const seen = /* @__PURE__ */ new Set();
    const results = [];
    for (const row of rows) {
      const link = row.querySelector('a[href*="watch?v="]');
      if (!link) continue;
      let url;
      try {
        url = new URL(link.getAttribute("href") || link.href, location.origin);
      } catch {
        continue;
      }
      const id = url.searchParams.get("v") || "";
      if (url.origin !== "https://music.youtube.com" || url.pathname !== "/watch" || !/^[a-zA-Z0-9_-]{11}$/.test(id)) continue;
      const canonical = "https://music.youtube.com/watch?v=" + id;
      if (seen.has(canonical)) continue;
      const title = row.querySelector(".title")?.textContent?.trim() || link.textContent?.trim() || "";
      if (!title) continue;
      const secondary = row.querySelector(".secondary-flex-columns")?.textContent || "";
      const img = row.querySelector("img");
      const artwork = img && /^https?:/.test(img.src) && !img.src.startsWith("data:") ? hiResArtwork(img.src) : "";
      seen.add(canonical);
      results.push({ title, artist: cleanArtist(secondary), album: "", artwork, url: canonical });
    }
    return results.slice(0, 30);
  }
  var pendingLists = sessionStorage.getItem("myhug-playlists");
  if (pendingLists) {
    sessionStorage.removeItem("myhug-playlists");
    try {
      const task = JSON.parse(pendingLists);
      let n = 0;
      const timer = setInterval(() => {
        const playlists = collectPlaylists();
        if (playlists.length || ++n >= 30) {
          clearInterval(timer);
          chrome.runtime.sendMessage({ type: "ack", requestId: task.requestId, ok: playlists.length > 0, playlists, error: playlists.length ? void 0 : "playlists_unavailable" }).catch(() => {
          });
        }
      }, 400);
    } catch {
    }
  }
  var pendingSearch = sessionStorage.getItem("myhug-search");
  if (pendingSearch) {
    sessionStorage.removeItem("myhug-search");
    try {
      const task = JSON.parse(pendingSearch);
      if (Date.now() - task.at < 3e4) {
        let attempts = 0;
        const timer = setInterval(() => {
          const results = collectResults();
          if (results.length || ++attempts >= 40) {
            clearInterval(timer);
            chrome.runtime.sendMessage({
              type: "ack",
              requestId: task.requestId,
              ok: results.length > 0,
              results,
              error: results.length ? void 0 : "Kh\xF4ng t\xECm th\u1EA5y b\xE0i h\xE1t ho\u1EB7c giao di\u1EC7n YouTube Music ch\u01B0a t\u1EA3i xong"
            }).catch(() => {
            });
          }
        }, 500);
      }
    } catch {
    }
  }
  chrome.runtime.onMessage.addListener((m, _sender, reply) => {
    if (m?.type === "snapshot") {
      publish(true);
      reply({ ok: true });
      return true;
    }
    if (m?.type === "command" && m.command === "search") {
      const query = String(m.value || "").trim();
      if (!query || query.length > 200) {
        reply({ type: "ack", requestId: m.requestId, ok: false, error: "invalid_query" });
        return true;
      }
      startSearch(query, m.requestId);
      return false;
    }
    if (m?.type === "command" && m.command === "queue") {
      const b = playerBar()?.querySelector('#queue-button,button[aria-label*="queue" i]');
      if (b && !document.querySelector("ytmusic-player-queue-item")) b.click();
      let n = 0;
      const timer = setInterval(() => {
        const queue = collectQueue();
        if (queue.length || ++n >= 20) {
          clearInterval(timer);
          reply({ type: "ack", requestId: m.requestId, ok: queue.length > 0, queue, error: queue.length ? void 0 : "queue_empty_or_unavailable" });
        }
      }, 300);
      return true;
    }
    if (m?.type === "command" && m.command === "playQueueItem") {
      try {
        const u = new URL(m.value), id = u.searchParams.get("v");
        const row = Array.from(document.querySelectorAll('ytmusic-player-queue-item a[href*="watch?v="]')).find((a) => new URL(a.href, location.origin).searchParams.get("v") === id);
        if (!row) throw Error();
        row.click();
        reply({ type: "ack", requestId: m.requestId, ok: true });
      } catch {
        reply({ type: "ack", requestId: m.requestId, ok: false, error: "queue_item_not_found" });
      }
      return true;
    }
    if (m?.type === "command" && m.command === "playlists") {
      sessionStorage.setItem("myhug-playlists", JSON.stringify({ requestId: m.requestId, at: Date.now() }));
      if (!location.pathname.includes("/library")) location.assign("/library");
      return false;
    }
    if (m?.type === "command" && m.command === "playPlaylist") {
      try {
        const u = new URL(m.value);
        if (u.origin !== location.origin || !u.searchParams.get("list")) throw Error();
        location.assign(u.href);
        reply({ type: "ack", requestId: m.requestId, ok: true });
      } catch {
        reply({ type: "ack", requestId: m.requestId, ok: false, error: "invalid_playlist" });
      }
      return true;
    }
    if (m?.type === "command" && m.command === "playResult") {
      try {
        const url = new URL(m.value);
        if (url.origin !== location.origin || url.pathname !== "/watch" || !/^[a-zA-Z0-9_-]{11}$/.test(url.searchParams.get("v") || "")) throw new Error("invalid_track");
        reply({ type: "ack", requestId: m.requestId, ok: true });
        location.assign("https://music.youtube.com/watch?v=" + url.searchParams.get("v"));
      } catch {
        reply({ type: "ack", requestId: m.requestId, ok: false, error: "invalid_track" });
      }
      return true;
    }
    if (m?.type === "command") {
      let result;
      try {
        result = runCommand(m.command, m.value);
      } catch (e) {
        result = { ok: false, error: "command_failed" };
      }
      reply({ type: "ack", requestId: m.requestId, ...result });
      setTimeout(() => publish(true), 120);
      return true;
    }
  });
})();
