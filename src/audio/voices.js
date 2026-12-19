// Character-Fitted Neural + Helmet-Muffled Voice System (Red Alert RTS Style)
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
    this.currentAudio = null;
    this.lastClipByKey = new Map();
    this.lastSelectedPieceId = null;
    this.samePieceClickCount = 0;
    this.onSubtitle = null;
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

  speak(category, unitType = 'p', pieceId = null) {
    if (!this.enabled) return;

    // Warhorse ('n') does NOT speak English — play authentic horse foley SFX instead!
    if (unitType === 'n') {
      if (category === 'select') {
        chessAudio.playHorseSnort();
      } else if (category === 'move') {
        chessAudio.playHorseHooves();
      } else if (category === 'attack' || category === 'kill') {
        chessAudio.playHorseNeigh();
      }
      return;
    }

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

    // Play authentic character equipment foley (armor clink / bow creak / chariot clank / scepter thump)
    if (category === 'select' || category === 'move') {
      chessAudio.playUnitFoley(unitType);
    }

    const label = UNIT_LABELS[unitType] || 'COMMANDER';
    if (this.onSubtitle) {
      this.onSubtitle(label, clip.text);
    }

    try {
      this.stop();
      const audio = new Audio(clip.file);
      audio.volume = 0.92;
      this.currentAudio = audio;
      audio.play().catch(() => {});
    } catch {
      // Ignore autoplay errors
    }
  }

  stop() {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
  }
}

export const unitVoices = new UnitVoiceSystem();
