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
})();
