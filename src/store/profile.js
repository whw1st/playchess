// Local Guest Profile, Win Streak, Stats & Match History Store

const STORAGE_KEY = 'playchess_profile_v1';

function defaultProfile() {
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return {
    nickname: `指挥官_${suffix}`,
    stats: {
      total: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      streak: 0,
      bestStreak: 0,
    },
    tutorialSeen: false,
    recentMatches: [], // up to 10 recent matches
  };
}

class ProfileStore {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProfile();
      const parsed = JSON.parse(raw);
      return {
        ...defaultProfile(),
        ...parsed,
        stats: { ...defaultProfile().stats, ...(parsed.stats || {}) },
        recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches.slice(0, 10) : [],
      };
    } catch {
      return defaultProfile();
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore private-mode storage errors
    }
  }

  getNickname() {
    return this.data.nickname;
  }

  setNickname(name) {
    const clean = String(name || '').trim().slice(0, 16);
    if (!clean) return;
    this.data.nickname = clean;
    this._save();
  }

  isTutorialSeen() {
    return !!this.data.tutorialSeen;
  }

  markTutorialSeen() {
    this.data.tutorialSeen = true;
    this._save();
  }

  getStats() {
    const s = this.data.stats;
    const winRate = s.total > 0 ? Math.round((s.wins / s.total) * 100) : 0;
    return { ...s, winRate };
  }

  getRecentMatches() {
    return this.data.recentMatches;
  }

  /**
   * Records a finished match.
   * outcome: 'win' | 'loss' | 'draw'
   */
  recordMatch({ mode, outcome, reason, movesCount, durationSec, pgn }) {
    const s = this.data.stats;
    s.total += 1;
    if (outcome === 'win') {
      s.wins += 1;
      s.streak += 1;
      if (s.streak > s.bestStreak) s.bestStreak = s.streak;
    } else if (outcome === 'loss') {
      s.losses += 1;
      s.streak = 0;
    } else {
      s.draws += 1;
    }

    const modeLabel = mode === 'pve' ? '人机对战' : mode === 'online' ? '联机对战' : '本地双人';
    const entry = {
      time: new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
      mode: modeLabel,
      outcome,
      reason: reason || '',
      movesCount: movesCount || 0,
      durationSec: Math.max(1, Math.round(durationSec || 0)),
      pgn: pgn || '',
    };

    this.data.recentMatches.unshift(entry);
    if (this.data.recentMatches.length > 10) {
      this.data.recentMatches = this.data.recentMatches.slice(0, 10);
    }
    this._save();
    return entry;
  }
}

export const profileStore = new ProfileStore();
