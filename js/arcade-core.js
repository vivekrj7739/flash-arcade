(function () {
  "use strict";

  const keys = {
    profiles: "flashArcadeProfiles",
    activeProfile: "flashArcadeActiveProfile",
    stats: "flashArcadeStats",
    muted: "flashArcadeMuted"
  };
  const defaultProfile = {
    id: "guest",
    name: "Guest Player",
    avatar: "⚡",
    color: "#F3BF4C"
  };
  let audioContext;

  function read(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch (error) {
      console.error("Flash Arcade could not read local storage:", key, error);
      return fallback;
    }
  }

  function readRaw(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      console.error("Flash Arcade could not access local storage:", key, error);
      return null;
    }
  }

  function writeRaw(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (error) {
      console.error("Flash Arcade could not save local storage:", key, error);
      return false;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Flash Arcade could not save local storage:", key, error);
      return false;
    }
  }

  function plainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function getProfiles() {
    const stored = read(keys.profiles, null);
    if (stored === null) {
      const legacySession = read("flashArcadeSession", null);
      if (plainObject(legacySession) && typeof legacySession.name === "string" && legacySession.name.trim()) {
        return [{
          id: "guest",
          name: legacySession.name.trim().slice(0, 24),
          avatar: defaultProfile.avatar,
          color: defaultProfile.color
        }];
      }
      return [];
    }
    if (!Array.isArray(stored)) {
      console.error("Flash Arcade profile data is invalid.");
      return [];
    }
    return stored.filter(profile => plainObject(profile) && typeof profile.id === "string")
      .map(profile => ({
        id: profile.id,
        name: typeof profile.name === "string" && profile.name.trim() ? profile.name.trim() : defaultProfile.name,
        avatar: typeof profile.avatar === "string" && profile.avatar.length <= 8 ? profile.avatar : defaultProfile.avatar,
        color: /^#[0-9a-f]{6}$/i.test(profile.color) ? profile.color : defaultProfile.color
      }));
  }

  function getProfile() {
    const profiles = getProfiles();
    const activeId = readRaw(keys.activeProfile);
    return profiles.find(profile => profile.id === activeId)
      || profiles.find(profile => profile.id === "guest")
      || profiles[0]
      || defaultProfile;
  }

  function saveProfile(profile) {
    if (!plainObject(profile) || typeof profile.name !== "string" || !profile.name.trim()) {
      throw new TypeError("A player profile needs a non-empty name.");
    }
    const profiles = getProfiles();
    const id = typeof profile.id === "string" && profile.id ? profile.id : "player-" + Date.now().toString(36);
    const next = {
      id,
      name: profile.name.trim().slice(0, 24),
      avatar: typeof profile.avatar === "string" && profile.avatar.length <= 8 ? profile.avatar : defaultProfile.avatar,
      color: /^#[0-9a-f]{6}$/i.test(profile.color) ? profile.color : defaultProfile.color
    };
    const index = profiles.findIndex(item => item.id === id);
    if (index === -1) profiles.push(next);
    else profiles[index] = next;
    if (!write(keys.profiles, profiles)) return false;
    if (!writeRaw(keys.activeProfile, id)) return false;
    window.dispatchEvent(new CustomEvent("arcadeprofilechange", { detail: next }));
    return next;
  }

  function activateProfile(id) {
    const profile = getProfiles().find(item => item.id === id);
    if (!profile) throw new RangeError("That local player profile does not exist.");
    if (!writeRaw(keys.activeProfile, id)) return false;
    window.dispatchEvent(new CustomEvent("arcadeprofilechange", { detail: profile }));
    return profile;
  }

  function getStats() {
    const stats = read(keys.stats, {});
    if (!plainObject(stats)) {
      console.error("Flash Arcade score data is invalid.");
      return {};
    }
    return stats;
  }

  function profileStats(profileId) {
    const stats = getStats();
    if (!plainObject(stats[profileId])) stats[profileId] = {};
    return { stats, games: stats[profileId] };
  }

  function getLegacyBest(gameId) {
    const legacyKey = gameId === "snake" ? "flashSnakeBest" : gameId === "2048" ? "flash2048Best" : null;
    if (!legacyKey) return 0;
    const value = Number(readRaw(legacyKey));
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function getGameRecord(gameId, profileId) {
    const id = profileId || getProfile().id;
    const { games } = profileStats(id);
    const record = plainObject(games[gameId]) ? games[gameId] : {};
    return {
      id: gameId,
      title: typeof record.title === "string" ? record.title : gameId,
      best: Math.max(Number(record.best) || 0, id === "guest" ? getLegacyBest(gameId) : 0),
      score: Number(record.score) || 0,
      lastPlayed: Number(record.lastPlayed) || 0,
      plays: Number(record.plays) || 0
    };
  }

  function recordPlay(gameId, title) {
    const profile = getProfile();
    const { stats, games } = profileStats(profile.id);
    const current = getGameRecord(gameId, profile.id);
    games[gameId] = Object.assign(current, {
      title: title || current.title,
      lastPlayed: Date.now(),
      plays: current.plays + 1
    });
    write(keys.stats, stats);
  }

  function saveScore(gameId, title, score) {
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore) || numericScore < 0) {
      throw new TypeError("Game scores must be finite, non-negative numbers.");
    }
    const profile = getProfile();
    const { stats, games } = profileStats(profile.id);
    const current = getGameRecord(gameId, profile.id);
    const record = Object.assign(current, {
      title: title || current.title,
      score: numericScore,
      best: Math.max(current.best, numericScore)
    });
    games[gameId] = record;
    write(keys.stats, stats);
    return record;
  }

  function getRecentGames(limit, profileId) {
    const id = profileId || getProfile().id;
    const { games } = profileStats(id);
    return Object.keys(games)
      .map(gameId => getGameRecord(gameId, id))
      .filter(record => record.lastPlayed > 0)
      .sort((a, b) => b.lastPlayed - a.lastPlayed)
      .slice(0, limit || 5);
  }

  function getHighScores(limit, profileId) {
    const id = profileId || getProfile().id;
    const { games } = profileStats(id);
    return Object.keys(games)
      .map(gameId => getGameRecord(gameId, id))
      .filter(record => record.best > 0)
      .sort((a, b) => b.best - a.best)
      .slice(0, limit || 5);
  }

  function isMuted() {
    return readRaw(keys.muted) === "true";
  }

  function createAudioContext() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    if (!audioContext) audioContext = new AudioContextConstructor();
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
  }

  function playSound(effect) {
    if (isMuted()) return;
    const context = createAudioContext();
    if (!context) return;
    const notes = {
      click: [[520, 0.045, "triangle", 0.025]],
      move: [[350, 0.06, "sine", 0.04]],
      score: [[523, 0.09, "sine", 0.045], [784, 0.13, "triangle", 0.04]],
      gameover: [[392, 0.12, "triangle", 0.05], [294, 0.16, "triangle", 0.045], [196, 0.22, "sine", 0.04]],
      win: [[523, 0.11, "triangle", 0.05], [659, 0.11, "triangle", 0.05], [784, 0.2, "sine", 0.05]]
    }[effect];
    if (!notes) return;
    const start = context.currentTime;
    notes.forEach((note, index) => {
      const [frequency, duration, type, volume] = note;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const at = start + index * 0.1;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + duration);
    });
  }

  function updateMuteButtons() {
    document.querySelectorAll("[data-global-mute]").forEach(button => {
      const muted = isMuted();
      button.textContent = muted
        ? button.dataset.muteOffText || "Sound: Off"
        : button.dataset.muteOnText || "Sound: On";
      button.setAttribute("aria-pressed", String(muted));
      button.setAttribute("aria-label", muted ? "Unmute arcade sounds" : "Mute arcade sounds");
    });
  }

  function setMuted(muted) {
    if (!writeRaw(keys.muted, String(Boolean(muted)))) return;
    updateMuteButtons();
  }

  function initGame(options) {
    const { id, title, restart } = options;
    if (!id || !title || typeof restart !== "function") {
      throw new TypeError("A game shell requires an id, title, and restart callback.");
    }
    const existing = document.getElementById("arcade-shell");
    const shell = existing || document.createElement("header");
    shell.id = "arcade-shell";
    shell.className = "game-toolbar";
    shell.innerHTML = "";

    const inner = document.createElement("div");
    inner.className = "game-toolbar-inner";
    const home = document.createElement("a");
    home.className = "game-home";
    home.href = "../index.html";
    home.textContent = "← Home";
    const gameTitle = document.createElement("span");
    gameTitle.className = "game-toolbar-title";
    gameTitle.textContent = title;
    const scoreGroup = document.createElement("div");
    scoreGroup.className = "game-toolbar-stat";
    scoreGroup.innerHTML = '<span>Score</span><strong data-shell-score>0</strong>';
    const bestGroup = document.createElement("div");
    bestGroup.className = "game-toolbar-stat";
    bestGroup.innerHTML = '<span>Best</span><strong data-shell-best>0</strong>';
    const restartButton = document.createElement("button");
    restartButton.type = "button";
    restartButton.className = "game-restart-button";
    restartButton.dataset.gameRestart = "";
    restartButton.textContent = "Restart";
    const muteButton = document.createElement("button");
    muteButton.type = "button";
    muteButton.className = "game-mute-button";
    muteButton.dataset.globalMute = "";
    inner.append(home, gameTitle, scoreGroup, bestGroup, restartButton, muteButton);
    shell.appendChild(inner);
    if (!existing) document.body.insertBefore(shell, document.body.firstChild);

    recordPlay(id, title);
    let score = 0;
    let best = getGameRecord(id).best;
    const currentScore = shell.querySelector("[data-shell-score]");
    const bestScore = shell.querySelector("[data-shell-best]");
    currentScore.textContent = "0";
    bestScore.textContent = String(best);
    restartButton.addEventListener("click", () => {
      playSound("click");
      restart();
    });
    muteButton.addEventListener("click", () => {
      setMuted(!isMuted());
      playSound("click");
    });
    updateMuteButtons();

    function setScore(value, settings) {
      const next = Number(value);
      if (!Number.isFinite(next) || next < 0) {
        throw new TypeError("Game scores must be finite, non-negative numbers.");
      }
      const playChime = !settings || settings.sound !== false;
      if (next > score && playChime) playSound("score");
      score = next;
      const record = saveScore(id, title, score);
      best = record.best;
      currentScore.textContent = String(Math.floor(score));
      bestScore.textContent = String(Math.floor(best));
      document.dispatchEvent(new CustomEvent("arcadescorechange", { detail: { id, title, score, best } }));
      return record;
    }

    function finish(outcome) {
      playSound(outcome === "win" ? "win" : "gameover");
      setScore(score, { sound: false });
    }

    return {
      setScore,
      finish,
      playSound,
      getScore: () => score,
      getBest: () => best
    };
  }

  document.addEventListener("click", event => {
    if (event.target.closest("button, .play-btn, .primary-btn") && !event.target.closest("[data-global-mute], [data-game-restart]")) {
      playSound("click");
    }
  });
  window.addEventListener("storage", event => {
    if (event.key === keys.muted) updateMuteButtons();
  });

  window.ArcadeCore = {
    getProfiles,
    getProfile,
    saveProfile,
    activateProfile,
    getGameRecord,
    getRecentGames,
    getHighScores,
    isMuted,
    setMuted,
    playSound,
    initGame
  };
})();
