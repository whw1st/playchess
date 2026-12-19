// Red Alert / RTS-style English Unit Voice System using Web Speech API

const UNIT_LABELS = {
  p: 'TEMPLAR SOLDIER',
  b: 'LONGBOW ARCHER',
  n: 'WARHORSE KNIGHT',
  r: 'SIEGE CHARIOT',
  q: 'ROYAL QUEEN',
  k: 'THE KING',
};

const VOICE_PROFILES = {
  p: { pitch: 0.92, rate: 1.08, preferFemale: false },
  b: { pitch: 1.05, rate: 1.12, preferFemale: false },
  n: { pitch: 0.88, rate: 1.06, preferFemale: false },
  r: { pitch: 0.78, rate: 0.98, preferFemale: false },
  q: { pitch: 1.24, rate: 1.02, preferFemale: true },
  k: { pitch: 0.70, rate: 0.94, preferFemale: false },
};

const LINES = {
  select: {
    common: [
      'Awaiting orders, Commander.',
      'Reporting for duty!',
      'Ready for battle!',
      'Yes, my Lord?',
      'Standing by!',
      'Your command, Sire?',
      'Give the order!',
    ],
    p: [
      'Blade is sharp and ready.',
      'Templar vanguard reporting!',
      'Steel and honor, Commander.',
      'Point me at the enemy!',
    ],
    b: [
      'Bowstring taut. Ready.',
      'Eagle eye on target.',
      'Arrows ready, Commander.',
      'Pick a target, Sire.',
      'Wind is in our favor.',
    ],
    n: [
      'Steed is ready to charge!',
      'Saddled and waiting!',
      'Swift as the wind!',
      'Ready to trample the enemy!',
    ],
    r: [
      'Siege chariot standing by!',
      'Rolling thunder ready!',
      'Heavy armor online!',
      'Point us at the wall!',
    ],
    q: [
      'The Crown awaits your word.',
      'At your service, Majesty.',
      'What is your strategy?',
      'Grace and fury, Commander.',
    ],
    k: [
      'The King commands!',
      'Make it worthy of the throne.',
      'Speak quickly, Commander.',
      'For crown and realm!',
    ],
  },
  annoyed: {
    common: [
      'Are you sure about this?',
      'Yes, yes, I hear you!',
      'Quit clicking and give the order!',
      'Do not test my patience, Commander.',
      'Stop poking my armor!',
      'Are you certain, Sire?',
    ],
  },
  move: {
    common: [
      'Orders received!',
      'On my way!',
      'Moving out!',
      'Affirmative!',
      'Advancing now!',
      'Marching to position!',
      'Right away, Commander!',
      'Double time!',
      'Understood, moving!',
      'For honor and glory!',
    ],
    b: ['Taking the vantage point!', 'Repositioning the bow!'],
    n: ['Charge forward!', 'Galloping out!'],
    r: ['Rolling out!', 'Push forward, men!'],
    q: ['With royal grace.', 'Advancing immediately.'],
    k: ['The King advances!', 'Clear the path!'],
  },
  attack: {
    common: [
      'Engaging the enemy!',
      'For the Kingdom!',
      'No mercy!',
      'Strike them down!',
      'Attacking target!',
    ],
    p: ['Taste cold steel!', 'By the sword!'],
    b: ['Loose the arrow!', 'Taking the shot!'],
    n: ['Trample them!', 'Full charge!'],
    r: ['Ramming speed!', 'Smash right through!'],
    q: ['Feel the wrath of the Crown!', 'Bow to your Queen!'],
    k: ['By royal decree, fall!', 'Feel the King’s might!'],
  },
  kill: {
    common: [
      'Target eliminated!',
      'Kill confirmed!',
      'Enemy down!',
      'One less foe!',
      'Clean strike!',
      'Victory is ours!',
      'Mission accomplished!',
    ],
    p: ['Steel prevails!', 'Another foe vanquished!'],
    b: ['Bullseye! Target down!', 'Right through the heart!'],
    n: ['Crushed beneath the hooves!', 'None can stand our charge!'],
    r: ['Shattered to pieces!', 'Nothing stops the siege!'],
    q: ['Long live the Queen!', 'A flawless execution.'],
    k: ['Bow before the Crown!', 'The throne stands unchallenged!'],
  },
  check: {
    common: [
      'Protect the King!',
      'Our King is under attack!',
      'Defend the throne!',
    ],
  },
};

class UnitVoiceSystem {
  constructor() {
    this.enabled = true;
    this.voices = [];
    this.lastLineByCategory = new Map();
    this.lastSelectedPieceId = null;
    this.samePieceClickCount = 0;
    this.onSubtitle = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        this.voices = window.speechSynthesis.getVoices() || [];
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  _pickVoice(preferFemale) {
    if (!this.voices.length) return null;
    const enVoices = this.voices.filter((v) => /^en(-|_)/i.test(v.lang));
    if (!enVoices.length) return null;

    if (preferFemale) {
      const fem = enVoices.find((v) =>
        /samantha|victoria|karen|serena|kate|zira|google uk english female|female/i.test(v.name)
      );
      if (fem) return fem;
    } else {
      const male = enVoices.find((v) =>
        /daniel|alex|arthur|oliver|david|mark|google uk english male|male/i.test(v.name)
      );
      if (male) return male;
    }
    return enVoices[0];
  }

  _pickLine(category, unitType) {
    const bucket = LINES[category];
    if (!bucket) return null;
    const pool = [...(bucket.common || []), ...(bucket[unitType] || [])];
    if (!pool.length) return null;

    const last = this.lastLineByCategory.get(category);
    const filtered = pool.length > 1 ? pool.filter((l) => l !== last) : pool;
    const chosen = filtered[Math.floor(Math.random() * filtered.length)];
    this.lastLineByCategory.set(category, chosen);
    return chosen;
  }

  speak(category, unitType = 'p', pieceId = null) {
    if (!this.enabled) return;

    // Red Alert style "annoyed" Easter egg if clicking the same unit 3+ times!
    let effectiveCategory = category;
    if (category === 'select' && pieceId) {
      if (pieceId === this.lastSelectedPieceId) {
        this.samePieceClickCount++;
      } else {
        this.lastSelectedPieceId = pieceId;
        this.samePieceClickCount = 1;
      }
      if (this.samePieceClickCount >= 3) {
        effectiveCategory = 'annoyed';
      }
    } else if (category !== 'select') {
      this.samePieceClickCount = 0;
    }

    const text = this._pickLine(effectiveCategory, unitType);
    if (!text) return;

    const label = UNIT_LABELS[unitType] || 'COMMANDER';
    if (this.onSubtitle) {
      this.onSubtitle(label, text);
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const profile = VOICE_PROFILES[unitType] || VOICE_PROFILES.p;
      utter.lang = 'en-US';
      utter.pitch = profile.pitch;
      utter.rate = profile.rate;
      utter.volume = 0.92;

      const voice = this._pickVoice(profile.preferFemale);
      if (voice) utter.voice = voice;

      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }

  stop() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}

export const unitVoices = new UnitVoiceSystem();
