(() => {
  const DATA = window.NOVENA_DATA;
  const audio = window.novenaAudio;
  const STORAGE_KEY = "novena_colombiana_state_v2";

  const AVATAR_COLORS = [
    "#b83c32",
    "#2c6e58",
    "#b87e22",
    "#476a8a",
    "#8e4b3d",
    "#3a7d44",
    "#a85b2c",
    "#5d6d47"
  ];

  const INST_EMOJIS = {
    maraca: "🪇",
    pandereta: "🪘",
    cascabel: "🔔",
    guiro: "🎶"
  };

  function detectDefaultDay() {
    const now = new Date();
    if (now.getMonth() === 11 && now.getDate() >= 16 && now.getDate() <= 24) {
      return now.getDate() - 15;
    }
    return 1;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("novena_colombiana_state_v1");
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignorar
    }
    return {};
  }

  const persisted = loadState();

  const state = {
    day: Number(persisted.day) >= 1 && Number(persisted.day) <= 9 ? Number(persisted.day) : detectDefaultDay(),
    participants: Array.isArray(persisted.participants) ? persisted.participants : [],
    completedDays: Array.isArray(persisted.completedDays) ? persisted.completedDays : [],
    theme: persisted.theme === "dia" ? "dia" : "noche",
    fontScale: typeof persisted.fontScale === "number" ? persisted.fontScale : 1,
    soundEnabled: persisted.soundEnabled !== false,
    remoteSfxEnabled: persisted.remoteSfxEnabled !== false,
    handoffEnabled: persisted.handoffEnabled !== false,
    wakeLockEnabled: persisted.wakeLockEnabled !== false,
    myLiveName: typeof persisted.myLiveName === "string" ? persisted.myLiveName : "",
    homeMode: "local", // local | live
    // Sesión
    view: "home", // home | lobby | handoff | reader | finish
    stepIndex: 0,
    gozoIndex: -1,
    gozoViewMode: "single",
    songIndex: 0,
    turnCursor: 0,
    pendingTarget: null,
    beadStates: {},
    lastNotifiedTurnKey: ""
  };

  let wakeLockRef = null;
  let toastTimer = null;
  const $ = (id) => document.getElementById(id);

  const views = {
    home: $("view-home"),
    lobby: $("view-lobby"),
    handoff: $("view-handoff"),
    reader: $("view-reader"),
    finish: $("view-finish")
  };

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          day: state.day,
          participants: state.participants,
          completedDays: state.completedDays,
          theme: state.theme,
          fontScale: state.fontScale,
          soundEnabled: state.soundEnabled,
          remoteSfxEnabled: state.remoteSfxEnabled,
          handoffEnabled: state.handoffEnabled,
          wakeLockEnabled: state.wakeLockEnabled,
          myLiveName: state.myLiveName
        })
      );
    } catch {
      // Ignorar
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function avatarColorFor(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) % AVATAR_COLORS.length;
    }
    return AVATAR_COLORS[hash];
  }

  function getSteps() {
    const dayObj = DATA.days[state.day - 1];
    return [
      { id: "oracion-todos", short: "Oración inicial", title: "Oración para todos los días", type: "prayer", data: DATA.prayers.todosLosDias },
      { id: "oracion-virgen", short: "A la Virgen", title: "Oración a la Santísima Virgen", type: "prayer", data: DATA.prayers.virgen },
      { id: "oracion-san-jose", short: "A San José", title: "Oración a San José", type: "prayer", data: DATA.prayers.sanJose },
      { id: "consideracion", short: dayObj.title, title: `Consideración · ${dayObj.title}`, type: "day", data: dayObj },
      { id: "gozos", short: "Gozos", title: "Gozos", type: "gozos", data: DATA.gozos },
      { id: "oracion-nino-jesus", short: "Al Niño Jesús", title: "Oración al Niño Jesús", type: "prayer", data: DATA.prayers.ninoJesus },
      { id: "villancicos", short: "Villancicos", title: "Villancicos", type: "villancicos", data: DATA.villancicos }
    ];
  }

  // ===== SALA EN VIVO (TIPO QUIZIZZ) =====
  const liveRoom = new window.NovenaLiveRoom({
    onStatus: (info) => handleLiveStatus(info),
    onMembers: (members, event) => handleLiveMembers(members, event),
    onStateSync: (remoteState) => applyRemoteState(remoteState),
    onReaction: (payload, isLocal) => handleReaction(payload, isLocal),
    onGuestAction: (evt) => handleGuestAction(evt),
    onHostLeft: () => {
      showToast("El anfitrión cerró la sala");
      setView("home");
      renderHome();
      updateLiveChrome();
    }
  });

  function isLive() {
    return liveRoom.isActive();
  }

  function isHost() {
    return liveRoom.isHost();
  }

  function currentMembersList() {
    return isLive() ? liveRoom.members : state.participants.map((name, i) => ({ id: `local-${i}`, name, isHost: i === 0 }));
  }

  function currentReaderObj() {
    const list = currentMembersList();
    if (!list.length) return null;
    const idx = ((state.turnCursor % list.length) + list.length) % list.length;
    return list[idx];
  }

  function isMyTurn() {
    if (!isLive()) return false;
    const r = currentReaderObj();
    return Boolean(r && r.id === liveRoom.myId);
  }

  function canControlNavigation() {
    if (!isLive()) return true;
    if (isHost()) return true;
    return Boolean(liveRoom.anyoneCanAdvance || isMyTurn());
  }

  function buildSyncPayload() {
    return {
      view: state.view === "lobby" ? "lobby" : state.view === "finish" ? "finish" : "reader",
      day: state.day,
      stepIndex: state.stepIndex,
      gozoIndex: state.gozoIndex,
      gozoViewMode: state.gozoViewMode,
      songIndex: state.songIndex,
      turnCursor: state.turnCursor,
      beadStates: state.beadStates
    };
  }

  function broadcastIfHost(burstRetry = false) {
    if (isHost() && liveRoom.code) {
      liveRoom.syncState(buildSyncPayload(), { burstRetry });
    }
  }

  function handleLiveStatus({ status, message }) {
    const errEl = $("live-home-error");
    const statusEl = $("lobby-status");

    if (status === "error") {
      if (state.view === "home") {
        errEl.textContent = message;
        errEl.hidden = false;
      } else {
        showToast(message || "Error de conexión");
      }
      if (statusEl) statusEl.textContent = message || "Sin conexión";
    } else if (status === "connecting" || status === "reconnecting") {
      errEl.hidden = true;
      if (statusEl) statusEl.textContent = message || "Reconectando…";
    } else if (status === "connected") {
      errEl.hidden = true;
      if (statusEl) statusEl.textContent = `● ${message || "Conectado"}`;
      if (state.view === "home") {
        renderLobby();
        setView("lobby");
      }
    }
    updateLiveChrome();
  }

  function handleLiveMembers(members, event = {}) {
    if (event.joined) {
      audio.playJoinChime();
      showToast(`${event.joined} se unió a la sala`);
      if (isHost()) {
        broadcastIfHost();
      }
    } else if (event.left) {
      showToast(`${event.left} salió de la sala`);
      if (isHost() && members.length > 0 && state.turnCursor >= members.length) {
        state.turnCursor = 0;
        broadcastIfHost();
      }
    }
    if (state.view === "lobby") renderLobby();
    if (state.view === "reader") renderReader();
    updateLiveChrome();
  }

  function applyRemoteState(remote) {
    if (!remote) return;
    const prevKey = `${state.stepIndex}-${state.gozoIndex}-${state.turnCursor}-${state.view}`;
    state.day = Number(remote.day) || state.day;
    state.stepIndex = Number(remote.stepIndex) || 0;
    state.gozoIndex = typeof remote.gozoIndex === "number" ? remote.gozoIndex : -1;
    state.gozoViewMode = remote.gozoViewMode === "all" ? "all" : "single";
    state.songIndex = Number(remote.songIndex) || 0;
    state.turnCursor = Number(remote.turnCursor) || 0;
    state.beadStates = remote.beadStates || {};

    const nextKey = `${state.stepIndex}-${state.gozoIndex}-${state.turnCursor}-${remote.view}`;

    if (remote.view === "lobby") {
      renderLobby();
      if (state.view !== "lobby") setView("lobby");
    } else if (remote.view === "finish") {
      if (state.view !== "finish") finishNovena(false);
    } else {
      renderReader();
      if (state.view !== "reader") setView("reader");
      if (prevKey !== nextKey) {
        disarmNextButton();
        nextLockedUntil = Date.now() + 900;
      }
      updateProgressBar();

      // Si ahora le toca leer a este invitado, sonar campanita + vibración suave
      if (prevKey !== nextKey && isMyTurn() && getSteps()[state.stepIndex].type !== "villancicos") {
        const turnKey = `${state.stepIndex}-${state.gozoIndex}-${state.turnCursor}`;
        if (state.lastNotifiedTurnKey !== turnKey) {
          state.lastNotifiedTurnKey = turnKey;
          audio.playTurnBell();
          if (navigator.vibrate) {
            try { navigator.vibrate([110, 50, 110]); } catch {}
          }
        }
      }
    }
    updateLiveChrome();
  }

  function handleGuestAction({ fromId, action, payload }) {
    if (!isHost()) return;
    const readerObj = currentReaderObj();
    const isGuestTurn = Boolean(readerObj && readerObj.id === fromId);
    if (action === "next" && (liveRoom.anyoneCanAdvance || isGuestTurn)) {
      handleNext(true);
    } else if (action === "prev" && (liveRoom.anyoneCanAdvance || isGuestTurn)) {
      handlePrev(true);
    } else if (action === "bead") {
      const { prayerId, idx } = payload || {};
      if (prayerId && typeof idx === "number") {
        if (!state.beadStates[prayerId]) state.beadStates[prayerId] = [false, false, false];
        state.beadStates[prayerId][idx] = !state.beadStates[prayerId][idx];
        renderReader();
        broadcastIfHost();
      }
    } else if (action === "song") {
      if (typeof payload.songIndex === "number") {
        state.songIndex = payload.songIndex;
        renderReader();
        broadcastIfHost();
      }
    } else if (action === "gozoMode") {
      state.gozoViewMode = state.gozoViewMode === "all" ? "single" : "all";
      renderReader();
      updateProgressBar();
      broadcastIfHost();
    }
  }

  function handleReaction(payload, isLocal) {
    if (!payload) return;
    if (payload.kind === "inst") {
      const icon = INST_EMOJIS[payload.value] || "🎵";
      spawnFloatingBubble(`${escapeHtml(payload.name || "")} ${icon}`);
      if (!isLocal && state.remoteSfxEnabled) {
        audio.playInstrument(payload.value, true);
      }
    } else if (payload.kind === "emoji") {
      spawnFloatingBubble(`${escapeHtml(payload.name || "")} ${escapeHtml(payload.value || "✨")}`);
      if (!isLocal && state.remoteSfxEnabled) {
        audio.play("chimeTurn", { volume: 0.14, pitchJitter: 0.06, remote: true });
      }
    }
  }

  function spawnFloatingBubble(html) {
    const layer = $("floating-layer");
    if (!layer) return;
    const el = document.createElement("div");
    el.className = "float-bubble";
    const leftPct = 16 + Math.random() * 68;
    el.style.left = `${leftPct}%`;
    el.innerHTML = html;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  function updateLiveChrome() {
    const active = isLive();
    $("topbar-live-badge").hidden = !active;
    $("drawer-live-section").hidden = !active;
    $("reader-live-chip").hidden = !active;
    $("live-reactions-row").hidden = !active;
    $("btn-remote-sfx").hidden = !active;
    $("btn-remote-sfx").textContent = state.remoteSfxEnabled ? "Otros: ON" : "Otros: OFF";
    if (active) {
      $("reader-live-chip-text").textContent = `${liveRoom.code} · ${liveRoom.members.length}`;
    }
  }

  // ===== LOBBY =====
  function renderLobby() {
    $("lobby-role-label").textContent = isHost() ? "Eres el anfitrión · Sala abierta" : "Te uniste a la sala en vivo";
    $("lobby-code-display").textContent = liveRoom.code || "-----";
    $("lobby-day-pill").textContent = `Día ${state.day}`;
    $("lobby-count").textContent = String(liveRoom.members.length || 1);
    $("lobby-host-controls").hidden = !isHost();
    $("lobby-guest-waiting").hidden = isHost();
    $("toggle-anyone-advance").checked = liveRoom.anyoneCanAdvance;

    const ul = $("lobby-members");
    ul.innerHTML = "";
    liveRoom.members.forEach((m) => {
      const li = document.createElement("li");
      li.className = "lobby-member" + (m.id === liveRoom.myId ? " is-me" : "");
      const color = avatarColorFor(m.name);
      li.innerHTML = `
        <span class="person-avatar" style="background:${color}">${escapeHtml(m.name.charAt(0).toUpperCase())}</span>
        <span>${escapeHtml(m.name)}${m.id === liveRoom.myId ? " (tú)" : ""}</span>
        ${m.isHost ? `<span class="host-crown">Anfitrión</span>` : ""}
      `;
      ul.appendChild(li);
    });
  }

  function roomShareUrl() {
    const base = window.location.origin + window.location.pathname;
    return `${base}?sala=${encodeURIComponent(liveRoom.code)}`;
  }

  // ===== WAKE LOCK =====
  async function updateWakeLock() {
    const shouldHold = state.wakeLockEnabled && (state.view === "reader" || state.view === "handoff" || state.view === "lobby");
    if (shouldHold && "wakeLock" in navigator) {
      if (!wakeLockRef) {
        try {
          wakeLockRef = await navigator.wakeLock.request("screen");
          wakeLockRef.addEventListener("release", () => { wakeLockRef = null; });
        } catch {}
      }
    } else if (wakeLockRef) {
      try { await wakeLockRef.release(); } catch {}
      wakeLockRef = null;
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      updateWakeLock();
      liveRoom.resyncIfVisible();
    }
  });

  // ===== UI HELPERS =====
  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2400);
  }

  function applyThemeAndPrefs() {
    document.documentElement.setAttribute("data-theme", state.theme);
    document.documentElement.style.setProperty("--reader-scale", String(state.fontScale));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", state.theme === "dia" ? "#f8f0e1" : "#0b1e17");
    }
    audio.setEnabled(state.soundEnabled);
    $("icon-sun").hidden = state.theme === "dia";
    $("icon-moon").hidden = state.theme !== "dia";
    $("icon-sound-on").hidden = !state.soundEnabled;
    $("icon-sound-off").hidden = state.soundEnabled;
    $("toggle-handoff").checked = state.handoffEnabled;
    $("toggle-wakelock").checked = state.wakeLockEnabled;
    $("live-my-name").value = state.myLiveName;
    updateLiveChrome();
  }

  function setHomeMode(mode) {
    state.homeMode = mode;
    $("tab-mode-local").classList.toggle("active", mode === "local");
    $("tab-mode-live").classList.toggle("active", mode === "live");
    $("tab-mode-local").setAttribute("aria-selected", String(mode === "local"));
    $("tab-mode-live").setAttribute("aria-selected", String(mode === "live"));
    $("panel-mode-local").hidden = mode !== "local";
    $("panel-mode-live").hidden = mode !== "live";
  }

  function setView(viewName) {
    state.view = viewName;
    Object.entries(views).forEach(([k, el]) => {
      el.classList.toggle("active", k === viewName);
    });
    $("progress-track").hidden = !(viewName === "reader" || viewName === "handoff");
    updateWakeLock();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderHome() {
    const dayObj = DATA.days[state.day - 1];
    $("selected-day-label").textContent = `Día ${state.day} · ${15 + state.day} dic`;
    $("day-theme-preview").innerHTML = `<strong>${dayObj.title}:</strong> ${dayObj.theme}`;
    $("btn-start").querySelector("span").textContent = `Comenzar ${dayObj.title}`;

    const grid = $("day-grid");
    grid.innerHTML = "";
    DATA.days.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day-btn";
      if (d.day === state.day) btn.classList.add("selected");
      if (state.completedDays.includes(d.day)) btn.classList.add("done");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(d.day === state.day));
      btn.innerHTML = `<span class="day-num">${d.day}</span><span class="day-date">${15 + d.day} dic</span>`;
      btn.addEventListener("click", () => {
        state.day = d.day;
        saveState();
        renderHome();
      });
      grid.appendChild(btn);
    });

    const list = $("people-list");
    list.innerHTML = "";
    if (state.participants.length === 0) {
      const empty = document.createElement("li");
      empty.className = "people-empty";
      empty.textContent = "Opcional: puedes comenzar solo lectura o agregar nombres aquí.";
      list.appendChild(empty);
    } else {
      state.participants.forEach((name, idx) => {
        const li = document.createElement("li");
        li.className = "person-chip";
        const color = avatarColorFor(name);
        const initial = name.trim().charAt(0).toUpperCase() || "?";
        li.innerHTML = `
          <span class="person-avatar" style="background:${color}">${initial}</span>
          <span>${escapeHtml(name)}</span>
          <button type="button" class="person-remove" aria-label="Quitar a ${escapeHtml(name)}">×</button>
        `;
        li.querySelector(".person-remove").addEventListener("click", () => {
          state.participants.splice(idx, 1);
          if (state.turnCursor >= state.participants.length) state.turnCursor = 0;
          saveState();
          renderHome();
        });
        list.appendChild(li);
      });
    }
    $("btn-shuffle").hidden = state.participants.length < 2;
  }

  function addParticipant(rawName) {
    const clean = rawName.trim().slice(0, 24);
    if (!clean) return;
    if (state.participants.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      showToast(`${clean} ya está en la lista`);
      return;
    }
    state.participants.push(clean);
    saveState();
    renderHome();
    audio.playBead(1);
  }

  function updateProgressBar() {
    const steps = getSteps();
    let fraction = (state.stepIndex + 1) / steps.length;
    if (state.stepIndex === 4 && state.gozoViewMode === "single") {
      fraction = (state.stepIndex + (state.gozoIndex + 1) / (DATA.gozos.stanzas.length + 2)) / steps.length;
    }
    $("progress-fill").style.width = `${Math.min(100, Math.max(8, fraction * 100))}%`;
  }

  function describeReadingTarget(stepIndex, gozoIndex) {
    const step = getSteps()[stepIndex];
    if (step.type === "gozos") {
      if (state.gozoViewMode === "all") return "Todos los Gozos";
      if (gozoIndex === -1) return "Inicio de los Gozos (todos)";
      if (gozoIndex >= DATA.gozos.stanzas.length) return "Cierre de los Gozos";
      return `Estrofa ${gozoIndex + 1} de los Gozos`;
    }
    return step.title;
  }

  function navigateTo(targetStep, targetGozo = -1, { advanceTurn = false, skipHandoff = false } = {}) {
    const steps = getSteps();
    if (targetStep >= steps.length) {
      finishNovena(true);
      return;
    }
    if (targetStep < 0) {
      if (isLive() && isHost()) {
        renderLobby();
        setView("lobby");
        broadcastIfHost();
      } else {
        setView("home");
        renderHome();
      }
      return;
    }

    const list = currentMembersList();
    if (advanceTurn && list.length > 0) {
      state.turnCursor = (state.turnCursor + 1) % list.length;
    }

    const isVillancicos = steps[targetStep].type === "villancicos";
    // En Sala en Vivo NO mostramos pantalla intermedia de "Pásale el celular" porque cada uno tiene el suyo
    const needsHandoff =
      !isLive() &&
      !skipHandoff &&
      !isVillancicos &&
      state.handoffEnabled &&
      state.participants.length >= 2;

    state.pendingTarget = { stepIndex: targetStep, gozoIndex: targetGozo };

    if (needsHandoff) {
      const personObj = currentReaderObj();
      const person = personObj ? personObj.name : "";
      $("handoff-avatar").style.background = avatarColorFor(person);
      $("handoff-avatar").textContent = person.charAt(0).toUpperCase();
      $("handoff-name").textContent = person;
      $("handoff-reading").textContent = describeReadingTarget(targetStep, targetGozo);
      $("handoff-kicker").textContent =
        steps[targetStep].type === "gozos" ? "Gozos · Cambio de voz" : `Paso ${targetStep + 1} de ${steps.length}`;
      audio.playTurnBell();
      setView("handoff");
      updateProgressBar();
      return;
    }

    commitNavigation(targetStep, targetGozo);
  }

  function commitNavigation(stepIndex, gozoIndex) {
    state.stepIndex = stepIndex;
    state.gozoIndex = gozoIndex;
    disarmNextButton();
    nextLockedUntil = Date.now() + 900;
    renderReader();
    setView("reader");
    updateProgressBar();
    broadcastIfHost(true);

    if (isLive() && isMyTurn() && getSteps()[stepIndex].type !== "villancicos") {
      audio.playTurnBell();
    }
  }

  function renderReader() {
    const steps = getSteps();
    const step = steps[state.stepIndex];
    const card = $("reading-card");
    const readerObj = currentReaderObj();
    const readerName = readerObj ? readerObj.name : null;

    $("step-pill").textContent = `Paso ${state.stepIndex + 1} de ${steps.length} · Día ${state.day}`;

    if (step.type === "villancicos") {
      $("reader-pill").hidden = false;
      $("reader-name-badge").textContent = "¡Cantamos todos!";
      $("reader-dot").style.background = "var(--gold)";
      $("your-turn-banner").hidden = true;
    } else if (readerName) {
      $("reader-pill").hidden = false;
      $("reader-name-badge").textContent = isLive() && isMyTurn() ? "Te toca a ti" : `Lee: ${readerName}`;
      $("reader-dot").style.background = avatarColorFor(readerName);
      $("your-turn-banner").hidden = !(isLive() && isMyTurn());
    } else {
      $("reader-pill").hidden = true;
      $("your-turn-banner").hidden = true;
    }

    $("rhythm-bar").hidden = !(step.type === "gozos" || step.type === "villancicos");
    updateLiveChrome();

    const canNav = canControlNavigation();
    const isLast = state.stepIndex === steps.length - 1;
    $("btn-next-label").textContent = isLast ? "Finalizar Novena" : "Siguiente";
    $("btn-next").disabled = !canNav;
    $("btn-prev").disabled = !canNav || (state.stepIndex === 0 && (step.type !== "gozos" || state.gozoIndex <= -1));
    $("guest-sync-hint").hidden = !(isLive() && !canNav);

    if (step.type === "prayer") {
      const p = step.data;
      const bodyHtml = p.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("");
      let extraHtml = "";
      if (p.closing) extraHtml += `<p class="reading-closing">${escapeHtml(p.closing)}</p>`;
      if (p.note) extraHtml += `<div class="reading-note">${escapeHtml(p.note)}</div>`;
      if (p.counter) {
        if (!state.beadStates[p.id]) state.beadStates[p.id] = p.counter.items.map(() => false);
        const beadsHtml = p.counter.items
          .map(
            (label, idx) => `
          <button type="button" class="bead-btn ${state.beadStates[p.id][idx] ? "lit" : ""}" data-bead-idx="${idx}">
            <span class="candle-dot" aria-hidden="true"></span>
            <span>${escapeHtml(label)}</span>
          </button>`
          )
          .join("");
        extraHtml += `
          <div class="prayer-counter">
            <p class="prayer-counter-label">${escapeHtml(p.counter.label)}</p>
            <div class="beads-row">${beadsHtml}</div>
          </div>`;
      }

      card.innerHTML = `
        <p class="reading-kicker">Oración</p>
        <h2 class="reading-title">${escapeHtml(p.title)}</h2>
        <p class="reading-subtitle">${escapeHtml(p.subtitle)}</p>
        <div class="reading-divider"></div>
        <div class="reading-body">${bodyHtml}</div>
        ${extraHtml}
      `;

      card.querySelectorAll(".bead-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-bead-idx"));
          if (isLive() && !isHost()) {
            liveRoom.sendAction("bead", { prayerId: p.id, idx });
            audio.playBead(idx);
            return;
          }
          state.beadStates[p.id][idx] = !state.beadStates[p.id][idx];
          btn.classList.toggle("lit", state.beadStates[p.id][idx]);
          if (state.beadStates[p.id][idx]) audio.playBead(idx);
          broadcastIfHost();
        });
      });
    } else if (step.type === "day") {
      const d = step.data;
      const bodyHtml = d.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("");
      card.innerHTML = `
        <p class="reading-kicker">Consideración · ${escapeHtml(d.dateLabel)}</p>
        <h2 class="reading-title">${escapeHtml(d.title)}</h2>
        <p class="reading-subtitle">${escapeHtml(d.theme)}</p>
        <div class="reading-divider"></div>
        <div class="reading-body">${bodyHtml}</div>
      `;
    } else if (step.type === "gozos") {
      renderGozosCard(card);
    } else if (step.type === "villancicos") {
      renderVillancicosCard(card);
    }
  }

  function renderGozosCard(card) {
    const g = DATA.gozos;
    const total = g.stanzas.length;
    const members = currentMembersList();

    const toolbar = `
      <div class="gozos-toolbar">
        <p class="reading-kicker" style="margin:0">Gozos · ${state.gozoViewMode === "all" ? "Vista completa" : "Turno a turno"}</p>
        <button type="button" class="gozo-mode-btn" id="btn-toggle-gozo-mode">
          ${state.gozoViewMode === "all" ? "Ir estrofa por estrofa" : "Ver todos juntos"}
        </button>
      </div>
    `;

    let content = "";
    if (state.gozoViewMode === "all") {
      const stanzasHtml = g.stanzas
        .map(
          (st, idx) => `
          <div class="gozo-stanza-card">
            <div class="gozo-stanza-meta">
              <span>Estrofa ${idx + 1} de ${total}</span>
              ${members.length > 0 ? `<span>Lee: ${escapeHtml(members[(state.turnCursor + idx) % members.length].name)}</span>` : ""}
            </div>
            ${escapeHtml(st)}
          </div>
          <div class="chorus-banner" style="margin-bottom:14px">
            <span class="chorus-tag">Todos responden</span>
            <p class="chorus-text">${escapeHtml(g.chorus)}</p>
          </div>`
        )
        .join("");

      content = `
        <h2 class="reading-title">Gozos</h2>
        <div class="reading-divider"></div>
        <div class="chorus-banner" style="margin-bottom:16px">
          <span class="chorus-tag">Inicio · Todos juntos</span>
          <p class="chorus-text">${escapeHtml(g.introChorus.join("\n"))}</p>
        </div>
        ${stanzasHtml}
        <div class="chorus-banner">
          <span class="chorus-tag">Cierre · Todos juntos</span>
          <p class="chorus-text">${escapeHtml(g.closing)}</p>
        </div>
      `;
    } else if (state.gozoIndex === -1) {
      content = `
        <h2 class="reading-title">Gozos</h2>
        <p class="reading-subtitle">¡La parte más alegre! Cada persona lee una estrofa y todos respondemos el coro.</p>
        <div class="reading-divider"></div>
        <div class="chorus-banner">
          <span class="chorus-tag">Todos juntos</span>
          <p class="chorus-text">${escapeHtml(g.introChorus.join("\n"))}</p>
        </div>
      `;
    } else if (state.gozoIndex >= total) {
      content = `
        <h2 class="reading-title">Cierre de los Gozos</h2>
        <p class="reading-subtitle">¡Con voz bien fuerte para despedir los Gozos!</p>
        <div class="reading-divider"></div>
        <div class="chorus-banner">
          <span class="chorus-tag">Todos juntos</span>
          <p class="chorus-text">${escapeHtml(g.closing)}</p>
        </div>
      `;
    } else {
      content = `
        <h2 class="reading-title">Gozo ${state.gozoIndex + 1} de ${total}</h2>
        <div class="reading-divider"></div>
        <div class="gozo-stanza-card">${escapeHtml(g.stanzas[state.gozoIndex])}</div>
        <div class="chorus-banner">
          <span class="chorus-tag">Todos responden</span>
          <p class="chorus-text">${escapeHtml(g.chorus)}</p>
        </div>
      `;
    }

    card.innerHTML = toolbar + content;
    $("btn-toggle-gozo-mode").addEventListener("click", () => {
      if (isLive() && !isHost()) {
        liveRoom.sendAction("gozoMode");
        return;
      }
      state.gozoViewMode = state.gozoViewMode === "all" ? "single" : "all";
      renderReader();
      updateProgressBar();
      broadcastIfHost();
    });
  }

  function renderVillancicosCard(card) {
    const songs = DATA.villancicos;
    const song = songs[state.songIndex] || songs[0];

    const tabsHtml = songs
      .map(
        (s, idx) => `
        <button type="button" class="song-tab ${idx === state.songIndex ? "active" : ""}" data-song-idx="${idx}">
          ${escapeHtml(s.title)}
        </button>`
      )
      .join("");

    const lyricsHtml = song.sections
      .map(
        (sec) => `
        <div class="lyric-block ${sec.type}">
          ${sec.type === "chorus" ? `<span class="chorus-tag" style="display:block">Coro</span>` : ""}
          ${escapeHtml(sec.lines.join("\n"))}
        </div>`
      )
      .join("");

    card.innerHTML = `
      <p class="reading-kicker">Villancicos · ¡A cantar todos!</p>
      <h2 class="reading-title">${escapeHtml(song.title)}</h2>
      <p class="reading-subtitle">${escapeHtml(song.tag)} · Toca maraca, pandereta, cascabel o güiro abajo</p>
      <div class="reading-divider"></div>
      <div class="song-tabs" role="tablist" aria-label="Elegir villancico">${tabsHtml}</div>
      ${lyricsHtml}
    `;

    card.querySelectorAll(".song-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-song-idx"));
        if (isLive() && !isHost()) {
          liveRoom.sendAction("song", { songIndex: idx });
          return;
        }
        state.songIndex = idx;
        renderVillancicosCard(card);
        broadcastIfHost();
      });
    });
  }

  let nextArmTimer = null;
  let nextLockedUntil = 0;

  function disarmNextButton() {
    if (nextArmTimer) {
      clearTimeout(nextArmTimer);
      nextArmTimer = null;
    }
    const btn = $("btn-next");
    if (!btn) return;
    btn.classList.remove("btn-next-armed");
    const steps = getSteps();
    const isLast = state.stepIndex === steps.length - 1;
    const lbl = $("btn-next-label");
    if (lbl) lbl.textContent = isLast ? "Finalizar Novena" : "Siguiente";
  }

  function handleNextClick() {
    if (!canControlNavigation()) return;
    if (Date.now() < nextLockedUntil) return;

    const btn = $("btn-next");
    if (!btn.classList.contains("btn-next-armed")) {
      btn.classList.add("btn-next-armed");
      const steps = getSteps();
      const isLast = state.stepIndex === steps.length - 1;
      $("btn-next-label").textContent = isLast ? "¿Finalizar? Toca otra vez" : "¿Listos? Toca otra vez";
      if (navigator.vibrate) {
        try { navigator.vibrate(25); } catch {}
      }
      clearTimeout(nextArmTimer);
      nextArmTimer = setTimeout(disarmNextButton, 3500);
      return;
    }

    disarmNextButton();
    handleNext();
  }

  function handleNext(fromGuest = false) {
    disarmNextButton();
    if (isLive() && !isHost() && !fromGuest) {
      if (canControlNavigation()) liveRoom.sendAction("next");
      return;
    }

    const steps = getSteps();
    const step = steps[state.stepIndex];

    if (step.type === "gozos" && state.gozoViewMode === "single") {
      if (state.gozoIndex < DATA.gozos.stanzas.length) {
        const nextGozo = state.gozoIndex + 1;
        const isClosing = nextGozo === DATA.gozos.stanzas.length;
        navigateTo(state.stepIndex, nextGozo, {
          advanceTurn: !isClosing,
          skipHandoff: isClosing
        });
        return;
      }
    }

    navigateTo(state.stepIndex + 1, -1, { advanceTurn: true });
  }

  function handlePrev(fromGuest = false) {
    disarmNextButton();
    if (isLive() && !isHost() && !fromGuest) {
      if (canControlNavigation()) liveRoom.sendAction("prev");
      return;
    }

    const steps = getSteps();
    const step = steps[state.stepIndex];

    if (step.type === "gozos" && state.gozoViewMode === "single" && state.gozoIndex > -1) {
      commitNavigation(state.stepIndex, state.gozoIndex - 1);
      return;
    }

    if (state.stepIndex > 0) {
      const prevIdx = state.stepIndex - 1;
      const prevStep = steps[prevIdx];
      const targetGozo = prevStep.type === "gozos" && state.gozoViewMode === "single" ? DATA.gozos.stanzas.length : -1;
      commitNavigation(prevIdx, targetGozo);
    }
  }

  function finishNovena(shouldBroadcast = true) {
    if (!state.completedDays.includes(state.day)) {
      state.completedDays.push(state.day);
      state.completedDays.sort((a, b) => a - b);
      saveState();
    }
    $("finish-day-label").textContent = `Día ${state.day} completado · ${15 + state.day} de diciembre`;
    const strip = $("completed-strip");
    strip.innerHTML = "";
    for (let i = 1; i <= 9; i++) {
      const div = document.createElement("div");
      div.className = "done-dot" + (state.completedDays.includes(i) ? " complete" : "");
      div.textContent = `D${i}`;
      strip.appendChild(div);
    }
    setView("finish");
    if (shouldBroadcast) broadcastIfHost();
    audio.playCelebration();
    launchConfetti();
  }

  function launchConfetti() {
    const canvas = $("confetti-canvas");
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width || 360;
    canvas.height = rect.height || 420;
    const ctx = canvas.getContext("2d");
    const colors = ["#eab95c", "#c23b30", "#f9f1e2", "#47a372", "#ffd97d"];
    const pieces = Array.from({ length: 48 }, () => ({
      x: Math.random() * canvas.width,
      y: -10 - Math.random() * 140,
      r: 3 + Math.random() * 4.5,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 1.8 + Math.random() * 2.4,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1
    }));

    let frames = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (frames > 90) p.alpha = Math.max(0, p.alpha - 0.02);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      frames++;
      if (frames < 160) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  // Índice rápido lateral
  function openIndex() {
    const allowJump = !isLive() || isHost();
    const stepsList = $("drawer-steps");
    stepsList.innerHTML = "";
    getSteps().forEach((s, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drawer-item" + (state.view === "reader" && idx === state.stepIndex ? " active" : "");
      btn.innerHTML = `<span>${idx + 1}. ${escapeHtml(s.short)}</span><span>→</span>`;
      btn.disabled = !allowJump;
      btn.addEventListener("click", () => {
        closeIndex();
        if (allowJump) commitNavigation(idx, -1);
      });
      stepsList.appendChild(btn);
    });

    const daysWrap = $("drawer-days");
    daysWrap.innerHTML = "";
    DATA.days.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drawer-day-btn" + (d.day === state.day ? " active" : "");
      btn.textContent = `Día ${d.day}`;
      btn.disabled = !allowJump;
      btn.addEventListener("click", () => {
        state.day = d.day;
        saveState();
        closeIndex();
        if (state.view === "home") renderHome();
        else commitNavigation(3, -1);
        showToast(`Cambiado al ${d.title}`);
      });
      daysWrap.appendChild(btn);
    });

    const songsWrap = $("drawer-villancicos");
    songsWrap.innerHTML = "";
    DATA.villancicos.forEach((song, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drawer-item";
      btn.innerHTML = `<span>${escapeHtml(song.title)}</span><span>♪</span>`;
      btn.disabled = !allowJump;
      btn.addEventListener("click", () => {
        state.songIndex = idx;
        closeIndex();
        commitNavigation(6, -1);
      });
      songsWrap.appendChild(btn);
    });

    $("drawer-backdrop").hidden = false;
    $("index-drawer").hidden = false;
  }

  function closeIndex() {
    $("drawer-backdrop").hidden = true;
    $("index-drawer").hidden = true;
  }

  function leaveLiveAndGoHome() {
    liveRoom.leave();
    setView("home");
    renderHome();
    updateLiveChrome();
  }

  // ===== EVENTOS =====
  function bindEvents() {
    // Desbloquear y precargar los audios reales en el primer toque
    const unlockOnce = () => {
      audio.unlockAndPreload();
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });

    $("btn-home").addEventListener("click", () => {
      if (isLive()) {
        renderLobby();
        setView(isHost() ? "lobby" : "reader");
        return;
      }
      setView("home");
      renderHome();
    });

    $("tab-mode-local").addEventListener("click", () => setHomeMode("local"));
    $("tab-mode-live").addEventListener("click", () => setHomeMode("live"));

    $("btn-theme").addEventListener("click", () => {
      state.theme = state.theme === "noche" ? "dia" : "noche";
      applyThemeAndPrefs();
      saveState();
    });

    $("btn-sound").addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      applyThemeAndPrefs();
      saveState();
      showToast(state.soundEnabled ? "Sonidos reales activados" : "Sonido silenciado");
      if (state.soundEnabled) audio.playBead(2);
    });

    $("btn-remote-sfx").addEventListener("click", () => {
      state.remoteSfxEnabled = !state.remoteSfxEnabled;
      saveState();
      updateLiveChrome();
      showToast(state.remoteSfxEnabled ? "Escuchas instrumentos de todos" : "Solo tus propios instrumentos");
    });

    $("btn-font-up").addEventListener("click", () => {
      state.fontScale = Math.min(1.4, Number((state.fontScale + 0.1).toFixed(2)));
      applyThemeAndPrefs();
      saveState();
    });

    $("btn-font-down").addEventListener("click", () => {
      state.fontScale = Math.max(0.85, Number((state.fontScale - 0.1).toFixed(2)));
      applyThemeAndPrefs();
      saveState();
    });

    $("btn-index").addEventListener("click", openIndex);
    $("btn-close-index").addEventListener("click", closeIndex);
    $("drawer-backdrop").addEventListener("click", closeIndex);
    $("btn-drawer-leave-live").addEventListener("click", () => {
      closeIndex();
      leaveLiveAndGoHome();
    });

    // Local participants
    $("add-person-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("person-input");
      addParticipant(input.value);
      input.value = "";
      input.focus();
    });

    $("quick-chips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-name]");
      if (!btn) return;
      addParticipant(btn.getAttribute("data-name"));
    });

    $("btn-shuffle").addEventListener("click", () => {
      for (let i = state.participants.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.participants[i], state.participants[j]] = [state.participants[j], state.participants[i]];
      }
      state.turnCursor = 0;
      saveState();
      renderHome();
      showToast("¡Turnos revueltos!");
      audio.playBead(1);
    });

    $("toggle-handoff").addEventListener("change", (e) => {
      state.handoffEnabled = e.target.checked;
      saveState();
    });

    $("toggle-wakelock").addEventListener("change", (e) => {
      state.wakeLockEnabled = e.target.checked;
      saveState();
      updateWakeLock();
    });

    $("btn-start").addEventListener("click", () => {
      audio.unlockAndPreload();
      state.turnCursor = 0;
      state.beadStates = {};
      navigateTo(0, -1, { advanceTurn: false, skipHandoff: state.participants.length < 2 });
    });

    // Sala en vivo
    $("live-my-name").addEventListener("input", (e) => {
      state.myLiveName = e.target.value;
      saveState();
    });

    $("btn-create-room").addEventListener("click", () => {
      audio.unlockAndPreload();
      const name = $("live-my-name").value.trim();
      if (!name) {
        $("live-home-error").textContent = "Escribe tu nombre antes de crear la sala.";
        $("live-home-error").hidden = false;
        $("live-my-name").focus();
        return;
      }
      state.myLiveName = name;
      state.view = "lobby";
      state.stepIndex = 0;
      state.gozoIndex = -1;
      state.turnCursor = 0;
      state.beadStates = {};
      saveState();
      liveRoom.createRoom(name, buildSyncPayload());
      renderLobby();
      setView("lobby");
      updateLiveChrome();
    });

    $("join-room-form").addEventListener("submit", (e) => {
      e.preventDefault();
      audio.unlockAndPreload();
      const name = $("live-my-name").value.trim();
      const code = window.sanitizeRoomCode($("live-room-code").value);
      if (!name) {
        $("live-home-error").textContent = "Escribe tu nombre para unirte a la sala.";
        $("live-home-error").hidden = false;
        $("live-my-name").focus();
        return;
      }
      if (code.length < 4) {
        $("live-home-error").textContent = "Escribe el código de la sala (ej. VELA2).";
        $("live-home-error").hidden = false;
        $("live-room-code").focus();
        return;
      }
      state.myLiveName = name;
      saveState();
      liveRoom.joinRoom(code, name);
    });

    $("btn-copy-code").addEventListener("click", () => {
      navigator.clipboard?.writeText(liveRoom.code).then(
        () => showToast(`Código ${liveRoom.code} copiado`),
        () => showToast(`Código: ${liveRoom.code}`)
      );
    });

    $("btn-copy-link").addEventListener("click", () => {
      const url = roomShareUrl();
      navigator.clipboard?.writeText(url).then(
        () => showToast("¡Enlace de la sala copiado!"),
        () => showToast(url)
      );
    });

    $("btn-share-whatsapp").addEventListener("click", () => {
      const url = roomShareUrl();
      const text = `¡Únete a nuestra Novena de Aguinaldos en vivo! Día ${state.day} · Código: ${liveRoom.code}\n${url}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    });

    $("toggle-anyone-advance").addEventListener("change", (e) => {
      liveRoom.setAnyoneCanAdvance(e.target.checked);
    });

    $("btn-host-start-live").addEventListener("click", () => {
      audio.unlockAndPreload();
      state.turnCursor = 0;
      state.beadStates = {};
      const openCount = liveRoom.openGuestCount();
      commitNavigation(0, -1);
      if (openCount > 0) {
        showToast(`¡Empezando para ${openCount} ${openCount === 1 ? "invitado" : "invitados"}!`);
      } else {
        showToast("Aún no hay invitados conectados en esta sala");
      }
    });

    $("btn-manual-sync").addEventListener("click", () => {
      liveRoom.requestSync();
      showToast("Sincronizando con el anfitrión…");
    });

    $("btn-leave-lobby").addEventListener("click", leaveLiveAndGoHome);

    // Handoff local
    $("btn-take-phone").addEventListener("click", () => {
      if (state.pendingTarget) {
        commitNavigation(state.pendingTarget.stepIndex, state.pendingTarget.gozoIndex);
      }
    });

    $("btn-skip-person").addEventListener("click", () => {
      if (state.participants.length > 0) {
        state.turnCursor = (state.turnCursor + 1) % state.participants.length;
        const target = state.pendingTarget || { stepIndex: state.stepIndex, gozoIndex: state.gozoIndex };
        navigateTo(target.stepIndex, target.gozoIndex);
      }
    });

    $("btn-back-from-handoff").addEventListener("click", () => handlePrev());

    $("btn-next").addEventListener("click", () => handleNextClick());
    $("btn-prev").addEventListener("click", () => handlePrev());

    $("btn-sing-more").addEventListener("click", () => {
      if (isLive() && !isHost()) return;
      commitNavigation(6, -1);
    });

    $("btn-finish-home").addEventListener("click", () => {
      if (isLive() && isHost()) {
        renderLobby();
        setView("lobby");
        broadcastIfHost();
      } else if (isLive()) {
        leaveLiveAndGoHome();
      } else {
        setView("home");
        renderHome();
      }
    });

    // Instrumentos reales (local + broadcast en vivo)
    document.querySelectorAll(".inst-btn").forEach((btn) => {
      btn.addEventListener("pointerdown", () => {
        audio.unlockAndPreload();
        const inst = btn.getAttribute("data-inst");
        if (!state.soundEnabled) {
          showToast("Sonido silenciado · Actívalo arriba");
        } else {
          audio.playInstrument(inst, false);
        }
        btn.classList.add("hit");
        setTimeout(() => btn.classList.remove("hit"), 120);
        if (isLive()) {
          liveRoom.sendReaction("inst", inst);
        }
      });
    });

    // Reacciones en vivo
    document.querySelectorAll(".react-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const emoji = btn.getAttribute("data-emoji");
        if (isLive()) {
          liveRoom.sendReaction("emoji", emoji);
        } else {
          spawnFloatingBubble(emoji);
        }
      });
    });

    // Teclado
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeIndex();
      if (state.view === "reader" && e.target.tagName !== "INPUT") {
        if (e.key === "ArrowRight") handleNext();
        if (e.key === "ArrowLeft") handlePrev();
      } else if (state.view === "handoff" && e.key === "Enter" && state.pendingTarget) {
        commitNavigation(state.pendingTarget.stepIndex, state.pendingTarget.gozoIndex);
      }
    });

    // Se desactiva el deslizamiento lateral (swipe) para evitar cambios accidentales al hacer scroll.
  }

  // Detectar ?sala=CODIGO en la URL para entrar directo
  function checkInviteUrl() {
    const params = new URLSearchParams(window.location.search);
    const code = window.sanitizeRoomCode(params.get("sala") || "");
    if (code.length >= 4) {
      setHomeMode("live");
      $("live-room-code").value = code;
      setTimeout(() => {
        const nameInput = $("live-my-name");
        if (!nameInput.value.trim()) nameInput.focus();
      }, 150);
    }
  }

  applyThemeAndPrefs();
  renderHome();
  bindEvents();
  checkInviteUrl();
})();
