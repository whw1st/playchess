// Character-Fitted Neural + Helmet-Muffled Voice System with Web Audio Buffer Preloading (0ms latency)
// Note: Knight ('n' — Warhorse) NEVER speaks English; it triggers realistic horse foley instead!

import { VOICE_MANIFEST } from './voiceManifest.js';
import { chessAudio } from './sound.js';

const UNIT_LABELS = {
  p: 'TEMPLAR SOLDIER',
  b: 'GOTHIC ARCHER',
  r: 'SIEGE CHARIOT',
  q: 'ROYAL QUEEN',
  k: 'THE KING',
};

class UnitVoiceSystem {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.bufferCache = new Map(); // fileUrl -> AudioBuffer
    this.fetching = new Map(); // fileUrl -> Promise<AudioBuffer | null>
    this.activeSource = null;
    this.activeGain = null;
    this.preloaded = false;

    this.lastClipByKey = new Map();
    this.lastSelectedPieceId = null;
    this.samePieceClickCount = 0;
    this.onSubtitle = null;
  }

  _ensureCtx() {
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

  async _loadBuffer(url) {
    if (this.bufferCache.has(url)) return this.bufferCache.get(url);
    if (this.fetching.has(url)) return this.fetching.get(url);

    const ctx = this._ensureCtx();
    if (!ctx) return null;

    const p = fetch(url)
      .then((res) => res.arrayBuffer())
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        this.bufferCache.set(url, buf);
        this.fetching.delete(url);
        return buf;
      })
      .catch(() => {
        this.fetching.delete(url);
        return null;
      });

    this.fetching.set(url, p);
    return p;
  }

  /**
   * Silently preloads core voice clips in the background after first user interaction
   * so unit click responses are 0ms instant even on public ECS hosting.
   */
  preloadCoreClips() {
    if (this.preloaded) return;
    this.preloaded = true;
    const urls = [];
    for (const unit of Object.keys(VOICE_MANIFEST)) {
      for (const cat of ['select', 'move', 'attack', 'kill']) {
        const list = VOICE_MANIFEST[unit][cat] || [];
        for (const item of list) urls.push(item.file);
      }
    }
    // Staggered background fetch so we don't spike bandwidth
    let idx = 0;
    const next = () => {
      if (idx >= urls.length) return;
      const batch = urls.slice(idx, idx + 4);
      idx += 4;
      Promise.all(batch.map((u) => this._loadBuffer(u))).finally(() => {
        setTimeout(next, 120);
      });
    };
    next();
  }

  _pickClip(unitType, category) {
    const unitBucket = VOICE_MANIFEST[unitType];
    if (!unitBucket) return null;
    const list = unitBucket[category] || unitBucket.select;
    if (!list || list.length === 0) return null;

    const key = `${unitType}:${category}`;
    const last = this.lastClipByKey.get(key);
    const pool = list.length > 1 ? list.filter((c) => c.file !== last) : list;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.lastClipByKey.set(key, chosen.file);
    return chosen;
  }

  async speak(category, unitType = 'p', pieceId = null) {
    if (!this.enabled) return;

    // Warhorse ('n') NEVER speaks English — play authentic horse foley SFX instead!
    if (unitType === 'n') {
      if (category === 'select') chessAudio.playHorseSnort();
      else if (category === 'move') chessAudio.playHorseHooves();
      else if (category === 'attack' || category === 'kill') chessAudio.playHorseNeigh();
      return;
    }

    this.preloadCoreClips();

    // Red Alert style "annoyed" Easter egg when clicking the same armored soldier 3+ times
    let effectiveCategory = category;
    if (category === 'select' && pieceId) {
      if (pieceId === this.lastSelectedPieceId) {
        this.samePieceClickCount++;
      } else {
        this.lastSelectedPieceId = pieceId;
        this.samePieceClickCount = 1;
      }
      if (this.samePieceClickCount >= 3 && VOICE_MANIFEST[unitType]?.annoyed?.length) {
        effectiveCategory = 'annoyed';
      }
    } else if (category !== 'select') {
      this.samePieceClickCount = 0;
    }

    const clip = this._pickClip(unitType, effectiveCategory);
    if (!clip) return;

    if (category === 'select' || category === 'move') {
      chessAudio.playUnitFoley(unitType);
    }

    const label = UNIT_LABELS[unitType] || 'COMMANDER';
    if (this.onSubtitle) {
      this.onSubtitle(label, clip.text);
    }

    const ctx = this._ensureCtx();
    if (!ctx) return;

    const buf = await this._loadBuffer(clip.file);
    if (!buf || !this.enabled) return;

    this.stop();

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.95, ctx.currentTime);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(ctx.currentTime);

    this.activeSource = src;
    this.activeGain = gain;
    src.onended = () => {
      if (this.activeSource === src) {
        this.activeSource = null;
        this.activeGain = null;
      }
    };
  }

  stop() {
    if (this.activeSource && this.activeGain && this.ctx) {
      const now = this.ctx.currentTime;
      const src = this.activeSource;
      const gain = this.activeGain;
      this.activeSource = null;
      this.activeGain = null;
      try {
        // 40ms smooth fade-out prevents harsh click/pop when interrupting a line
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.04);
        src.stop(now + 0.045);
      } catch {
        // Ignore already-stopped source
      }
    }
  }
}

export const unitVoices = new UnitVoiceSystem();
