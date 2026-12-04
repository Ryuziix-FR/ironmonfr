/* ============================================================
   IronmonFR — logique du site (règles, panthéon, soumission, modération)
   ============================================================ */

(function () {
  "use strict";

  const cfg = window.SITE_CONFIG || {};
  const CONFIGURED = Boolean(
    cfg.supabaseUrl &&
    cfg.supabaseAnonKey &&
    cfg.supabaseUrl.startsWith("https://") &&
    !cfg.supabaseUrl.includes("VOTRE") &&
    !cfg.supabaseAnonKey.includes("VOTRE")
  );

  /* ---------- Sécurité / texte ---------- */

  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));

  const normalize = (value) =>
    String(value == null ? "" : value)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[\s.\-'’:]/g, "");

  const escapeHref = (url) => (/^https?:\/\//i.test(url || "") ? esc(url) : "");

  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(String(value).slice(0, 10) + "T12:00:00");
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  };

  /* ---------- Pokémon : noms, sprites ---------- */

  const pokemon = window.POKEMON_NAMES || { fr: [], en: [] };
  const pokemonIds = new Map();
  pokemon.fr.forEach(([name, id]) => pokemonIds.set(normalize(name), id));
  pokemon.en.forEach(([name, id]) => {
    const key = normalize(name);
    if (!pokemonIds.has(key)) pokemonIds.set(key, id);
  });
  const pokemonId = (name) => pokemonIds.get(normalize(name));
  const spriteUrl = (id) =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

  const BALL =
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<circle cx="32" cy="32" r="28" fill="#fff" stroke="#c3c9da" stroke-width="4"/>' +
        '<path d="M4 32a28 28 0 0 1 56 0Z" fill="#e7eaf2"/>' +
        '<rect x="4" y="29.5" width="56" height="5" fill="#c3c9da"/>' +
        '<circle cx="32" cy="32" r="8" fill="#fff" stroke="#c3c9da" stroke-width="4"/>' +
        "</svg>"
    );

  const BALL_ICON =
    '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
    '<circle cx="32" cy="32" r="26" stroke="currentColor" stroke-width="4"/>' +
    '<path d="M6 32a26 26 0 0 1 52 0Z" fill="currentColor" opacity=".14"/>' +
    '<path d="M6 32h52" stroke="currentColor" stroke-width="4"/>' +
    '<circle cx="32" cy="32" r="9" fill="#fff" stroke="currentColor" stroke-width="4"/>' +
    "</svg>";

  const ICON_EXTERNAL =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>' +
    '<polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';

  /* ---------- Versions ---------- */

  const VERSION_ORDER = ["HGSS", "Platine", "Émeraude", "Rouge Feu", "ROSA", "Noire 2"];
  const VERSION_SLUGS = {
    HGSS: "hgss",
    Platine: "platine",
    Émeraude: "emeraude",
    "Rouge Feu": "rougefeu",
    ROSA: "rosa",
    "Noire 2": "noire2",
  };
  const versionSlug = (version) => VERSION_SLUGS[version] || "autre";
  const versionClass = (version) => "v-" + versionSlug(version);

  /* ---------- Modes (niveaux de difficulté) ---------- */

  const MODES = { standard: "Standard", ultimate: "Ultimate", kaizo: "Kaizo" };
  const isMode = (value) => Object.prototype.hasOwnProperty.call(MODES, value);
  // Mode absent ou inconnu (fiches envoyées avant l'ajout du mode) : Kaizo.
  const modeSlug = (value) => {
    const key = String(value == null ? "" : value).trim().toLowerCase();
    return isMode(key) ? key : "kaizo";
  };
  const modeLabel = (value) => MODES[modeSlug(value)];

  const STATUS_LABELS = { pending: "En attente", approved: "Publiée", rejected: "Refusée" };

  const getClient = () => {
    if (!CONFIGURED || !window.supabase || !window.supabase.createClient) return null;
    return window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  };

  /* ---------- Rendu d'une fiche ---------- */

  function winCardHtml(win, options) {
    options = options || {};
    const mon = win.pokemon && typeof win.pokemon === "object" ? win.pokemon : {};
    const species = String(mon.species || "Pokémon inconnu");
    const level = Number(mon.level);
    const hasLevel = Number.isFinite(level) && level > 0 && level <= 100;
    const id = pokemonId(species);
    const sprite = id ? spriteUrl(id) : BALL;
    const mode = modeSlug(win.mode);

    const chips = [mon.nature, mon.ability, mon.item]
      .filter(Boolean)
      .map((value) => `<span class="chip">${esc(value)}</span>`)
      .join("");

    const moves = Array.isArray(mon.moves)
      ? mon.moves.filter((move) => typeof move === "string" && move.trim()).slice(0, 4)
      : [];
    const movesHtml = moves.length
      ? `<div class="moves">${moves.map((move) => `<span class="move">${esc(move)}</span>`).join("")}</div>`
      : "";

    const ivs = typeof mon.ivs === "string" && mon.ivs.trim()
      ? `<p class="mon-ivs">${esc(mon.ivs)}</p>`
      : "";

    const meta = [];
    if (win.attempts !== null && win.attempts !== undefined && win.attempts !== "") {
      const attempts = Number(win.attempts);
      if (Number.isFinite(attempts) && attempts >= 0) {
        meta.push(`${attempts} tentative${attempts > 1 ? "s" : ""}`);
      }
    }
    if (win.playtime) meta.push(esc(win.playtime));

    const proof = escapeHref(win.proof_url);
    const proofHtml = proof
      ? `<a class="win-proof" href="${proof}" target="_blank" rel="noopener noreferrer">Voir la preuve ${ICON_EXTERNAL}</a>`
      : "";

    const quote = win.message
      ? `<blockquote class="win-quote">${esc(win.message)}</blockquote>`
      : "";

    const statusBadge = options.showStatus && win.status
      ? `<span class="status-badge status-${esc(win.status)}">${esc(STATUS_LABELS[win.status] || win.status)}</span>`
      : "";

    const actions = options.admin ? adminActionsHtml(win) : "";

    return (
      `<article class="win-card" data-version="${esc(versionSlug(win.version))}" data-mode="${esc(mode)}" data-id="${esc(win.id)}">` +
      '<header class="win-head">' +
      '<div class="win-head-left">' +
      `<span class="version-badge ${versionClass(win.version)}">${esc(win.version)} · ${esc(MODES[mode])}</span>` +
      statusBadge +
      "</div>" +
      `<span class="win-date">${esc(formatDate(win.won_on))}</span>` +
      "</header>" +
      '<div class="win-player">' +
      `<h3>${esc(win.pseudo)}</h3>` +
      (meta.length ? `<span class="win-meta">${meta.join(" · ")}</span>` : "") +
      "</div>" +
      '<div class="mon-panel">' +
      '<div class="mon-top">' +
      `<img class="mon-sprite" src="${sprite}" alt="Sprite de ${esc(species)}" loading="lazy" width="76" height="76">` +
      '<div class="mon-id">' +
      `<div class="mon-name">${esc(species)}${hasLevel ? `<span class="mon-level">Niv. ${level}</span>` : ""}</div>` +
      (chips ? `<div class="chips">${chips}</div>` : "") +
      "</div></div>" +
      movesHtml +
      ivs +
      "</div>" +
      quote +
      proofHtml +
      actions +
      "</article>"
    );
  }

  function adminActionsHtml(win) {
    const id = esc(win.id);
    const buttons = [];
    if (win.status === "pending") {
      buttons.push(`<button type="button" class="btn btn-sm btn-approve" data-action="approve" data-id="${id}">Publier</button>`);
      buttons.push(`<button type="button" class="btn btn-sm btn-reject" data-action="reject" data-id="${id}">Refuser</button>`);
    } else if (win.status === "approved") {
      buttons.push(`<button type="button" class="btn btn-sm btn-neutral" data-action="unpublish" data-id="${id}">Dépublier</button>`);
      buttons.push(`<button type="button" class="btn btn-sm btn-reject" data-action="reject" data-id="${id}">Refuser</button>`);
    } else {
      buttons.push(`<button type="button" class="btn btn-sm btn-neutral" data-action="pending" data-id="${id}">Remettre en attente</button>`);
      buttons.push(`<button type="button" class="btn btn-sm btn-approve" data-action="approve" data-id="${id}">Publier</button>`);
    }
    buttons.push(`<button type="button" class="btn btn-sm btn-danger" data-action="delete" data-id="${id}">Supprimer</button>`);
    return `<div class="admin-actions">${buttons.join("")}</div>`;
  }

  function hookSprites(root) {
    root.querySelectorAll("img.mon-sprite").forEach((img) => {
      img.addEventListener("error", () => { img.src = BALL; }, { once: true });
    });
  }

  /* ---------- Règles : onglets des modes (accueil) ---------- */

  // Sans JavaScript, les trois règlements restent affichés l'un sous l'autre,
  // chacun avec son titre. Le script les transforme en onglets.
  function initRulesTabs() {
    const tablist = document.getElementById("rules-tabs");
    if (!tablist) return;

    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
    if (!tabs.length || panels.includes(null)) return;

    panels.forEach((panel, index) => {
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tabs[index].id);
      panel.tabIndex = 0;
      panel.querySelectorAll(".rules-panel-title").forEach((title) => { title.hidden = true; });
    });

    const select = (index, moveFocus) => {
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
        tab.classList.toggle("active", selected);
        panels[i].hidden = !selected;
      });
      if (moveFocus) tabs[index].focus();
    };

    tablist.addEventListener("click", (event) => {
      const tab = event.target.closest('[role="tab"]');
      if (tab) select(tabs.indexOf(tab), false);
    });

    // Clavier : flèches gauche/droite (en boucle), Début et Fin.
    tablist.addEventListener("keydown", (event) => {
      const current = tabs.indexOf(event.target);
      if (current === -1) return;
      const last = tabs.length - 1;
      let next;
      if (event.key === "ArrowRight") next = current === last ? 0 : current + 1;
      else if (event.key === "ArrowLeft") next = current === 0 ? last : current - 1;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = last;
      else return;
      event.preventDefault();
      select(next, true);
    });

    const initial = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    select(Math.max(initial, 0), false);
    tablist.hidden = false;
  }

  /* ---------- Panthéon ---------- */

  const DEMO_WINS = [
    {
      id: "demo-1",
      pseudo: "DresseurExemple",
      version: "HGSS",
      mode: "ultimate",
      won_on: "2026-11-18",
      attempts: 12,
      playtime: "64 h",
      pokemon: {
        species: "Carchacrok",
        level: 78,
        nature: "Rigide",
        ability: "Peau Dure",
        item: "Orbe Vie",
        moves: ["Séisme", "Lame de Roc", "Crocs Feu", "Danse Draco"],
        ivs: "IVs 31/31/31/30/31/29\nPV 289 · Atq 296 · Déf 235 · Vit 255",
      },
      message: "Une run de folie. Carchacrok a tout emporté face à la Ligue, avec 3 PV à la fin du dernier combat.",
      proof_url: "https://example.com/vod",
    },
    {
      id: "demo-2",
      pseudo: "ChampionDemo",
      version: "Platine",
      mode: "kaizo",
      won_on: "2026-11-02",
      attempts: 31,
      playtime: "110 h",
      pokemon: {
        species: "Luxray",
        level: 74,
        nature: "Jovial",
        ability: "Intimidation",
        item: "Baie Sitrus",
        moves: ["Éclair", "Mâchouille", "Écras'Face", "Crocs Éclair"],
        ivs: "IVs 27/31/24/18/26/31",
      },
      message: "",
      proof_url: "https://example.com/vod",
    },
    {
      id: "demo-3",
      pseudo: "TestDemo",
      version: "Émeraude",
      mode: "standard",
      won_on: "2026-10-21",
      attempts: 8,
      playtime: "38 h",
      pokemon: {
        species: "Chapignon",
        level: 69,
        nature: "Rigide",
        ability: "Poison Heal",
        item: "Orbe Toxique",
        moves: ["Spore", "Canon Graine", "Casse-Brique", "Pied Voltige"],
        ivs: "IVs 31/30/28/22/31/30",
      },
      message: "Le combo Spore + Orbe Toxique a tout changé. Run mémorable.",
      proof_url: "https://example.com/vod",
    },
  ];

  async function initPantheon() {
    const grid = document.getElementById("pantheon-grid");
    if (!grid) return;

    if (new URLSearchParams(window.location.search).has("demo")) {
      document.getElementById("demo-banner").hidden = false;
      renderWins(DEMO_WINS);
      renderFilters(DEMO_WINS);
      setupFilters();
      return;
    }

    if (!CONFIGURED) { showPantheonState("setup"); return; }
    const sb = getClient();
    if (!sb) { showPantheonState("error"); return; }

    try {
      const { data, error } = await sb
        .from("victories")
        .select("*")
        .order("won_on", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;

      const wins = (data || []).filter((win) => win && win.status === "approved");
      if (!wins.length) { showPantheonState("empty"); return; }

      renderWins(wins);
      renderFilters(wins);
      setupFilters();
    } catch (error) {
      console.error("Panthéon :", error);
      showPantheonState("error");
    }
  }

  function renderWins(wins) {
    const grid = document.getElementById("pantheon-grid");
    grid.innerHTML = wins.map((win) => winCardHtml(win)).join("");
    hookSprites(grid);
  }

  function renderFilters(wins) {
    const modeLabels = [["all", "Tous les modes", wins.length]];
    Object.keys(MODES).forEach((mode) => {
      const count = wins.filter((win) => modeSlug(win.mode) === mode).length;
      modeLabels.push([mode, MODES[mode], count]);
    });
    renderFilterRow("pantheon-mode-filters", modeLabels);

    const labels = [["all", "Toutes les versions", wins.length]];
    VERSION_ORDER.forEach((version) => {
      const count = wins.filter((win) => win.version === version).length;
      if (count > 0) labels.push([versionSlug(version), version, count]);
    });
    const others = wins.filter((win) => !VERSION_ORDER.includes(win.version)).length;
    if (others > 0) labels.push(["autre", "Autres", others]);
    renderFilterRow("pantheon-filters", labels);
  }

  function renderFilterRow(id, labels) {
    const filters = document.getElementById(id);
    if (!filters) return;

    filters.innerHTML = labels
      .map(([slug, label, count], index) =>
        `<button type="button" class="filter${index === 0 ? " active" : ""}" data-filter="${slug}" aria-pressed="${index === 0}">` +
        `${esc(label)} · ${count}</button>`
      )
      .join("");
    filters.hidden = false;
  }

  // Les deux rangées se combinent : une fiche s'affiche si elle correspond
  // au mode choisi ET à la version choisie.
  function setupFilters() {
    const active = { mode: "all", version: "all" };
    const rows = { mode: "pantheon-mode-filters", version: "pantheon-filters" };

    const applyFilters = () => {
      let visible = 0;
      document.querySelectorAll("#pantheon-grid .win-card").forEach((card) => {
        const show =
          (active.mode === "all" || card.dataset.mode === active.mode) &&
          (active.version === "all" || card.dataset.version === active.version);
        card.hidden = !show;
        if (show) visible += 1;
      });

      const empty = document.getElementById("filter-empty");
      if (empty) empty.hidden = visible > 0;
    };

    Object.keys(rows).forEach((key) => {
      const filters = document.getElementById(rows[key]);
      if (!filters) return;

      filters.addEventListener("click", (event) => {
        const button = event.target.closest(".filter");
        if (!button) return;

        filters.querySelectorAll(".filter").forEach((other) => {
          other.classList.toggle("active", other === button);
          other.setAttribute("aria-pressed", String(other === button));
        });

        active[key] = button.dataset.filter;
        applyFilters();
      });
    });
  }

  function showPantheonState(kind) {
    const grid = document.getElementById("pantheon-grid");
    if (!grid) return;

    const states = {
      setup: {
        title: "Panthéon bientôt en ligne",
        text: "La base de données du panthéon est en cours de préparation. Rejoins le Discord pour suivre son ouverture.",
        action: `<a class="btn btn-primary" href="${esc(cfg.discordInvite || "#")}" target="_blank" rel="noopener">Rejoindre le Discord</a>`,
      },
      error: {
        title: "Chargement impossible",
        text: "Le panthéon n'a pas pu être chargé. Vérifie ta connexion puis réessaie.",
        action: '<button class="btn btn-ghost" type="button" data-retry>Réessayer</button>',
      },
      empty: {
        title: "Le panthéon attend son premier champion",
        text: "Aucune victoire publiée pour l'instant. Ton run est terminé ? Ta place est libre.",
        action: '<a class="btn btn-primary" href="soumettre.html">Soumettre ma victoire</a>',
      },
    };
    const state = states[kind] || states.error;

    grid.innerHTML =
      '<div class="pantheon-state">' +
      `<div class="state-icon">${BALL_ICON}</div>` +
      `<h3>${state.title}</h3><p>${state.text}</p>${state.action}` +
      "</div>";

    const retry = grid.querySelector("[data-retry]");
    if (retry) retry.addEventListener("click", () => window.location.reload());
  }

  /* ---------- Soumission ---------- */

  function initSubmit() {
    const form = document.getElementById("submit-form");
    if (!form) return;

    const $ = (id) => document.getElementById(id);
    const mode = $("mode");
    const version = $("version");
    const versionOther = $("version-other");
    const otherWrap = $("version-other-wrap");

    const toggleOther = () => {
      const isOther = version.value === "Autre";
      otherWrap.hidden = !isOther;
      versionOther.required = isOther;
      if (!isOther) versionOther.value = "";
    };
    version.addEventListener("change", toggleOther);
    toggleOther();

    const dateInput = $("won_on");
    const now = new Date();
    dateInput.max =
      now.getFullYear() + "-" +
      String(now.getMonth() + 1).padStart(2, "0") + "-" +
      String(now.getDate()).padStart(2, "0");

    const datalist = $("pokemon-list");
    const frag = document.createDocumentFragment();
    pokemon.fr.forEach(([name]) => {
      const option = document.createElement("option");
      option.value = name;
      frag.appendChild(option);
    });
    datalist.appendChild(frag);

    const updatePreview = () => {
      const speciesValue = $("species").value.trim();
      const id = speciesValue ? pokemonId(speciesValue) : undefined;

      const sprite = $("preview-sprite");
      sprite.src = id ? spriteUrl(id) : BALL;
      sprite.alt = speciesValue ? "Sprite de " + speciesValue : "Poké Ball";

      $("preview-name").textContent = speciesValue || "Nom du Pokémon";
      const levelValue = $("level").value.trim();
      $("preview-level").textContent = levelValue ? "Niv. " + levelValue : "Niv. —";

      const chips = ["nature", "ability", "item"]
        .map((field) => $(field).value.trim())
        .filter(Boolean);
      $("preview-chips").innerHTML = chips.length
        ? chips.map((value) => `<span class="chip">${esc(value)}</span>`).join("")
        : '<span class="chip muted-chip">Nature · Talent · Objet</span>';

      const moves = ["move1", "move2", "move3", "move4"]
        .map((field) => $(field).value.trim())
        .filter(Boolean);
      $("preview-moves").innerHTML = moves.length
        ? moves.map((value) => `<span class="move">${esc(value)}</span>`).join("")
        : '<span class="move muted-chip">Attaques</span>';

      $("preview-warning").hidden = !(speciesValue !== "" && !id);
    };
    form.addEventListener("input", updatePreview);
    updatePreview();

    if (!CONFIGURED) {
      $("config-notice").hidden = false;
      $("submit-btn").disabled = true;
      $("submit-btn").title = "Formulaire en cours de configuration";
    }

    const showError = (message) => {
      $("form-error-text").textContent = message;
      $("form-error").hidden = false;
      $("form-error").scrollIntoView({ behavior: "smooth", block: "center" });
    };

    const showSuccess = () => {
      $("form-layout").hidden = true;
      const success = $("submit-success");
      success.hidden = false;
      success.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      $("form-error").hidden = true;
      if (!form.reportValidity()) return;
      if (!CONFIGURED) return;

      // Champ piège invisible : rempli = robot.
      if (form.website.value.trim() !== "") { showSuccess(); return; }

      const modeValue = mode ? mode.value : "";
      if (!isMode(modeValue)) { showError("Choisis un mode : Standard, Ultimate ou Kaizo."); return; }

      const sb = getClient();
      if (!sb) { showError("Le service est momentanément indisponible. Réessaie plus tard."); return; }

      const versionValue = version.value === "Autre" ? versionOther.value.trim() : version.value;
      const attemptsRaw = $("attempts").value.trim();
      const payload = {
        pseudo: $("pseudo").value.trim(),
        mode: modeValue,
        version: versionValue,
        won_on: $("won_on").value,
        pokemon: {
          species: $("species").value.trim(),
          level: Number($("level").value),
          ability: $("ability").value.trim(),
          nature: $("nature").value.trim(),
          item: $("item").value.trim(),
          moves: ["move1", "move2", "move3", "move4"]
            .map((id) => $(id).value.trim())
            .filter(Boolean),
          ivs: $("ivs").value.trim(),
        },
        proof_url: $("proof_url").value.trim(),
        message: $("message").value.trim() || null,
        attempts: attemptsRaw === "" ? null : Number(attemptsRaw),
        playtime: $("playtime").value.trim() || null,
      };

      const button = $("submit-btn");
      const label = button.textContent;
      button.disabled = true;
      button.textContent = "Envoi en cours…";

      try {
        const { error } = await sb.from("victories").insert(payload);
        if (error) throw error;
        showSuccess();
      } catch (error) {
        console.error("Soumission :", error);
        showError("L'envoi a échoué. Vérifie ta connexion et réessaie dans quelques instants.");
        button.disabled = false;
        button.textContent = label;
      }
    });
  }

  /* ---------- Administration ---------- */

  function initAdmin() {
    const loginCard = document.getElementById("login-card");
    const panel = document.getElementById("admin-panel");
    if (!loginCard || !panel) return;

    const $ = (id) => document.getElementById(id);

    if (!CONFIGURED) {
      loginCard.hidden = true;
      $("admin-setup").hidden = false;
      return;
    }

    const sb = getClient();
    if (!sb) {
      loginCard.hidden = true;
      $("admin-setup").hidden = false;
      return;
    }

    const list = $("admin-list");
    const tabButtons = Array.from(document.querySelectorAll("[data-admin-filter]"));
    let wins = [];
    let currentFilter = "pending";

    sb.auth.getSession().then(({ data }) => {
      if (data && data.session) showPanel(data.session);
    });

    $("login-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      $("login-error").hidden = true;
      const button = event.target.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const { data, error } = await sb.auth.signInWithPassword({
          email: $("login-email").value.trim(),
          password: $("login-password").value,
        });
        if (error) throw error;
        event.target.reset();
        showPanel(data.session);
      } catch (error) {
        console.error("Connexion :", error);
        $("login-error").hidden = false;
      } finally {
        button.disabled = false;
      }
    });

    async function showPanel(session) {
      loginCard.hidden = true;
      panel.hidden = false;
      $("admin-email").textContent = session && session.user ? session.user.email : "";
      await loadWins();
    }

    async function loadWins() {
      list.innerHTML = '<p class="admin-empty">Chargement des soumissions…</p>';
      const { data, error } = await sb
        .from("victories")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        console.error("Admin :", error);
        list.innerHTML = '<p class="admin-empty">Impossible de charger les soumissions. Réessaie.</p>';
        return;
      }
      wins = data || [];
      renderAdmin();
    }

    function renderAdmin() {
      const counts = { all: wins.length, pending: 0, approved: 0, rejected: 0 };
      wins.forEach((win) => {
        if (counts[win.status] !== undefined) counts[win.status] += 1;
      });
      tabButtons.forEach((button) => {
        const key = button.dataset.adminFilter;
        button.textContent = button.dataset.label + " (" + (counts[key] || 0) + ")";
      });

      const filtered = currentFilter === "all"
        ? wins
        : wins.filter((win) => win.status === currentFilter);

      const emptyLabels = { all: "toutes", pending: "en attente", approved: "publiée", rejected: "refusée" };
      list.innerHTML = filtered.length
        ? filtered.map((win) => winCardHtml(win, { admin: true, showStatus: true })).join("")
        : `<p class="admin-empty">Aucune soumission « ${emptyLabels[currentFilter] || ""} ».</p>`;
      hookSprites(list);
    }

    tabButtons.forEach((button) => {
      button.addEventListener("click", () => {
        currentFilter = button.dataset.adminFilter;
        tabButtons.forEach((other) => other.classList.toggle("active", other === button));
        renderAdmin();
      });
    });

    list.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;

      const id = button.dataset.id;
      const action = button.dataset.action;
      if (!id) return;
      if (action === "delete" && !window.confirm("Supprimer définitivement cette soumission ?")) return;

      button.disabled = true;
      try {
        let result;
        if (action === "delete") {
          result = await sb.from("victories").delete().eq("id", id);
        } else {
          const status = action === "approve" ? "approved" : action === "reject" ? "rejected" : "pending";
          result = await sb.from("victories").update({ status }).eq("id", id);
        }
        if (result.error) throw result.error;
        await loadWins();
      } catch (error) {
        console.error("Modération :", error);
        window.alert("Action impossible : " + (error.message || "erreur inconnue"));
        button.disabled = false;
      }
    });

    $("admin-refresh").addEventListener("click", loadWins);
    $("admin-logout").addEventListener("click", async () => {
      await sb.auth.signOut();
      window.location.reload();
    });
  }

  /* ---------- Auto-test (?selftest) ---------- */

  function runSelfTest() {
    const checks = [
      ["esc", esc('<b>&"') === "&lt;b&gt;&amp;&quot;"],
      ["normalize accents", normalize("Évoli") === "evoli"],
      ["normalize espaces", normalize("M. Mime") === "mmime"],
      ["pokemonId FR", pokemonId("Carchacrok") === 445],
      ["pokemonId accent", pokemonId("Évoli") === 133],
      ["pokemonId EN", pokemonId("Pikachu") === 25],
      ["sprite", spriteUrl(25).endsWith("/25.png")],
      ["versionSlug", versionSlug("Émeraude") === "emeraude"],
      ["versionSlug autre", versionSlug("Inconnue") === "autre"],
      ["formatDate", formatDate("2026-11-18").includes("2026")],
      ["escapeHref ok", escapeHref("https://example.com") === "https://example.com"],
      ["escapeHref bloque javascript", escapeHref("javascript:alert(1)") === ""],
      ["modeLabel", modeLabel("ultimate") === "Ultimate"],
      ["modeSlug vide → kaizo", modeSlug(undefined) === "kaizo" && modeSlug("") === "kaizo"],
      ["modeSlug inconnu → kaizo", modeSlug("xyz") === "kaizo" && modeSlug("constructor") === "kaizo"],
      ["modeSlug majuscules", modeSlug(" Standard ") === "standard"],
      ["isMode strict", isMode("kaizo") && !isMode("Kaizo") && !isMode("toString")],
    ];
    const failed = checks.filter(([, ok]) => !ok);
    console.table(checks.map(([name, ok]) => ({ test: name, ok })));
    if (failed.length) {
      console.error("Auto-test : " + failed.length + " échec(s)");
    } else {
      console.log("Auto-test : tout est OK (" + checks.length + " vérifications)");
    }
  }

  /* ---------- Démarrage ---------- */

  document.addEventListener("DOMContentLoaded", () => {
    const header = document.querySelector(".site-header");
    if (header) {
      const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    document.querySelectorAll("[data-discord]").forEach((link) => {
      link.href = cfg.discordInvite || "#";
      if (cfg.discordInvite && !cfg.discordInvite.includes("VOTRE")) {
        link.target = "_blank";
        link.rel = "noopener";
      }
    });

    initRulesTabs();
    initPantheon();
    initSubmit();
    initAdmin();

    if (new URLSearchParams(window.location.search).has("selftest")) runSelfTest();
  });
})();
