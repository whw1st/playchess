// Procedural Web Audio API sound effects for wooden chess pieces

class ChessAudio {
  constructor() {
    this.enabled = true;
    this.ambienceEnabled = false;
    this.ambienceNodes = null;
    this.ctx = null;
  }

  /**
   * Subtle medieval candlelit hall ambience (warm hearth fire crackle + low soft medieval drone)
   */
  setAmbience(on) {
    this.ambienceEnabled = on;
    if (!on || !this.enabled) {
      if (this.ambienceNodes) {
        try {
          this.ambienceNodes.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
          const old = this.ambienceNodes;
          setTimeout(() => {
            old.sources.forEach((s) => { try { s.stop(); } catch {} });
          }, 450);
        } catch {}
        this.ambienceNodes = null;
      }
      return;
    }

    const ctx = this._ensureCtx();
    if (!ctx || this.ambienceNodes) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 1.2);
    master.connect(ctx.destination);

    // 1. Soft hearth fire rumble & crackle loop (3s procedural buffer)
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03; // warm brown-noise hearth rumble
      const crackle = Math.random() < 0.0006 ? (Math.random() * 2 - 1) * 0.55 : 0;
      data[i] = last * 2.2 + crackle;
    }
    const fireSrc = ctx.createBufferSource();
    fireSrc.buffer = buf;
    fireSrc.loop = true;
    const fireFlt = ctx.createBiquadFilter();
    fireFlt.type = 'lowpass';
    fireFlt.frequency.value = 620;
    fireSrc.connect(fireFlt);
    fireFlt.connect(master);
    fireSrc.start();

    // 2. Ultra-subtle warm medieval fifth drone (D2 + A2)
    const drone1 = ctx.createOscillator();
    const drone2 = ctx.createOscillator();
    const dGain = ctx.createGain();
    drone1.type = 'sine';
    drone2.type = 'triangle';
    drone1.frequency.value = 73.42; // D2
    drone2.frequency.value = 110.0; // A2
    dGain.gain.value = 0.22;
    const dFlt = ctx.createBiquadFilter();
    dFlt.type = 'lowpass';
    dFlt.frequency.value = 260;
    drone1.connect(dFlt);
    drone2.connect(dFlt);
    dFlt.connect(dGain);
    dGain.connect(master);
    drone1.start();
    drone2.start();

    this.ambienceNodes = { master, sources: [fireSrc, drone1, drone2] };
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _playWoodTap(pitch = 165, volume = 0.28, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;

    // Resonant low wood knock
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);

    // Crisp filtered noise transient for hardwood contact click
    const bufferSize = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 1.6;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(volume * 0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  playSelect() {
    this._playWoodTap(260, 0.12);
  }

  /**
   * Subtle crisp metallic-wood tick when hovering a main menu item
   */
  playMenuHover() {
    const ctx = this._ensureCtx();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /**
   * Distinct authoritative medieval command-confirm chime + low wood latch on menu click
   */
  playMenuClick() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Low solid wood/iron confirm thud
    this._playWoodTap(155, 0.24, 0);

    // Ascending royal brass fifth chime (A4 -> E5)
    [440, 659.25].forEach((freq, i) => {
      const t0 = now + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  /**
   * Subtle authentic gear foley matching each medieval character's equipment
   */
  playUnitFoley(unitType) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (unitType === 'p') {
      // Steel plate armor & gauntlet clink
      [1480, 2320].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.03);
        osc.frequency.exponentialRampToValueAtTime(f * 0.85, now + 0.11 + i * 0.03);
        g.gain.setValueAtTime(0.055, now + i * 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.12 + i * 0.03);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now + i * 0.03); osc.stop(now + 0.14 + i * 0.03);
      });
    } else if (unitType === 'b') {
      // Taut bowstring creak + light steel visor clink
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(245, now + 0.14);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass'; flt.frequency.value = 650; flt.Q.value = 3;
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(flt); flt.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.17);
    } else if (unitType === 'r') {
      // Heavy siege chariot iron hull clank + low wooden creak
      this._playWoodTap(88, 0.22, 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(340, now + 0.02);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass'; flt.frequency.value = 720;
      g.gain.setValueAtTime(0.06, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(flt); flt.connect(g); g.connect(ctx.destination);
      osc.start(now + 0.02); osc.stop(now + 0.17);
    } else if (unitType === 'q') {
      // Delicate golden royal chime
      [1046.5, 1318.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.055);
        g.gain.setValueAtTime(0.045, now + i * 0.055);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.34 + i * 0.055);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now + i * 0.055); osc.stop(now + 0.36 + i * 0.055);
      });
    } else if (unitType === 'k') {
      // Authoritative golden scepter thump
      this._playWoodTap(110, 0.32, 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now + 0.02);
      g.gain.setValueAtTime(0.045, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + 0.02); osc.stop(now + 0.30);
    }
  }

  /**
   * Realistic Warhorse Foley (Horses do NOT speak English!)
   */
  playHorseSnort() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Fluttering nasal horse snort (amplitude-modulated bandpass noise)
    const dur = 0.34;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      const env = Math.sin((t / dur) * Math.PI);
      const flutter = 0.55 + 0.45 * Math.sin(t * Math.PI * 2 * 24);
      data[i] = (Math.random() * 2 - 1) * env * flutter;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(680, now);
    flt.frequency.exponentialRampToValueAtTime(360, now + dur);
    flt.Q.value = 2.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(now);

    // Bridle & metal barding light jingle
    this._playWoodTap(210, 0.14, 0.06);
  }

  playHorseHooves() {
    // Rhythmic double hoof clop on wooden board
    this._playWoodTap(185, 0.22, 0.0);
    this._playWoodTap(235, 0.20, 0.11);
    this._playWoodTap(175, 0.18, 0.22);
  }

  playHorseNeigh() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Expressive warhorse battle whinny / neigh (FM-vibrato formant sweep)
    const dur = 0.62;
    const carrier = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const flt = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(520, now);
    carrier.frequency.exponentialRampToValueAtTime(860, now + 0.14);
    carrier.frequency.exponentialRampToValueAtTime(420, now + 0.45);
    carrier.frequency.exponentialRampToValueAtTime(260, now + dur);

    lfo.frequency.value = 18;
    lfoGain.gain.value = 38;
    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1150, now);
    flt.frequency.exponentialRampToValueAtTime(700, now + dur);
    flt.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    carrier.connect(flt); flt.connect(gain); gain.connect(ctx.destination);
    carrier.start(now); lfo.start(now);
    carrier.stop(now + dur + 0.02); lfo.stop(now + dur + 0.02);
  }

  playMove() {
    this._playWoodTap(175, 0.30);
  }

  playFootstep() {
    this._playWoodTap(120 + Math.random() * 25, 0.08);
  }

  playBowShot() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Bowstring twang
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.16);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);

    // High-speed arrow whoosh
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1800, now);
    flt.frequency.exponentialRampToValueAtTime(3400, now + 0.20);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(flt);
    flt.connect(ng);
    ng.connect(ctx.destination);
    src.start(now);
  }

  playHoofSlam() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy seismic earth stomp
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.36);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.40);
    this._playWoodTap(95, 0.36, 0.02);
  }

  playChariotBlast() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Fiery siege ram explosion
    const len = Math.floor(ctx.sampleRate * 0.42);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(900, now);
    flt.frequency.exponentialRampToValueAtTime(120, now + 0.40);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  playArcaneBeam() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Shimmering royal harmonic chord pillar
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.45);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.50);
    });
  }

  playThunderSmite() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crackling lightning snap + deep thunder roll
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.32);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
    this.playChariotBlast();
  }

  playPierceKill() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sharp metallic blade whoosh + ring
    [1650, 2480, 3620].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.34);
      gain.gain.setValueAtTime(0.085 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    });

    // 2. Heavy visceral low-end impact thud on pierce
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, now + 0.03);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.28);
    tGain.gain.setValueAtTime(0.38, now + 0.03);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    thud.connect(tGain);
    tGain.connect(ctx.destination);
    thud.start(now + 0.03);
    thud.stop(now + 0.32);
  }

  playCapture() {
    this._playWoodTap(220, 0.30, 0);
    this._playWoodTap(135, 0.38, 0.045);

    // Metallic medieval blade clash ring for kill VFX
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;
    [1380, 2140, 3190].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.24);
      gain.gain.setValueAtTime(0.06 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }

  playCastle() {
    this._playWoodTap(175, 0.28, 0);
    this._playWoodTap(195, 0.26, 0.13);
  }

  playCheck() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this._playWoodTap(165, 0.30);
    const now = ctx.currentTime + 0.05;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(390, now + 0.26);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.30);
  }
}

export const chessAudio = new ChessAudio();
