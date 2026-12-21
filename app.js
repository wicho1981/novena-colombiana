(() => {
  const DATA = window.NOVENA_DATA;
  const audio = window.novenaAudio;
  const STORAGE_KEY = "novena_colombiana_state_v3";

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

  const INST_NAMES = {
    maraca: "Maraca",
    pandereta: "Pandereta",
    cascabel: "Cascabel",
    guiro: "Güiro"
  };

  function todayDateStamp() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function detectDefaultDay() {
    const now = new Date();
    if (now.getMonth() === 11 && now.getDate() >= 16 && now.getDate() <= 24) {
      return now.getDate() - 15;
    }
    return 1;
  }

  function loadState() {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEY) ||
        localStorage.getItem("novena_colombiana_state_v2") ||
        localStorage.getItem("novena_colombiana_state_v1");
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignorar
    }
    return {};
  }

  const persisted = loadState();
  const TODAY = todayDateStamp();
  const sameDaySaved = persisted.dayDateStamp === TODAY && Number(persisted.day) >= 1 && Number(persisted.day) <= 9;

  const state = {
    // Siempre abre en el día real del calendario (16-24 dic) salvo que el usuario lo haya cambiado HOY
    day: sameDaySaved ? Number(persisted.day) : detectDefaultDay(),
    dayDateStamp: TODAY,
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
    // Estado de sesión
    view: "home", // home | lobby | handoff | reader | finish
    stepIndex: 0,
    gozoIndex: -1,
    gozoViewMode: "single",
    songIndex: 0,
    // Turnos fijos: mapa opcional de slotKey ("s0", "g3", etc.) -> memberId para saltos o reasignaciones
    slotOverrides: {},
    pendingTarget: null,
    beadStates: {},
    intentions: [], // [{ id, name, text }]
    lastNotifiedTurnKey: "",
    // Instrumento activo para agitar el celular
    activeInstrument: "maraca",
    shakeEnabled: false
  };

  let wakeLockRef = null;
  let toastTimer = null;
  let nextArmTimer = null;
  let nextLockedUntil = 0;
  let lastShakeAt = 0;
  let lastAccel = null;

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
          dayDateStamp: state.dayDateStamp,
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

  // Orden tradicional colombiano de la Novena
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

  // ===== TURNOS FIJOS DETERMINÍSTICOS =====
  // Cada oración y cada estrofa de los Gozos tiene un número de turno fijo (0..15)
  // para que al ir atrás y adelante los turnos NUNCA se corran ni se reinicien.
  function readingSlotFor(stepIndex, gozoIndex) {
    if (stepIndex >= 0 && stepIndex <= 3) {
      return { slot: stepIndex, key: `s${stepIndex}` };
    }
    if (stepIndex === 4) {
      if (state.gozoViewMode === "all") return null;
      if (gozoIndex >= 0 && gozoIndex < DATA.gozos.stanzas.length) {
        return { slot: 4 + gozoIndex, key: `g${gozoIndex}` };
      }
      return null; // Inicio y cierre de Gozos: todos juntos
    }
    if (stepIndex === 5) {
      return { slot: 4 + DATA.gozos.stanzas.length, key: "s5" };
    }
    return null; // Villancicos: cantamos todos
  }

  function currentMembersList() {
    if (isLive()) return liveRoom.members;
    return state.participants.map((name, i) => ({ id: `local-${i}`, name, isHost: i === 0 }));
  }

  function readerForSlot(slotInfo) {
    if (!slotInfo) return null;
    const list = currentMembersList();
    if (!list.length) return null;
    const overrideId = state.slotOverrides[slotInfo.key];
    if (overrideId) {
      const found = list.find((m) => m.id === overrideId);
      if (found) return found;
    }
    return list[slotInfo.slot % list.length];
  }

  function currentSlotInfo() {
    return readingSlotFor(state.stepIndex, state.gozoIndex);
  }

  function currentReaderObj() {
    return readerForSlot(currentSlotInfo());
  }

  function nextReadingSlotInfo(stepIndex, gozoIndex) {
    const steps = getSteps();
    // Avanzar paso a paso hasta encontrar el próximo slot con lector individual
    let si = stepIndex;
    let gi = gozoIndex;
    for (let guard = 0; guard < 20; guard++) {
      const step = steps[si];
      if (!step) return null;
      if (step.type === "gozos" && state.gozoViewMode === "single" && gi < DATA.gozos.stanzas.length) {
        gi += 1;
      } else {
        si += 1;
        gi = -1;
      }
      if (si >= steps.length) return null;
      const slot = readingSlotFor(si, gi);
      if (slot) return { slot, stepIndex: si, gozoIndex: gi };
    }
    return null;
  }

  function nextReaderObj() {
    const nxt = nextReadingSlotInfo(state.stepIndex, state.gozoIndex);
    if (!nxt) return null;
    return readerForSlot(nxt.slot);
  }

  function nextButtonText() {
    const steps = getSteps();
    const step = steps[state.stepIndex];
    if (step && step.type === "gozos" && state.gozoViewMode === "single") {
      if (state.gozoIndex < DATA.gozos.stanzas.length - 1) {
        return `Siguiente · Gozo ${state.gozoIndex + 2}`;
      }
      if (state.gozoIndex === DATA.gozos.stanzas.length - 1) {
        return "Siguiente · Cierre Gozos";
      }
    }
    if (state.stepIndex >= steps.length - 1) {
      return "Finalizar Novena";
    }
    const nextStep = steps[state.stepIndex + 1];
    return `Siguiente · ${nextStep.short}`;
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

  function canManageTurns() {
    return !isLive() || isHost();
  }

  function buildSyncPayload() {
    return {
      view: state.view === "lobby" ? "lobby" : state.view === "finish" ? "finish" : "reader",
      day: state.day,
      stepIndex: state.stepIndex,
      gozoIndex: state.gozoIndex,
      gozoViewMode: state.gozoViewMode,
      songIndex: state.songIndex,
      slotOverrides: state.slotOverrides,
      beadStates: state.beadStates,
      intentions: state.intentions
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
      if (isHost()) broadcastIfHost();
    } else if (event.left) {
      showToast(`${event.left} salió de la sala`);
      if (isHost()) broadcastIfHost();
    }
    if (state.view === "lobby") renderLobby();
    if (state.view === "reader") renderReader();
    if (!$("turns-modal").hidden) renderTurnsModal();
    updateLiveChrome();
  }

  function applyRemoteState(remote) {
    if (!remote) return;
    const prevKey = `${state.stepIndex}-${state.gozoIndex}-${state.view}-${JSON.stringify(state.slotOverrides)}`;
    const prevIntentionsLen = state.intentions.length;

    state.day = Number(remote.day) || state.day;
    state.stepIndex = Number(remote.stepIndex) || 0;
    state.gozoIndex = typeof remote.gozoIndex === "number" ? remote.gozoIndex : -1;
    state.gozoViewMode = remote.gozoViewMode === "all" ? "all" : "single";
    state.songIndex = Number(remote.songIndex) || 0;
    state.slotOverrides = remote.slotOverrides && typeof remote.slotOverrides === "object" ? remote.slotOverrides : {};
    state.beadStates = remote.beadStates || {};
    state.intentions = Array.isArray(remote.intentions) ? remote.intentions : [];

    const nextKey = `${state.stepIndex}-${state.gozoIndex}-${remote.view}-${JSON.stringify(state.slotOverrides)}`;

    if (state.intentions.length > prevIntentionsLen) {
      const latest = state.intentions[state.intentions.length - 1];
      if (latest) {
        spawnFloatingBubble(`🕯️ ${escapeHtml(latest.name)}`);
        audio.playBead(2);
      }
    }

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

      if (prevKey !== nextKey && isMyTurn() && currentSlotInfo()) {
        const turnKey = `${state.stepIndex}-${state.gozoIndex}-${currentSlotInfo().key}-${currentReaderObj()?.id}`;
        if (state.lastNotifiedTurnKey !== turnKey) {
          state.lastNotifiedTurnKey = turnKey;
          audio.playTurnBell();
          if (navigator.vibrate) {
            try { navigator.vibrate([110, 50, 110]); } catch {}
          }
        }
      }
    }
    if (!$("turns-modal").hidden) renderTurnsModal();
    updateLiveChrome();
  }

  function handleGuestAction({ fromId, fromName, action, payload }) {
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
    } else if (action === "addIntention") {
      const text = String((payload && payload.text) || "").trim().slice(0, 140);
      addIntentionEntry(fromName || "Amigo", text);
    }
  }

  function addIntentionEntry(authorName, text) {
    const cleanName = String(authorName || "Familia").trim().slice(0, 24) || "Familia";
    const cleanText = String(text || "").trim().slice(0, 140);
    state.intentions.push({
      id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      text: cleanText
    });
    if (state.intentions.length > 40) {
      state.intentions = state.intentions.slice(-40);
    }
    audio.playBead(2);
    spawnFloatingBubble(`🕯️ ${escapeHtml(cleanName)}`);
    if (state.view === "reader" && getSteps()[state.stepIndex].id === "oracion-nino-jesus") {
      renderIntentionsListOnly();
    }
    broadcastIfHost();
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
    const members = currentMembersList();
    $("topbar-live-badge").hidden = !active;
    $("drawer-live-section").hidden = !active;
    $("reader-live-chip").hidden = !active;
    $("btn-open-turns").hidden = active || members.length < 2;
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
    $("btn-lobby-shuffle").hidden = !(isHost() && liveRoom.members.length >= 2);
    $("toggle-anyone-advance").checked = liveRoom.anyoneCanAdvance;

    const ul = $("lobby-members");
    ul.innerHTML = "";
    liveRoom.members.forEach((m, idx) => {
      const li = document.createElement("li");
      li.className = "lobby-member" + (m.id === liveRoom.myId ? " is-me" : "");
      const color = avatarColorFor(m.name);
      li.innerHTML = `
        <span class="person-avatar" style="background:${color}">${idx + 1}</span>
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

  // ===== MODAL DE TURNOS =====
  function openTurnsModal() {
    renderTurnsModal();
    $("turns-backdrop").hidden = false;
    $("turns-modal").hidden = false;
  }

  function closeTurnsModal() {
    $("turns-backdrop").hidden = true;
    $("turns-modal").hidden = true;
  }

  function renderTurnsModal() {
    const members = currentMembersList();
    const cur = currentReaderObj();
    const nxt = nextReaderObj();
    const slot = currentSlotInfo();
    const canEdit = canManageTurns();

    $("turns-modal-hint").textContent = canEdit
      ? "Los turnos son fijos de principio a fin. Toca a alguien para darle la lectura actual."
      : "Orden fijo de turnos en esta sala.";
    $("turns-modal-actions").hidden = !canEdit || members.length < 2;
    $("btn-modal-skip").disabled = !slot;

    const ul = $("turns-list");
    ul.innerHTML = "";
    members.forEach((m, idx) => {
      const isReading = Boolean(cur && cur.id === m.id);
      const isNext = Boolean(nxt && nxt.id === m.id && !isReading);
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "turn-row-btn" + (isReading ? " is-reading" : "");
      btn.disabled = !canEdit || !slot;
      btn.innerHTML = `
        <span class="turn-row-left">
          <span class="person-avatar" style="background:${avatarColorFor(m.name)}">${idx + 1}</span>
          <span class="turn-row-name">${escapeHtml(m.name)}${isLive() && m.id === liveRoom.myId ? " (tú)" : ""}</span>
        </span>
        <span class="turn-row-badges">
          ${isReading ? `<span class="turn-tag active">Leyendo</span>` : ""}
          ${isNext ? `<span class="turn-tag next">Sigue</span>` : ""}
          ${!isReading && canEdit && slot ? `<span class="turn-tag pick">Dar turno</span>` : ""}
        </span>
      `;
      btn.addEventListener("click", () => {
        if (!canEdit || !slot) return;
        state.slotOverrides[slot.key] = m.id;
        renderReader();
        renderTurnsModal();
        broadcastIfHost(true);
        showToast(`Turno asignado a ${m.name}`);
      });
      li.appendChild(btn);
      ul.appendChild(li);
    });
  }

  function skipSlot(slotInfo) {
    if (!slotInfo) return null;
    const members = currentMembersList();
    if (members.length < 2) return null;
    const cur = readerForSlot(slotInfo);
    const curIdx = cur ? members.findIndex((m) => m.id === cur.id) : 0;
    const nextMember = members[(curIdx + 1) % members.length];
    state.slotOverrides[slotInfo.key] = nextMember.id;
    return nextMember;
  }

  function shuffleCurrentOrder() {
    if (isLive()) {
      if (!isHost() || liveRoom.members.length < 2) return;
      state.slotOverrides = {};
      liveRoom.shuffleMembers();
      renderLobby();
      if (state.view === "reader") renderReader();
      if (!$("turns-modal").hidden) renderTurnsModal();
      showToast("¡Orden de turnos revuelto!");
      audio.playBead(1);
    } else {
      if (state.participants.length < 2) return;
      for (let i = state.participants.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.participants[i], state.participants[j]] = [state.participants[j], state.participants[i]];
      }
      state.slotOverrides = {};
      saveState();
      renderHome();
      if (state.view === "reader") renderReader();
      if (!$("turns-modal").hidden) renderTurnsModal();
      showToast("¡Turnos revueltos!");
      audio.playBead(1);
    }
  }

  // ===== AGITAR CELULAR (SHAKE-TO-PLAY) =====
  function updateShakeUI() {
    const btn = $("btn-shake-toggle");
    if (btn) {
      btn.textContent = state.shakeEnabled
        ? `Agitar: ${INST_NAMES[state.activeInstrument] || "ON"}`
        : "Agitar: OFF";
      btn.classList.toggle("active-toggle", state.shakeEnabled);
    }
    document.querySelectorAll(".inst-btn").forEach((b) => {
      b.classList.toggle("inst-selected", state.shakeEnabled && b.getAttribute("data-inst") === state.activeInstrument);
    });
  }

  function onDeviceMotion(e) {
    if (!state.shakeEnabled || state.view !== "reader") return;
    const step = getSteps()[state.stepIndex];
    if (!step || (step.type !== "gozos" && step.type !== "villancicos")) return;

    const acc = e.accelerationIncludingGravity || e.acceleration;
    if (!acc || acc.x == null) return;
    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;

    let delta = 0;
    if (lastAccel) {
      delta = Math.abs(x - lastAccel.x) + Math.abs(y - lastAccel.y) + Math.abs(z - lastAccel.z);
    }
    lastAccel = { x, y, z };

    const now = Date.now();
    if (delta > 16 && now - lastShakeAt > 240) {
      lastShakeAt = now;
      triggerInstrument(state.activeInstrument);
    }
  }

  async function toggleShakeMode() {
    if (state.shakeEnabled) {
      state.shakeEnabled = false;
      window.removeEventListener("devicemotion", onDeviceMotion);
      lastAccel = null;
      updateShakeUI();
      showToast("Modo agitar desactivado");
      return;
    }

    if (typeof window.DeviceMotionEvent === "undefined") {
      showToast("Este dispositivo no soporta sensor de movimiento");
      return;
    }

    if (typeof window.DeviceMotionEvent.requestPermission === "function") {
      try {
        const perm = await window.DeviceMotionEvent.requestPermission();
        if (perm !== "granted") {
          showToast("Permiso de movimiento denegado");
          return;
        }
      } catch {
        showToast("No se pudo activar el sensor de movimiento");
        return;
      }
    }

    audio.unlockAndPreload();
    state.shakeEnabled = true;
    lastAccel = null;
    window.addEventListener("devicemotion", onDeviceMotion);
    updateShakeUI();
    showToast(`¡Sacude el celular para tocar ${INST_NAMES[state.activeInstrument]}!`);
  }

  function triggerInstrument(inst) {
    audio.unlockAndPreload();
    state.activeInstrument = inst;
    updateShakeUI();
    if (!state.soundEnabled) {
      showToast("Sonido silenciado · Actívalo arriba");
    } else {
      audio.playInstrument(inst, false);
    }
    const btn = document.querySelector(`.inst-btn[data-inst="${inst}"]`);
    if (btn) {
      btn.classList.add("hit");
      setTimeout(() => btn.classList.remove("hit"), 120);
    }
    if (isLive()) {
      liveRoom.sendReaction("inst", inst);
    }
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
    updateShakeUI();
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
        state.dayDateStamp = todayDateStamp();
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
        li.innerHTML = `
          <span class="person-avatar" style="background:${color}">${idx + 1}</span>
          <span>${escapeHtml(name)}</span>
          <button type="button" class="person-remove" aria-label="Quitar a ${escapeHtml(name)}">×</button>
        `;
        li.querySelector(".person-remove").addEventListener("click", () => {
          state.participants.splice(idx, 1);
          state.slotOverrides = {};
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

  function showHandoffFor(targetStep, targetGozo) {
    const steps = getSteps();
    const slot = readingSlotFor(targetStep, targetGozo);
    const personObj = readerForSlot(slot);
    if (!personObj) {
      commitNavigation(targetStep, targetGozo);
      return;
    }
    state.pendingTarget = { stepIndex: targetStep, gozoIndex: targetGozo };
    $("handoff-avatar").style.background = avatarColorFor(personObj.name);
    $("handoff-avatar").textContent = personObj.name.charAt(0).toUpperCase();
    $("handoff-name").textContent = personObj.name;
    $("handoff-reading").textContent = describeReadingTarget(targetStep, targetGozo);
    $("handoff-kicker").textContent =
      steps[targetStep].type === "gozos" ? "Gozos · Cambio de voz" : `Paso ${targetStep + 1} de ${steps.length}`;
    audio.playTurnBell();
    setView("handoff");
    updateProgressBar();
  }

  function navigateTo(targetStep, targetGozo = -1, { skipHandoff = false } = {}) {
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

    const slot = readingSlotFor(targetStep, targetGozo);
    const needsHandoff =
      !isLive() &&
      !skipHandoff &&
      Boolean(slot) &&
      state.handoffEnabled &&
      state.participants.length >= 2;

    if (needsHandoff) {
      showHandoffFor(targetStep, targetGozo);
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

    if (isLive() && isMyTurn() && currentSlotInfo()) {
      audio.playTurnBell();
    }
  }

  function renderReader() {
    const steps = getSteps();
    const step = steps[state.stepIndex];
    const card = $("reading-card");
    const slot = currentSlotInfo();
    const readerObj = currentReaderObj();
    const nxtObj = nextReaderObj();
    const members = currentMembersList();

    $("step-pill").textContent = `Paso ${state.stepIndex + 1} de ${steps.length} · Día ${state.day}`;

    // Turn strip: quién lee, quién sigue y botón saltar turno
    const strip = $("turn-strip");
    if (step.type === "villancicos") {
      strip.hidden = false;
      $("reader-name-badge").textContent = "¡Cantamos todos!";
      $("reader-dot").style.background = "var(--gold)";
      $("next-reader-pill").hidden = true;
      $("btn-reader-skip-turn").hidden = true;
      $("your-turn-banner").hidden = true;
    } else if (!slot && step.type === "gozos") {
      strip.hidden = false;
      $("reader-name-badge").textContent = "¡Todos juntos!";
      $("reader-dot").style.background = "var(--gold)";
      if (nxtObj) {
        $("next-reader-pill").textContent = `Sigue: ${nxtObj.name}`;
        $("next-reader-pill").hidden = false;
      } else {
        $("next-reader-pill").hidden = true;
      }
      $("btn-reader-skip-turn").hidden = true;
      $("your-turn-banner").hidden = true;
    } else if (readerObj) {
      strip.hidden = false;
      $("reader-name-badge").textContent = isLive() && isMyTurn() ? "Te toca a ti" : `Lee: ${readerObj.name}`;
      $("reader-dot").style.background = avatarColorFor(readerObj.name);
      if (nxtObj && members.length >= 2) {
        $("next-reader-pill").textContent = `Sigue: ${nxtObj.name}`;
        $("next-reader-pill").hidden = false;
      } else {
        $("next-reader-pill").hidden = true;
      }
      $("btn-reader-skip-turn").hidden = !(canManageTurns() && members.length >= 2);
      $("your-turn-banner").hidden = !(isLive() && isMyTurn());
    } else {
      strip.hidden = true;
      $("your-turn-banner").hidden = true;
    }

    $("rhythm-bar").hidden = !(step.type === "gozos" || step.type === "villancicos");
    updateLiveChrome();
    updateShakeUI();

    const canNav = canControlNavigation();
    if (!$("btn-next").classList.contains("btn-next-armed")) {
      $("btn-next-label").textContent = nextButtonText();
    }
    $("btn-next").disabled = !canNav;
    $("btn-prev").disabled = !canNav || (state.stepIndex === 0 && (step.type !== "gozos" || state.gozoIndex <= -1));
    $("guest-sync-hint").hidden = !(isLive() && !canNav);

    if (step.type === "prayer") {
      renderPrayerCard(card, step.data);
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

  function renderPrayerCard(card, p) {
    const bodyHtml = p.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("");
    let extraHtml = "";

    if (p.closing) extraHtml += `<p class="reading-closing">${escapeHtml(p.closing)}</p>`;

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

      let basicRefsHtml = "";
      if (Array.isArray(p.counter.prayerRefs) && p.counter.prayerRefs.length > 0 && DATA.basicPrayers) {
        const blocks = p.counter.prayerRefs
          .map((refKey) => DATA.basicPrayers[refKey])
          .filter(Boolean)
          .map(
            (bp) => `
          <div class="basic-prayer-item">
            <h4>${escapeHtml(bp.title)}</h4>
            <p><strong>V.</strong> ${escapeHtml(bp.v)}</p>
            <p><strong>R.</strong> ${escapeHtml(bp.r)}</p>
          </div>`
          )
          .join("");
        const summaryLabel =
          p.counter.prayerRefs.length === 1
            ? `Ver texto del ${DATA.basicPrayers[p.counter.prayerRefs[0]].title}`
            : "Ver texto del Padre Nuestro, Ave María y Gloria";
        basicRefsHtml = `
          <details class="basic-prayer-drawer">
            <summary>${escapeHtml(summaryLabel)}</summary>
            <div class="basic-prayer-body">${blocks}</div>
          </details>`;
      }

      extraHtml += `
        <div class="prayer-counter">
          <p class="prayer-counter-label">${escapeHtml(p.counter.label)}</p>
          <div class="beads-row">${beadsHtml}</div>
          ${basicRefsHtml}
        </div>`;
    }

    // Muro de intenciones / velitas en la Oración al Niño Jesús
    if (p.id === "oracion-nino-jesus") {
      extraHtml += `
        <div class="intentions-box">
          <div class="intentions-head">
            <h3>🕯️ Muro de velitas e intenciones</h3>
            <span class="intentions-count" id="intentions-count">${state.intentions.length}</span>
          </div>
          <p class="panel-hint" style="margin:0 0 10px">Escribe una petición o agradecimiento (o déjalo vacío para encender una velita en silencio).</p>
          <form class="intention-form" id="intention-form" autocomplete="off">
            <input type="text" id="intention-input" class="text-input" placeholder="Ej: Por la salud de la familia..." maxlength="140" />
            <button type="submit" class="btn-add">Encender 🕯️</button>
          </form>
          <ul class="intentions-list" id="intentions-list"></ul>
        </div>`;
    } else if (p.note) {
      extraHtml += `<div class="reading-note">${escapeHtml(p.note)}</div>`;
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

    if (p.id === "oracion-nino-jesus") {
      renderIntentionsListOnly();
      const form = $("intention-form");
      if (form) {
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          audio.unlockAndPreload();
          const input = $("intention-input");
          const text = input.value.trim();
          input.value = "";
          if (isLive() && !isHost()) {
            liveRoom.sendAction("addIntention", { text });
            audio.playBead(2);
            showToast("🕯️ Velita enviada al pesebre");
            return;
          }
          const author = isLive()
            ? liveRoom.myName
            : (currentReaderObj() ? currentReaderObj().name : "Familia");
          addIntentionEntry(author, text);
          showToast("🕯️ Velita encendida");
        });
      }
    }
  }

  function renderIntentionsListOnly() {
    const ul = $("intentions-list");
    const count = $("intentions-count");
    if (!ul) return;
    if (count) count.textContent = String(state.intentions.length);
    if (state.intentions.length === 0) {
      ul.innerHTML = `<li class="people-empty">Aún no hay velitas encendidas. ¡Enciende la primera!</li>`;
      return;
    }
    ul.innerHTML = state.intentions
      .slice()
      .reverse()
      .map(
        (item) => `
      <li class="intention-item">
        <span class="intention-flame" aria-hidden="true">🕯️</span>
        <div class="intention-content">
          <strong>${escapeHtml(item.name)}</strong>
          <span>${item.text ? escapeHtml(item.text) : "<em>Encendió una velita en silencio</em>"}</span>
        </div>
      </li>`
      )
      .join("");
  }

  function renderGozosCard(card) {
    const g = DATA.gozos;
    const total = g.stanzas.length;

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
        .map((st, idx) => {
          const rObj = readerForSlot({ slot: 4 + idx, key: `g${idx}` });
          return `
          <div class="gozo-stanza-card">
            <div class="gozo-stanza-meta">
              <span>Estrofa ${idx + 1} de ${total}</span>
              ${rObj ? `<span>Lee: ${escapeHtml(rObj.name)}</span>` : ""}
            </div>
            ${escapeHtml(st)}
          </div>
          <div class="chorus-banner" style="margin-bottom:14px">
            <span class="chorus-tag">Todos responden</span>
            <p class="chorus-text">${escapeHtml(g.chorus)}</p>
          </div>`;
        })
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
        <p class="reading-subtitle">¡La parte más alegre! Cada persona lee una estrofa y todos cantamos el coro completo.</p>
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
      <p class="reading-kicker">Villancicos (${songs.length}) · ¡A cantar todos!</p>
      <h2 class="reading-title">${escapeHtml(song.title)}</h2>
      <p class="reading-subtitle">${escapeHtml(song.tag)} · Toca o agita el celular con maraca, pandereta, cascabel o güiro</p>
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

  // ===== BOTÓN SIGUIENTE CON DOBLE TOQUE =====
  function disarmNextButton() {
    if (nextArmTimer) {
      clearTimeout(nextArmTimer);
      nextArmTimer = null;
    }
    const btn = $("btn-next");
    if (!btn) return;
    btn.classList.remove("btn-next-armed");
    const lbl = $("btn-next-label");
    if (lbl) lbl.textContent = nextButtonText();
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
        navigateTo(state.stepIndex, nextGozo, { skipHandoff: isClosing });
        return;
      }
    }

    navigateTo(state.stepIndex + 1, -1);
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
    if (shouldBroadcast) broadcastIfHost(true);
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
        state.dayDateStamp = todayDateStamp();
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
    state.slotOverrides = {};
    state.intentions = [];
    setView("home");
    renderHome();
    updateLiveChrome();
  }

  // ===== EVENTOS =====
  function bindEvents() {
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

    $("btn-shake-toggle").addEventListener("click", toggleShakeMode);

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

    // Modal de turnos
    $("reader-live-chip").addEventListener("click", openTurnsModal);
    $("btn-open-turns").addEventListener("click", openTurnsModal);
    $("btn-close-turns").addEventListener("click", closeTurnsModal);
    $("turns-backdrop").addEventListener("click", closeTurnsModal);

    $("btn-modal-skip").addEventListener("click", () => {
      const nextM = skipSlot(currentSlotInfo());
      if (nextM) {
        renderReader();
        renderTurnsModal();
        broadcastIfHost(true);
        showToast(`Turno pasado a ${nextM.name}`);
      }
    });

    $("btn-modal-shuffle").addEventListener("click", shuffleCurrentOrder);

    $("btn-reader-skip-turn").addEventListener("click", () => {
      const nextM = skipSlot(currentSlotInfo());
      if (nextM) {
        renderReader();
        broadcastIfHost(true);
        showToast(`Turno pasado a ${nextM.name}`);
      }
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

    $("btn-shuffle").addEventListener("click", shuffleCurrentOrder);
    $("btn-lobby-shuffle").addEventListener("click", shuffleCurrentOrder);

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
      state.slotOverrides = {};
      state.beadStates = {};
      state.intentions = [];
      navigateTo(0, -1, { skipHandoff: state.participants.length < 2 });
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
      state.slotOverrides = {};
      state.beadStates = {};
      state.intentions = [];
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
      state.slotOverrides = {};
      state.beadStates = {};
      state.intentions = [];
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
      const target = state.pendingTarget || { stepIndex: state.stepIndex, gozoIndex: state.gozoIndex };
      const slot = readingSlotFor(target.stepIndex, target.gozoIndex);
      if (skipSlot(slot)) {
        showHandoffFor(target.stepIndex, target.gozoIndex);
      }
    });

    $("btn-back-from-handoff").addEventListener("click", () => {
      setView("reader");
    });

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
        broadcastIfHost(true);
      } else if (isLive()) {
        leaveLiveAndGoHome();
      } else {
        setView("home");
        renderHome();
      }
    });

    // Instrumentos reales (tocar + seleccionar para modo agitar)
    document.querySelectorAll(".inst-btn").forEach((btn) => {
      btn.addEventListener("pointerdown", () => {
        const inst = btn.getAttribute("data-inst");
        triggerInstrument(inst);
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
      if (e.key === "Escape") {
        closeIndex();
        closeTurnsModal();
      }
      if (state.view === "reader" && e.target.tagName !== "INPUT") {
        if (e.key === "ArrowRight") handleNextClick();
        if (e.key === "ArrowLeft") handlePrev();
      } else if (state.view === "handoff" && e.key === "Enter" && state.pendingTarget) {
        commitNavigation(state.pendingTarget.stepIndex, state.pendingTarget.gozoIndex);
      }
    });
  }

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

  function registerOfflineSW() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      });
    }
  }

  applyThemeAndPrefs();
  renderHome();
  bindEvents();
  checkInviteUrl();
  registerOfflineSW();
})();
