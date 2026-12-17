(function () {
  "use strict";

  const cards = Array.from(document.querySelectorAll(".game-card"));
  const search = document.getElementById("gameSearch");
  const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
  const randomButton = document.getElementById("randomGame");
  const countLabel = document.querySelector(".section-heading .section-note");
  const categoryById = {
    "neon-drive": "action",
    chess: "classic",
    snake: "action",
    "2048": "puzzle",
    memory: "puzzle",
    "mini-reflex": "action",
    "mini-target": "action",
    "mini-tictac": "classic",
    "mini-rps": "classic",
    "mini-math": "puzzle",
    "mini-color": "puzzle",
    "mini-sequence": "puzzle",
    "mini-mines": "puzzle",
    "mini-highlow": "classic",
    "mini-odd": "puzzle",
    "mini-word": "puzzle",
    "mini-typing": "puzzle",
    "mini-coin": "classic",
    "mini-quiz": "puzzle",
    "mini-balloon": "action",
    "mini-guess": "puzzle",
    "mini-pattern": "puzzle",
    "mini-count": "puzzle",
    "mini-truefalse": "puzzle",
    "mini-tenseconds": "action"
  };
  let activeCategory = "all";

  function getCardId(card) {
    const url = new URL(card.querySelector(".play-btn").href, location.href);
    if (url.pathname.endsWith("/mini-games.html")) {
      return "mini-" + (url.searchParams.get("game") || "reflex");
    }
    return url.pathname.split("/").pop().replace(/\.html$/i, "");
  }

  cards.forEach(card => {
    const id = getCardId(card);
    card.dataset.gameId = id;
    card.dataset.category = categoryById[id] || "puzzle";
  });

  function applyFilters() {
    const query = search.value.trim().toLocaleLowerCase();
    let visible = 0;
    cards.forEach(card => {
      const title = card.querySelector("h3").textContent.toLocaleLowerCase();
      const matchesCategory = activeCategory === "all" || card.dataset.category === activeCategory;
      const matchesSearch = !query || title.includes(query);
      card.hidden = !(matchesCategory && matchesSearch);
      if (!card.hidden) visible += 1;
    });
    if (countLabel) countLabel.textContent = visible + (visible === 1 ? " game" : " games");
  }

  function renderActivity(container, records, emptyText, getHref) {
    container.replaceChildren();
    if (!records.length) {
      const empty = document.createElement("p");
      empty.className = "dashboard-empty";
      empty.textContent = emptyText;
      container.appendChild(empty);
      return;
    }
    records.forEach(record => {
      const link = document.createElement("a");
      link.className = "activity-item";
      link.href = getHref(record.id);
      const title = document.createElement("span");
      title.textContent = record.title;
      const score = document.createElement("strong");
      score.textContent = record.best ? "BEST " + Math.floor(record.best) : "PLAY";
      link.append(title, score);
      container.appendChild(link);
    });
  }

  function gameHref(id) {
    return id.indexOf("mini-") === 0
      ? "games/mini-games.html?game=" + encodeURIComponent(id.slice(5))
      : "games/" + encodeURIComponent(id) + ".html";
  }

  function updateProfilePanel() {
    const profile = ArcadeCore.getProfile();
    const name = document.getElementById("playerName");
    const avatar = document.getElementById("playerAvatar");
    const topCta = document.getElementById("topCta");
    name.textContent = profile.name;
    avatar.textContent = profile.avatar;
    avatar.style.setProperty("--profile-color", profile.color);
    topCta.textContent = profile.name;
    renderActivity(
      document.getElementById("recentGames"),
      ArcadeCore.getRecentGames(4),
      "No games played yet.",
      gameHref
    );
    renderActivity(
      document.getElementById("highScores"),
      ArcadeCore.getHighScores(4),
      "Play a game to set a best score.",
      gameHref
    );
  }

  search.addEventListener("input", applyFilters);
  filterButtons.forEach(button => button.addEventListener("click", () => {
    activeCategory = button.dataset.filter;
    filterButtons.forEach(item => {
      const selected = item === button;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    applyFilters();
  }));
  randomButton.addEventListener("click", () => {
    const available = cards.filter(card => !card.hidden);
    if (!available.length) return;
    const card = available[Math.floor(Math.random() * available.length)];
    location.href = card.querySelector(".play-btn").href;
  });

  updateProfilePanel();
  window.addEventListener("arcadeprofilechange", updateProfilePanel);
  window.addEventListener("storage", event => {
    if (["flashArcadeProfiles", "flashArcadeActiveProfile", "flashArcadeStats"].includes(event.key)) {
      updateProfilePanel();
    }
  });
  document.addEventListener("arcadescorechange", updateProfilePanel);
})();
