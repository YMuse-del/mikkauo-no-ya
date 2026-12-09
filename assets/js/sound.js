/* Web Audio synthesis; no audio connection is created until a visitor acts. */
(() => {
  const key = "mikkauo.sound.v1";
  const defaults = { effects: true, ambience: false, volume: 0.42 };
  let settings = savedSettings() ?? { ...defaults };
  function savedSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return {
        effects: typeof saved?.effects === "boolean" ? saved.effects : defaults.effects,
        ambience: typeof saved?.ambience === "boolean" ? saved.ambience : defaults.ambience,
        volume:
          typeof saved?.volume === "number" && Number.isFinite(saved.volume)
            ? Math.min(1, Math.max(0, saved.volume))
            : defaults.volume,
      };
    } catch {
      return null;
    }
  }
  let audio, master, roomNoise, closeNoise, ambienceTimer;
  let insideShop = false;
  const bar = [1.74, 1.17, 0.02],
    clock = [1.09, 2.28, -7.92];
  function setup() {
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      const filter = audio.createBiquadFilter(),
        compressor = audio.createDynamicsCompressor();
      filter.type = "lowpass";
      filter.frequency.value = 3800;
      compressor.threshold.value = -18;
      master.connect(filter).connect(compressor).connect(audio.destination);
    }
    master.gain.setTargetAtTime(document.hidden ? 0 : settings.volume, audio.currentTime, 0.08);
    if (audio.state === "suspended") audio.resume().catch(() => {});
  }
  function hiss(time, frequency, duration, volume, loop = false, position) {
    const clip = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
    const samples = clip.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++)
      samples[i] = last = 0.77 * last + 0.23 * (Math.random() * 2 - 1);
    const source = audio.createBufferSource(),
      filter = audio.createBiquadFilter(),
      gain = audio.createGain();
    source.buffer = clip;
    source.loop = loop;
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    gain.gain.value = volume;
    source.connect(filter).connect(gain);
    if (position) {
      const panner = audio.createPanner();
      panner.distanceModel = "inverse";
      panner.refDistance = 0.85;
      panner.rolloffFactor = 1.3;
      [panner.positionX.value, panner.positionY.value, panner.positionZ.value] = position;
      gain.connect(panner).connect(master);
    } else gain.connect(master);
    if (!loop) gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.start(time);
    return { source, filter, gain };
  }
  function ring(hz, time, duration, volume) {
    const source = audio.createOscillator(),
      gain = audio.createGain();
    source.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(gain).connect(master);
    source.start(time);
    source.stop(time + duration + 0.01);
  }
  function play(action) {
    if (!settings.effects || document.hidden || navigator.userActivation?.hasBeenActive === false)
      return;
    try {
      setup();
      const t = audio.currentTime;
      if (action === "bell" || action === "flip") {
        [
          [1318, 0, 1.45, 0.08],
          [1977, 0.04, 0.99, 0.022],
          [1753, 0.16, 1.63, 0.047],
          [2420, 0.32, 0.98, 0.016],
        ].forEach(([hz, delay, duration, vol]) => ring(hz, t + delay, duration, vol));
        if (action === "flip") hiss(t + 0.19, 360, 0.29, 0.1);
      } else if (action === "seal") {
        ring(80, t, 0.24, 0.2);
        hiss(t, 440, 0.13, 0.13);
      } else {
        hiss(
          t,
          { clock: 980, page: 2580, drawer: 720 }[action] || 870,
          action === "clock" ? 0.072 : 0.25,
          0.14,
        );
      }
    } catch {}
  }
  function ambience() {
    if (!audio) return;
    const night = document.documentElement.dataset.world === "night";
    if (settings.ambience && !roomNoise) {
      roomNoise = hiss(audio.currentTime, 710, 9, 0.001, true);
    }
    if (roomNoise) {
      const roomGain = settings.ambience ? (night ? 0.14 : 0.065) : 0.0001;
      roomNoise.filter.frequency.setTargetAtTime(night ? 2700 : 530, audio.currentTime, 0.35);
      roomNoise.gain.gain.setTargetAtTime(roomGain, audio.currentTime, 0.14);
    }
    if (!settings.ambience) {
      clearTimeout(ambienceTimer);
      ambienceTimer = undefined;
    } else if (!ambienceTimer) ambienceTimer = setTimeout(roomDetail, 1100);
    if (settings.ambience && insideShop && !closeNoise) {
      closeNoise = hiss(audio.currentTime, 1750, 4, 0.001, true, bar);
    }
    if (closeNoise)
      closeNoise.gain.gain.setTargetAtTime(
        settings.ambience && insideShop && !night ? 0.052 : 0.0001,
        audio.currentTime,
        0.2,
      );
  }
  function activateAmbience(event) {
    if (!event.isTrusted || !settings.ambience || (roomNoise && audio.state === "running")) return;
    try {
      setup();
      ambience();
    } catch {}
  }
  function roomDetail() {
    ambienceTimer = undefined;
    if (!settings.ambience || !audio || !roomNoise) return;
    const night = document.documentElement.dataset.world === "night";
    const t = audio.currentTime;
    if (!document.hidden) {
      roomNoise.source.playbackRate.setTargetAtTime(0.94 + Math.random() * 0.14, t, 0.8);
      if (night && insideShop) hiss(t, 1450, 0.054, 0.09, false, clock);
      else if (night) hiss(t, 2600, 0.11, 0.055);
      else if (Math.random() > 0.48) ring(1300 + Math.random() * 280, t, 0.22, 0.023);
    }
    ambienceTimer = setTimeout(roomDetail, night && insideShop ? 980 : 1700 + Math.random() * 3100);
  }
  document.addEventListener("change", (event) => {
    const field = event.target.closest("[data-sound-option]");
    if (!field) return;
    const name = field.dataset.soundOption;
    settings[name] = name === "volume" ? Number(field.value) : field.checked;
    try {
      localStorage.setItem(key, JSON.stringify(settings));
    } catch {}
    try {
      setup();
      ambience();
    } catch {}
  });
  document.addEventListener("click", activateAmbience, { capture: true });
  document.addEventListener("keydown", activateAmbience, { capture: true });
  document.addEventListener("pointerdown", (event) => {
    const panel = document.querySelector(".sound-panel[open]");
    if (panel && !panel.contains(event.target)) panel.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const panel = document.querySelector(".sound-panel[open]");
    if (!panel) return;
    event.preventDefault();
    panel.open = false;
    panel.querySelector("summary")?.focus({ preventScroll: true });
  });
  function showSettings() {
    for (const el of document.querySelectorAll("[data-sound-option]")) {
      const name = el.dataset.soundOption;
      if (name === "volume") el.value = settings.volume;
      else el.checked = settings[name];
    }
  }
  function syncSettings() {
    settings = savedSettings() ?? settings;
    showSettings();
    if (audio) {
      master.gain.setTargetAtTime(document.hidden ? 0 : settings.volume, audio.currentTime, 0.08);
      ambience();
    }
  }
  document.addEventListener("DOMContentLoaded", showSettings);
  addEventListener("pageshow", syncSettings);
  addEventListener("storage", (event) => {
    if (!event.key || event.key === key) syncSettings();
  });
  document.addEventListener("visibilitychange", () => {
    if (audio)
      master.gain.setTargetAtTime(document.hidden ? 0 : settings.volume, audio.currentTime, 0.1);
  });
  addEventListener("mikkauo:world", ambience);
  window.MikkauoSound = {
    play,
    listen(inside, position, heading) {
      if (!settings.ambience || !audio) return;
      const changed = insideShop !== inside;
      insideShop = inside;
      const { listener, currentTime } = audio;
      if (listener.positionX) {
        [listener.positionX, listener.positionY, listener.positionZ].forEach((param, i) =>
          param.setTargetAtTime(position[i], currentTime, 0.09),
        );
        [listener.forwardX, listener.forwardY, listener.forwardZ].forEach((param, i) =>
          param.setTargetAtTime(heading[i], currentTime, 0.09),
        );
      }
      if (changed) ambience();
    },
    get spatial() {
      return settings.ambience && Boolean(audio);
    },
  };
})();
