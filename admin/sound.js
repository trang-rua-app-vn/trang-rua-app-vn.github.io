// Âm thanh của Trạng Rùa (B-061): bộ Gỗ ấm (marimba, kalimba, mõ gỗ), người sáng lập chọn cho cả 34 lúc ngày
// 24/11/2026 trên trang duyệt `docs/team/viec/B-061/am_thanh/`. Trình duyệt tự tạo mọi tiếng bằng Web Audio, nên app
// không có file âm thanh nào và không có giấy phép nào phải giữ. Giai điệu và nhạc cụ chép từ trang duyệt, nên tiếng
// trong app giống tiếng người sáng lập đã nghe. App gọi window.TR_SOUND (lib/core/sound/sfx_web.dart).
'use strict';
(function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  let ctx = null;
  let master = null;
  let verbIn = null;
  let musicBus = null;
  let sfxOn = true;
  let musicOn = true;
  let scene = null;

  // Trình duyệt chỉ cho phát tiếng sau một lần chạm; Safari đòi tạo hay mở lại context ngay trong lúc chạm. Mọi lần
  // chạm, gõ phím đều gọi audio() đồng bộ, trước khi Flutter xử lý cú chạm.
  function audio() {
    if (!ctx) {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 3;
      comp.attack.value = 0.004;
      comp.release.value = 0.25;
      master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(comp);
      comp.connect(ctx.destination);
      const verb = ctx.createConvolver();
      verb.buffer = impulse(2.4, 3);
      verbIn = ctx.createGain();
      verbIn.gain.value = 0.22;
      verbIn.connect(verb);
      verb.connect(master);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.32;
      musicBus.connect(master);
      const send = ctx.createGain();
      send.gain.value = 0.5;
      musicBus.connect(send);
      send.connect(verbIn);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function unlock() {
    audio();
    if (scene && musicOn && !musicTimer && !document.hidden) startMusic(scene);
  }
  for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });

  /** A room: stereo noise fading out over [seconds]. */
  function impulse(seconds, decay) {
    const sr = ctx.sampleRate;
    const n = Math.floor(sr * seconds);
    const buf = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return buf;
  }

  let noiseBuf = null;
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    return s;
  }

  /** A voice's output: a gain into [bus], with [wet] of it sent to the room. */
  function voice(bus, wet) {
    const g = ctx.createGain();
    g.connect(bus || master);
    if (wet > 0) {
      const w = ctx.createGain();
      w.gain.value = wet;
      g.connect(w);
      w.connect(verbIn);
    }
    return g;
  }

  function env(param, t, attack, peak, decay) {
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function tone(type, f, t, stop, dest) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(dest);
    o.start(t);
    o.stop(stop);
    return o;
  }

  /** A sine partial at [f], struck at [t] and gone after [decay] s. */
  function partial(f, t, level, decay, dest, type = 'sine') {
    const g = ctx.createGain();
    g.connect(dest);
    env(g.gain, t, 0.003, level, decay);
    return tone(type, f, t, t + decay + 0.05, g);
  }

  const INSTRUMENTS = {
    marimba(t, f, v, o = {}, bus) {
      const g = voice(bus, 0.22);
      partial(f, t, 0.55 * v, o.len || 0.6, g);
      partial(f * 3.93, t, 0.12 * v, 0.07, g);
      partial(f * 9.2, t, 0.03 * v, 0.015, g);
    },
    kalimba(t, f, v, o = {}, bus) {
      const g = voice(bus, 0.3);
      partial(f, t, 0.45 * v, o.len || 1.1, g);
      partial(f * 5.95, t, 0.09 * v, 0.12, g);
      partial(f * 2, t, 0.06 * v, 0.3, g);
    },
    go(t, f, v, o = {}, bus) {
      // Mõ gỗ cho bộ Gỗ ấm: khô hơn mõ chùa.
      const g = voice(bus, 0.08);
      const n = noise();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * 2;
      bp.Q.value = 12;
      const ng = ctx.createGain();
      env(ng.gain, t, 0.001, 1.6 * v, 0.05);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(g);
      n.start(t);
      n.stop(t + 0.08);
      partial(f, t, 0.25 * v, 0.05, g);
    },
    em(t, f, v, o = {}, bus) {
      // Nền êm: ba sóng lệch nhau một chút qua bộ lọc, lên chậm.
      const g = voice(bus, 0.5);
      const len = o.len || 1.6;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = o.cut || 1400;
      lp.connect(g);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09 * v, t + (o.attack || 0.25));
      g.gain.setValueAtTime(0.09 * v, t + len * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      for (const d of [-7, 0, 7]) {
        const os = tone('triangle', f, t, t + len + 0.05, lp);
        os.detune.value = d;
      }
    },
    gio(t, f, v, o = {}, bus) {
      // Gió vút: nhiễu qua bộ lọc quét lên (hoặc xuống khi o.down).
      const len = o.len || 0.4;
      const g = voice(bus, 0.25);
      const n = noise();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.4;
      const lo = o.down ? 3200 : 380;
      const hi = o.down ? 380 : 3200;
      bp.frequency.setValueAtTime(lo, t);
      bp.frequency.exponentialRampToValueAtTime(hi, t + len);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.5 * v, t + len * 0.55);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + len);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(g);
      n.start(t);
      n.stop(t + len + 0.05);
    },
    bong(t, f, v, o = {}, bus) {
      // Tiếng "bộp" mềm, trầm: cho câu sai, không làm học sinh giật mình.
      const g = voice(bus, 0.1);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 700;
      lp.connect(g);
      const a = ctx.createGain();
      a.connect(lp);
      env(a.gain, t, 0.004, 0.55 * v, o.len || 0.22);
      const s = tone('sine', f * 1.5, t, t + (o.len || 0.22) + 0.05, a);
      s.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    },
  };

  const FAM = {
    root: 523.25,
    scale: [0, 2, 4, 7, 9],
    lead: 'marimba',
    accent: 'kalimba',
    low: 'marimba',
    lowHz: 130.81,
    tick: 'go',
    tickHz: 1100,
    hold: 'em',
    holdHz: 261.63,
    wind: 'gio',
    chord: 'marimba',
    sad: 'bong',
  };

  /** The frequency of scale degree [d] (0 = the root; 5 = an octave up in a five-note scale). */
  function deg(fam, d) {
    const n = fam.scale.length;
    const oct = Math.floor(d / n);
    const st = fam.scale[((d % n) + n) % n] + 12 * oct;
    return fam.root * Math.pow(2, st / 12);
  }

  /**
   * Plays one event of a motif in [fam]. Roles: lead, accent (a higher, lighter voice), low, tick, hold (a long
   * sound under the end), wind, chord (degrees played together), sparkle (a quick shower of high notes), sad, pop.
   */
  function play(fam, e, t0, bus, shift = 0) {
    const [at, role, d = 0, v = 1, o = {}] = e;
    const t = t0 + at;
    const I = INSTRUMENTS;
    switch (role) {
      case 'lead':
        return I[fam.lead](t, deg(fam, d + shift), v, o, bus);
      case 'accent':
        return I[fam.accent](t, deg(fam, d + shift) * Math.pow(2, (fam.accentUp || 0) / 12), v * 0.7, o, bus);
      case 'low':
        return I[fam.low](t, fam.lowHz * Math.pow(2, (fam.scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5)) / 12), v, o, bus);
      case 'tick':
        return I[fam.tick](t, fam.tickHz * (o.up ? 1.25 : o.down ? 0.8 : 1), v * (fam.tickV || 1), o, bus);
      case 'hold':
        return I[fam.hold](t, fam.holdHz * Math.pow(2, (fam.scale[((d % 5) + 5) % 5]) / 12), v, { len: 2.4, ...o }, bus);
      case 'wind':
        return I[fam.wind](t, 0, v, o, bus);
      case 'chord':
        for (const x of d) I[fam.chord](t, deg(fam, x + shift), v * 0.6, { len: 1.6, ...o }, bus);
        return;
      case 'sparkle': {
        const n = o.n || 6;
        for (let i = 0; i < n; i++) {
          const dd = (o.from || 10) + Math.floor(Math.random() * 6);
          I[fam.accent](t + i * (o.gap || 0.045), deg(fam, dd) * Math.pow(2, (fam.accentUp || 0) / 12), v * 0.35, { len: 0.5 }, bus);
        }
        return;
      }
      case 'sad':
        return I[fam.sad](t, deg(fam, d - 5), v, { len: 0.35, ...o }, bus);
      case 'pop':
        return I[fam.tick](t, fam.tickHz * 1.6, v * 0.8, o, bus);
    }
  }

  const MOTIFS = {
    dung: [
      [0, 'lead', 2, 0.8],
      [0.085, 'lead', 4, 0.9],
      [0.085, 'accent', 9, 0.3],
    ],
    sai: [
      [0, 'sad', 4, 0.7],
      [0.13, 'sad', 2, 0.6, { bend: -1 }],
    ],
    // B-178: một câu từng sai nay đúng. Ấm và dài hơn câu đúng thường, vui nhất trong một bài.
    suasai: [
      [0, 'low', 0, 0.6],
      [0.08, 'lead', 2, 0.75],
      [0.18, 'lead', 4, 0.85],
      [0.3, 'chord', [4, 7, 9], 0.9],
      [0.3, 'hold', 0, 0.5],
      [0.3, 'sparkle', 0, 0.6, { n: 4 }],
    ],
    combo: [
      [0, 'lead', 0, 0.6],
      [0.06, 'lead', 1, 0.65],
      [0.12, 'lead', 2, 0.7],
      [0.18, 'lead', 3, 0.75],
      [0.24, 'lead', 4, 0.8],
      [0.3, 'lead', 5, 0.9],
      [0.3, 'sparkle', 0, 0.8, { n: 5 }],
    ],
    goiy: [
      [0, 'accent', 7, 0.45],
      [0.12, 'accent', 9, 0.4],
      [0.24, 'accent', 11, 0.3],
    ],
    xongbai: [
      [0, 'lead', 0, 0.7],
      [0.11, 'lead', 2, 0.75],
      [0.22, 'lead', 4, 0.8],
      [0.36, 'chord', [5, 7, 9], 0.9],
      [0.36, 'low', 0, 0.6],
      [0.36, 'sparkle', 0, 0.6],
    ],
    xuatsac: [
      [0, 'lead', 0, 0.7],
      [0.09, 'lead', 2, 0.75],
      [0.18, 'lead', 4, 0.8],
      [0.27, 'lead', 5, 0.85],
      [0.36, 'lead', 7, 0.9],
      [0.5, 'chord', [7, 9, 10, 12], 1],
      [0.5, 'low', 0, 0.8],
      [0.5, 'hold', 0, 0.6],
      [0.5, 'sparkle', 0, 0.7, { n: 8 }],
      [0.85, 'sparkle', 0, 0.5, { n: 6, from: 12 }],
    ],
    vuot: [
      [0, 'tick', 0, 0.8],
      [0.05, 'wind', 0, 0.6, { len: 0.45 }],
      [0.4, 'lead', 4, 0.8],
      [0.5, 'lead', 7, 0.85],
      [0.6, 'chord', [5, 7, 10], 0.9],
      [0.6, 'low', 0, 0.7],
    ],
    chuyende: [
      [0, 'low', 0, 0.8],
      [0.2, 'low', 0, 0.8],
      [0.4, 'low', 2, 0.9],
      [0.4, 'lead', 2, 0.7],
      [0.55, 'lead', 3, 0.75],
      [0.7, 'lead', 4, 0.8],
      [0.85, 'chord', [5, 7, 9], 0.9],
      [0.85, 'hold', 0, 0.8],
    ],
    mocchuyende: [
      [0, 'low', 0, 0.9],
      [0.16, 'low', 0, 0.8],
      [0.32, 'low', 0, 0.9],
      [0.32, 'lead', 0, 0.7],
      [0.42, 'lead', 2, 0.75],
      [0.52, 'lead', 4, 0.8],
      [0.62, 'lead', 5, 0.85],
      [0.72, 'lead', 7, 0.9],
      [0.86, 'chord', [5, 7, 9, 10], 1],
      [0.86, 'hold', 0, 1],
      [0.86, 'low', 0, 1],
      [0.9, 'sparkle', 0, 0.8, { n: 10 }],
    ],
    muctieu: [
      [0, 'lead', 4, 0.7],
      [0.1, 'lead', 2, 0.65],
      [0.2, 'lead', 4, 0.75],
      [0.32, 'lead', 7, 0.85],
      [0.32, 'chord', [2, 4, 7], 0.7],
    ],
    chuoi: [
      [0, 'wind', 0, 0.55, { len: 0.32 }],
      [0.26, 'lead', 4, 0.8],
      [0.34, 'accent', 9, 0.6],
      [0.34, 'sparkle', 0, 0.5, { n: 4 }],
    ],
    mocchuoi: [
      [0, 'wind', 0, 0.6, { len: 0.4 }],
      [0.3, 'low', 0, 0.9],
      [0.3, 'lead', 0, 0.8],
      [0.42, 'lead', 2, 0.8],
      [0.54, 'lead', 4, 0.85],
      [0.66, 'chord', [5, 7, 9, 12], 1],
      [0.66, 'hold', 0, 0.8],
      [0.7, 'sparkle', 0, 0.8, { n: 9 }],
    ],
    tienhoa: [
      [0, 'hold', 0, 0.7, { len: 1.8, attack: 0.9 }],
      ...Array.from({ length: 12 }, (_, i) => [0.1 + i * 0.075, 'accent', i, 0.25 + i * 0.03]),
      [1.05, 'chord', [5, 7, 9, 12], 1],
      [1.05, 'low', 0, 1],
      [1.1, 'sparkle', 0, 0.9, { n: 10, from: 11 }],
    ],
    chammuctieu: [
      [0, 'accent', 7, 0.5],
      [0.14, 'accent', 11, 0.5],
      [0.28, 'chord', [2, 4, 7], 0.55],
    ],
    ruong: [
      [0, 'tick', 0, 0.9, { down: true }],
      [0.06, 'wind', 0, 0.45, { len: 0.3 }],
      [0.2, 'sparkle', 0, 0.8, { n: 8, gap: 0.04 }],
      [0.24, 'lead', 4, 0.75],
      [0.34, 'lead', 7, 0.8],
    ],
    xu: [
      [0, 'accent', 7, 0.7],
      [0.055, 'accent', 9, 0.75],
      [0.11, 'accent', 12, 0.6],
    ],
    muado: [
      [0, 'tick', 0, 0.8],
      [0.07, 'accent', 7, 0.6],
      [0.12, 'accent', 9, 0.6],
      [0.17, 'accent', 11, 0.6],
      [0.17, 'low', 2, 0.5],
    ],
    thegiu: [
      [0, 'accent', 12, 0.5],
      [0.07, 'accent', 11, 0.5],
      [0.14, 'accent', 9, 0.5],
      [0.21, 'chord', [4, 7, 9], 0.6],
      [0.21, 'wind', 0, 0.35, { len: 0.4, down: true }],
    ],
    guicovu: [
      [0, 'wind', 0, 0.6, { len: 0.35 }],
      [0.3, 'lead', 4, 0.8],
      [0.38, 'lead', 7, 0.85],
    ],
    nhancovu: [
      [0, 'lead', 7, 0.75],
      [0.16, 'lead', 4, 0.7],
      [0.16, 'sparkle', 0, 0.5, { n: 4, from: 9 }],
    ],
    lenhang: [
      [0, 'low', 0, 0.8],
      [0, 'lead', 0, 0.7],
      [0.14, 'lead', 2, 0.75],
      [0.28, 'low', 0, 0.8],
      [0.28, 'lead', 4, 0.8],
      [0.46, 'chord', [5, 7, 9], 1],
      [0.46, 'low', 2, 0.9],
      [0.5, 'sparkle', 0, 0.6],
    ],
    xuonghang: [
      [0, 'lead', 4, 0.55],
      [0.16, 'lead', 2, 0.5],
      [0.36, 'lead', 4, 0.6],
      [0.36, 'chord', [0, 2, 4], 0.45],
    ],
    vaothi: [
      [0, 'low', 0, 1],
      [0.45, 'low', 0, 1],
      [0.9, 'low', 0, 1],
      [0.9, 'hold', 0, 0.6],
    ],
    con5phut: [
      [0, 'accent', 7, 0.55],
      [0.22, 'accent', 7, 0.55],
    ],
    hetgio: [
      [0, 'lead', 7, 0.7],
      [0.2, 'lead', 4, 0.7],
      [0.4, 'lead', 0, 0.75],
      [0.4, 'low', 0, 0.7],
    ],
    thixong: [
      [0, 'low', 0, 0.9],
      [0.12, 'low', 0, 0.7],
      [0.24, 'low', 0, 0.8],
      [0.36, 'low', 0, 1],
      [0.36, 'lead', 0, 0.8],
      [0.48, 'lead', 2, 0.8],
      [0.6, 'lead', 4, 0.85],
      [0.72, 'lead', 7, 0.9],
      [0.9, 'chord', [5, 7, 9, 12], 1],
      [0.9, 'hold', 0, 1],
      [0.95, 'sparkle', 0, 0.9, { n: 12 }],
    ],
    nhachoc: [
      [0, 'accent', 4, 0.6],
      [0.16, 'accent', 7, 0.6],
      [0.32, 'accent', 9, 0.65],
    ],
    cham: [[0, 'tick', 0, 0.45]],
    chon: [
      [0, 'tick', 0, 0.4],
      [0.06, 'tick', 0, 0.35, { up: true }],
    ],
    // founder 2/12/2026: "Tiếng vút vút lúc chuyển trang/tab thôi thấy không hay lắm": the wood tick alone, no wind
    chuyentab: [[0, 'tick', 0, 0.3, { up: true }]],
    tet: [
      [0, 'pop', 0, 0.8],
      [0.45, 'lead', 0, 0.75],
      [0.57, 'lead', 2, 0.8],
      [0.69, 'lead', 4, 0.85],
      [0.81, 'chord', [5, 7, 9], 1],
      [0.81, 'low', 0, 0.8],
      [0.9, 'pop', 0, 0.6],
    ],
  };

  function hz(root, st) {
    return root * Math.pow(2, st / 12);
  }
  const C4 = 261.63;

  function bandoB(i, t, b) {
    // Phiêu lưu nhẹ: marimba rải hợp âm, bass gỗ, mõ gỗ.
    const bar = Math.floor(i / 16) % 4;
    const s = i % 16;
    const chords = [
      [0, 4, 7],
      [7, 11, 14],
      [9, 12, 16],
      [5, 9, 12],
    ][bar];
    const pat = [0, 1, 2, 1, 0, 2, 1, 2];
    if (s % 2 === 0) INSTRUMENTS.marimba(t, hz(C4 * 2, chords[pat[s / 2]] + (s >= 8 ? 12 : 0)), 0.45, { len: 0.45 }, b);
    if (s === 0 || s === 10) INSTRUMENTS.marimba(t, hz(C4 / 2, chords[0]), 0.8, { len: 0.7 }, b);
    if (s % 4 === 2) INSTRUMENTS.go(t, 1200, 0.18, {}, b);
  }
  function hocB(i, t, b) {
    const s = i % 32;
    const seq = { 0: 0, 6: 7, 12: 4, 18: 9, 24: 7 };
    if (seq[s] !== undefined) INSTRUMENTS.kalimba(t, hz(C4 * 2, seq[s] + (Math.floor(i / 32) % 2 ? 2 : 0)), 0.35, { len: 1.6 }, b);
    if (s === 0) INSTRUMENTS.em(t, hz(C4 / 2, 0), 0.4, { len: 8.5, attack: 2, cut: 600 }, b);
  }
  function phongB(i, t, b) {
    const bar = Math.floor(i / 16) % 2;
    const s = i % 16;
    const mel = bar ? [7, 9, 12, 9, 7, 4, 2, 4] : [0, 4, 7, 9, 7, 4, 2, 0];
    if (s % 2 === 0) INSTRUMENTS.marimba(t, hz(C4 * 2, mel[s / 2]), 0.5, { len: 0.4 }, b);
    if (s % 4 === 0) INSTRUMENTS.marimba(t, hz(C4 / 2, bar ? 7 : 0), 0.7, { len: 0.5 }, b);
    if (s % 2 === 1) INSTRUMENTS.go(t, 1500, 0.1, {}, b);
  }

  const TRACKS = {
    bando: { bpm: 100, step: bandoB },
    baihoc: { bpm: 64, step: hocB },
    phong: { bpm: 108, step: phongB },
  };

  let musicTimer = null;
  let musicBusNow = null;
  function startMusic(where) {
    stopMusic();
    const track = TRACKS[where];
    if (!track || !ctx) return;
    const bus = ctx.createGain();
    bus.connect(musicBus);
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2);
    const stepDur = 60 / track.bpm / 4;
    let i = 0;
    let next = ctx.currentTime + 0.08;
    musicBusNow = bus;
    musicTimer = setInterval(() => {
      while (next < ctx.currentTime + 0.25) {
        track.step(i, next, bus);
        i++;
        next += stepDur;
      }
    }, 40);
  }
  function stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
    if (musicBusNow && ctx) {
      const bus = musicBusNow;
      bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
      setTimeout(() => bus.disconnect(), 1500);
    }
    musicBusNow = null;
  }
  // Một tab bị ẩn thì im, mở lại thì nhạc chơi tiếp.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopMusic();
    else if (scene && musicOn && ctx && ctx.state !== 'closed') startMusic(scene);
  });

  window.TR_SOUND = {
    /** Lúc [id] (một khóa của MOTIFS); [shift] nâng cả giai điệu lên chừng ấy bậc (câu đúng liên tiếp); [delay] giây sau mới bắt đầu. */
    play(id, shift, delay) {
      if (!sfxOn || !MOTIFS[id]) return;
      audio();
      const t0 = ctx.currentTime + 0.02 + (delay || 0);
      for (const e of MOTIFS[id]) play(FAM, e, t0, master, shift || 0);
    },
    /** Nhạc nền của cảnh [where] ('bando', 'baihoc', 'phong'), hoặc null: im. */
    music(where) {
      if (where === scene) return;
      scene = where;
      if (!ctx) return; // chưa có lần chạm nào: nhạc bắt đầu ở lần chạm đầu (unlock)
      if (where && musicOn && !document.hidden) startMusic(where);
      else stopMusic();
    },
    setSfx(on) {
      sfxOn = on;
    },
    setMusic(on) {
      musicOn = on;
      if (!on) stopMusic();
      else if (scene && ctx && !document.hidden) startMusic(scene);
    },
  };

})();
