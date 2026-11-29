/* Minecraften - audio sintetizzato con WebAudio (nessun file esterno). CC0 1.0 */
(function () {
  'use strict';
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, sfxG = null, musG = null, noiseBuf = null, musicOn = false, musicTimer = null, nextBar = 0, step = 0;
  const vol = { master: .8, sfx: .8, music: .35, mute: false };

  function init() {
    if (!AC) return false;
    if (!ctx) {
      try {
        ctx = new AC();
        master = ctx.createGain(); sfxG = ctx.createGain(); musG = ctx.createGain();
        sfxG.connect(master); musG.connect(master); master.connect(ctx.destination);
        const n = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        apply();
      } catch (e) { ctx = null; return false; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  function apply() {
    if (!ctx) return;
    master.gain.value = vol.mute ? 0 : vol.master;
    sfxG.gain.value = vol.sfx; musG.gain.value = vol.music;
  }
  function setVolumes(v) { Object.assign(vol, v); apply(); }

  function tone(f0, dur, type, v, f1, delay, dest) {
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + Math.min(.01, dur / 3)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + .03);
  }
  function noise(dur, v, f0, f1, type, delay, dest) {
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0), s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; fl.type = type || 'lowpass';
    fl.frequency.setValueAtTime(f0 || 2000, t); if (f1) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || sfxG); s.start(t, Math.random()); s.stop(t + dur + .03);
  }

  const S = {
    pistol(v) { noise(.09, .5 * v, 5000, 800, 'bandpass'); tone(700, .12, 'square', .18 * v, 140); },
    mg(v) { noise(.06, .35 * v, 4500, 900, 'bandpass'); tone(520, .07, 'square', .1 * v, 160); },
    bazooka(v) { noise(.5, .7 * v, 1500, 120, 'lowpass'); tone(160, .4, 'sawtooth', .3 * v, 40); },
    swing(v) { noise(.14, .25 * v, 900, 3800, 'bandpass'); },
    stecco(v) { noise(.2, .3 * v, 600, 2600, 'bandpass'); tone(300, .25, 'triangle', .15 * v, 900); },
    hit(v) { tone(200, .1, 'square', .25 * v, 70); noise(.07, .3 * v, 1800, 400, 'lowpass'); },
    hurt(v) { tone(330, .2, 'sawtooth', .28 * v, 110); noise(.1, .2 * v, 1200, 300, 'lowpass'); },
    death(v) { tone(400, .6, 'sawtooth', .3 * v, 60); tone(300, .7, 'square', .15 * v, 40, .08); },
    explosion(v) { noise(.9, .9 * v, 2200, 60, 'lowpass'); tone(90, .6, 'sine', .6 * v, 28); },
    place(v) { tone(240, .07, 'square', .2 * v, 120); noise(.05, .22 * v, 2600, 900, 'bandpass'); },
    breakb(v) { noise(.16, .4 * v, 3200, 500, 'bandpass'); tone(150, .12, 'square', .12 * v, 60); },
    egg(v) { noise(.25, .22 * v, 500, 2400, 'bandpass'); tone(380, .2, 'sine', .1 * v, 900); },
    buy(v) { tone(880, .09, 'square', .15 * v); tone(1320, .14, 'square', .15 * v, 0, .09); },
    deny(v) { tone(180, .18, 'square', .18 * v, 120); },
    pickup(v) { tone(1100, .08, 'triangle', .16 * v, 1700); },
    eat(v) { for (let i = 0; i < 3; i++) noise(.06, .3 * v, 1800, 700, 'bandpass', i * .11); },
    drink(v) { for (let i = 0; i < 3; i++) tone(260 + i * 40, .09, 'sine', .15 * v, 160, i * .1); },
    step(v) { noise(.05, .1 * v, 700, 300, 'lowpass'); },
    jump(v) { tone(260, .14, 'sine', .12 * v, 520); },
    tnt(v) { noise(1.2, .15 * v, 3000, 6000, 'highpass'); },
    warn(v) { tone(660, .18, 'square', .15 * v); tone(660, .18, 'square', .15 * v, 0, .3); tone(660, .18, 'square', .15 * v, 0, .6); },
    rumble(v) { noise(2.2, .7 * v, 220, 70, 'lowpass'); tone(55, 2, 'sine', .35 * v, 38); },
    click(v) { tone(900, .04, 'square', .1 * v, 700); },
    win(v) { [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, 'triangle', .22 * v, 0, i * .14)); },
    lose(v) { [440, 370, 311, 220].forEach((f, i) => tone(f, .35, 'triangle', .2 * v, 0, i * .18)); },
    core(v) { tone(140, .35, 'square', .3 * v, 60); noise(.3, .4 * v, 1500, 200, 'lowpass'); }
  };
  function play(name, v, rate) {
    if (!ctx || vol.mute || vol.master <= 0 || vol.sfx <= 0) return;
    const f = S[name]; if (!f) return;
    v = v == null ? 1 : Math.max(0, Math.min(1.2, v)); if (v < .02) return;
    try { f(v, rate || 1); } catch (e) {}
  }

  /* musica ambientale generativa (pentatonica minore) */
  const SC = [0, 3, 5, 7, 10, 12, 15, 17];
  const root = 110;
  const hz = n => root * Math.pow(2, n / 12);
  function bar() {
    const t0 = nextBar - ctx.currentTime;
    const chord = [[0, 7, 12], [-2, 5, 10], [-4, 3, 8], [-5, 2, 7]][step % 4];
    chord.forEach(n => {
      [hz(n), hz(n) * 1.004].forEach(f => {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = nextBar;
        o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + 1); g.gain.linearRampToValueAtTime(.0001, t + 4.6);
        o.connect(g); g.connect(musG); o.start(t); o.stop(t + 4.7);
      });
    });
    for (let i = 0; i < 4; i++) if (Math.random() < .8) {
      const n = chord[0] + SC[Math.floor(Math.random() * SC.length)] + 12, o = ctx.createOscillator(), g = ctx.createGain(), t = nextBar + i * 1.1 + Math.random() * .2;
      o.type = 'triangle'; o.frequency.value = hz(n); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
      o.connect(g); g.connect(musG); o.start(t); o.stop(t + 1.7);
    }
    step++; nextBar += 4.4; void t0;
  }
  function startMusic() {
    if (!ctx || musicOn) return; musicOn = true; nextBar = ctx.currentTime + .1; step = 0;
    bar(); musicTimer = setInterval(() => { if (ctx && nextBar - ctx.currentTime < 2.5) bar(); }, 800);
  }
  function stopMusic() { musicOn = false; if (musicTimer) clearInterval(musicTimer); musicTimer = null; }

  window.MKAudio = { init, play, setVolumes, startMusic, stopMusic, get ready() { return !!ctx; }, vol };
})();
