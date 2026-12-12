'use strict';
// All sounds are made with the Web Audio API: no sound files needed.
const Sound = (() => {
  let ac = null, master, sfx, musicBus;
  let noiseBuf = null;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    sfx = ac.createGain(); sfx.gain.value = 0.8; sfx.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const ok = () => ac && ac.state !== 'closed';
  const now = () => ac.currentTime;
  const N = (name) => { // 'C5' -> Hz
    const m = /^([A-G])(#?)(\d)$/.exec(name);
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    const midi = base + (parseInt(m[3]) + 1) * 12;
    return 440 * Math.pow(2, (midi - 69) / 12);
  };

  function env(g, t, a, peak, d, sus = 0.0001) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(sus, 0.0001), t + a + d);
  }

  function tone(freq, t, dur, type = 'sine', vol = 0.2, dest = sfx, glideTo = null) {
    if (!ok()) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    env(g, t, 0.01, vol, dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(t, dur, vol, filterType = 'bandpass', freq = 1000, q = 1, dest = sfx) {
    if (!ok()) return;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); env(g, t, 0.005, vol, dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  // A synthesized "meow": rising then falling pitch through a vowel-like filter.
  function meow(pitch = 1, when = 0, vol = 0.35) {
    if (!ok()) return;
    const t = now() + when;
    const dur = 0.55;
    const o = ac.createOscillator(), o2 = ac.createOscillator();
    o.type = 'sawtooth'; o2.type = 'triangle';
    const f0 = 420 * pitch;
    for (const osc of [o, o2]) {
      osc.frequency.setValueAtTime(f0 * 0.8, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.5, t + 0.14);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.15, t + 0.3);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + dur);
    }
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(700, t);
    f.frequency.exponentialRampToValueAtTime(1600 * pitch, t + 0.15);
    f.frequency.exponentialRampToValueAtTime(800, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.06);
    g.gain.setValueAtTime(vol, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ac.createGain(); g2.gain.value = 0.5;
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(sfx);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  const fx = {
    click() { if (ok()) tone(880, now(), 0.06, 'square', 0.08); },
    pop() { if (ok()) tone(600, now(), 0.12, 'sine', 0.3, sfx, 1200); },
    blip() { if (ok()) tone(990, now(), 0.07, 'square', 0.1); },
    step() { if (ok()) tone(330, now(), 0.05, 'triangle', 0.06); },
    boing() { if (ok()) tone(180, now(), 0.35, 'sine', 0.3, sfx, 520); },
    whoosh() { if (ok()) noise(now(), 0.25, 0.25, 'bandpass', 800, 0.7); },
    thwack() { if (ok()) { noise(now(), 0.12, 0.6, 'lowpass', 900, 1); tone(140, now(), 0.15, 'triangle', 0.4, sfx, 70); } },
    crash() {
      if (!ok()) return; const t = now();
      noise(t, 0.6, 0.6, 'lowpass', 2500, 0.5);
      [0, 0.08, 0.16, 0.24, 0.32].forEach((d, i) => tone(N(['C5', 'E5', 'G5', 'C6', 'E6'][i]), t + 0.15 + d, 0.25, 'triangle', 0.18));
    },
    puff() { if (ok()) noise(now(), 0.5, 0.45, 'highpass', 600, 0.5); },
    chomp() { if (ok()) { noise(now(), 0.08, 0.35, 'lowpass', 700, 2); noise(now() + 0.13, 0.08, 0.3, 'lowpass', 600, 2); } },
    yum() { if (!ok()) return; const t = now(); tone(N('E5'), t, 0.1, 'triangle', 0.2); tone(N('A5'), t + 0.09, 0.16, 'triangle', 0.2); },
    sparkle() { if (!ok()) return; const t = now(); ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone(N(n), t + i * 0.06, 0.2, 'sine', 0.12)); },
    cheer() {
      if (!ok()) return; const t = now();
      ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => tone(N(n), t + i * 0.09, 0.3, 'square', 0.07));
      noise(t + 0.3, 0.8, 0.18, 'bandpass', 3000, 0.4);
    },
    honk() { if (!ok()) return; const t = now(); tone(370, t, 0.18, 'square', 0.12); tone(466, t, 0.18, 'square', 0.1); tone(370, t + 0.22, 0.25, 'square', 0.12); tone(466, t + 0.22, 0.25, 'square', 0.1); },
    engine(dur) { if (ok()) tone(70, now(), dur, 'sawtooth', 0.05, sfx, 90); },
    ghost() { if (ok()) { const t = now(); tone(500, t, 0.5, 'sine', 0.15, sfx, 250); tone(N('C6'), t + 0.2, 0.15, 'triangle', 0.12); } },
    bop() { if (ok()) { noise(now(), 0.12, 0.5, 'bandpass', 500, 1.5); tone(300, now(), 0.12, 'sine', 0.2, sfx, 150); } },
    win() {
      if (!ok()) return; const t = now();
      ['G4', 'C5', 'E5', 'G5', 'E5', 'G5', 'C6'].forEach((n, i) => tone(N(n), t + i * 0.1, i === 6 ? 0.5 : 0.12, 'square', 0.09));
    },
    tv() { if (ok()) noise(now(), 0.25, 0.2, 'highpass', 3000, 0.3); },
    page() { if (ok()) noise(now(), 0.15, 0.2, 'highpass', 2000, 0.5); },
    scribble() { if (ok()) noise(now(), 0.05, 0.05, 'bandpass', 2500, 2); },
  };

  // ---------- Happy Birthday (traditional melody, public domain) ----------
  const HB = [
    // [syllable, note, beats]
    [['Hap', 'G4', 0.75], ['py', 'G4', 0.25], ['birth', 'A4', 1], ['day', 'G4', 1], ['to', 'C5', 1], ['you', 'B4', 2]],
    [['Hap', 'G4', 0.75], ['py', 'G4', 0.25], ['birth', 'A4', 1], ['day', 'G4', 1], ['to', 'D5', 1], ['you', 'C5', 2]],
    [['Hap', 'G4', 0.75], ['py', 'G4', 0.25], ['birth', 'G5', 1], ['day', 'E5', 1], ['to', 'C5', 1], ['Lo', 'B4', 1], ['la', 'A4', 2]],
    [['Hap', 'F5', 0.75], ['py', 'F5', 0.25], ['birth', 'E5', 1], ['day', 'C5', 1], ['to', 'D5', 1], ['you', 'C5', 2.5]],
  ];
  const HB_CHORDS = [['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['C4', 'E4', 'G4'], ['F3', 'A3', 'C4']];

  function singNote(freq, t, dur) {
    // a chorus of soft "meow-ah" voices
    const out = ac.createGain();
    env(out, t, 0.06, 0.22, dur * 0.9, 0.05);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
    const f1 = ac.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 850; f1.Q.value = 2;
    const f2 = ac.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1300; f2.Q.value = 3;
    f1.connect(out); f2.connect(out); out.connect(sfx);
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 5.5; lg.gain.value = freq * 0.012; lfo.connect(lg);
    [-6, 0, 7].forEach(det => {
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq * 0.94, t);
      o.frequency.exponentialRampToValueAtTime(freq, t + 0.07);
      o.detune.value = det; lg.connect(o.frequency);
      o.connect(f1); o.connect(f2);
      o.start(t); o.stop(t + dur + 0.1);
    });
    lfo.start(t); lfo.stop(t + dur + 0.1);
    // pure tone on top so the tune is clear
    tone(freq, t, dur, 'triangle', 0.12);
  }

  // Schedules the song. Returns the syllable timings so the game can show the words in time.
  function singHappyBirthday() {
    const beat = 0.55, lead = 0.3;
    const events = [];
    let tt = lead;
    const t0 = ok() ? now() : 0;
    HB.forEach((line, li) => {
      const lineStart = tt;
      line.forEach(([, note, b], si) => {
        events.push({ li, si, t: tt });
        if (ok()) singNote(N(note), t0 + tt, b * beat);
        tt += b * beat;
      });
      if (ok()) HB_CHORDS[li].forEach(n => tone(N(n), t0 + lineStart, tt - lineStart, 'sine', 0.06));
    });
    return { audioStart: ok() && ac.state === 'running' ? t0 : null, events, total: tt + 0.4 };
  }
  function clock() { return ok() && ac.state === 'running' ? now() : null; }
  const HB_LINES = HB.map(l => l.map(s => s[0]));

  // ---------- Party music: an original, upbeat pop loop ----------
  const BPM = 124, STEP = 60 / BPM / 4; // 16th notes
  const CHORDS = [['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4']];
  const BASS = ['C2', 'G2', 'A2', 'F2'];
  const MELODY = [ // 8 bars, 8 eighth notes each, '-' = rest
    'E5 - G5 - A5 G5 E5 -', 'D5 - - B4 D5 - G5 -', 'C5 - E5 - A5 - G5 E5', 'F5 - E5 - D5 - C5 -',
    'G5 - G5 A5 G5 - E5 -', 'D5 E5 D5 - B4 - G4 -', 'A4 C5 E5 - A5 - G5 -', 'F5 - E5 - D5 - - -',
  ].map(s => s.split(' '));
  let musicOn = false, nextT = 0, stepI = 0, timer = null;

  function schedStep(i, t) {
    const s16 = i % 16, bar = Math.floor(i / 16) % 8;
    const chord = CHORDS[bar % 4];
    if (s16 % 4 === 0) { // kick
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      env(g, t, 0.002, 0.9, 0.18); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.25);
    }
    if (s16 === 4 || s16 === 12) noise(t, 0.14, 0.45, 'bandpass', 1800, 0.8, musicBus); // clap
    if (s16 % 2 === 0) noise(t, 0.03, s16 % 4 === 2 ? 0.25 : 0.12, 'highpass', 7000, 0.5, musicBus); // hat
    if (s16 % 2 === 0) { // bass
      const n = N(BASS[bar % 4]) * (s16 % 4 === 2 ? 2 : 1);
      tone(n, t, STEP * 1.6, 'triangle', 0.4, musicBus);
    }
    if ([0, 3, 6, 10, 12].includes(s16)) chord.forEach(n => tone(N(n) * 2, t, STEP * 1.2, 'square', 0.035, musicBus));
    if (s16 % 2 === 0) {
      const note = MELODY[bar][s16 / 2];
      if (note !== '-') { tone(N(note), t, STEP * 1.8, 'square', 0.06, musicBus); tone(N(note) * 2, t, STEP * 1.2, 'sine', 0.05, musicBus); }
    }
  }
  function tick() {
    if (!ok()) return;
    while (nextT < now() + 0.2) { schedStep(stepI, nextT); nextT += STEP; stepI = (stepI + 1) % 128; }
  }
  function startMusic() {
    if (!ok() || musicOn) return;
    musicOn = true; nextT = now() + 0.1; stepI = 0;
    musicBus.gain.cancelScheduledValues(now()); musicBus.gain.setValueAtTime(0.32, now());
    timer = setInterval(tick, 50);
  }
  function stopMusic() {
    if (!musicOn) return;
    musicOn = false; clearInterval(timer); timer = null;
  }

  return { init, meow, fx, singHappyBirthday, clock, HB_LINES, startMusic, stopMusic, get musicPlaying() { return musicOn; } };
})();
