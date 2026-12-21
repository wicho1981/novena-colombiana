// Sala en vivo tipo Quizizz usando PeerJS (WebRTC P2P, gratis y sin registro).
// El anfitrión mantiene el estado autoritativo de la sala y lo transmite a todos los celulares.

(() => {
  const PEER_PREFIX = "novena-col-2026-";
  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  function generateCode(len = 5) {
    let out = "";
    for (let i = 0; i < len; i++) {
      out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return out;
  }

  function sanitizeCode(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8);
  }

  class NovenaLiveRoom {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this.peer = null;
      this.role = null; // "host" | "guest" | null
      this.code = "";
      this.myName = "";
      this.myId = "";
      this.hostConn = null;
      this.guestConns = new Map(); // peerId -> DataConnection
      this.members = []; // [{ id, name, isHost }]
      this.status = "idle"; // idle | connecting | connected | reconnecting | error
      this.anyoneCanAdvance = false;
      this.lastState = null;
      this.stateSeq = 0;
      this.lastAppliedSeq = 0;
      this.syncTimer = null;
      this.reconnectAttempts = 0;
      this.manualLeave = false;
      this.retryTimers = [];
    }

    // Permanece activo mientras exista un rol asignado, evitando que un microcorte
    // al cambiar de app (ej. ir a WhatsApp) silencie los broadcasts del anfitrión.
    isActive() {
      return this.role !== null;
    }

    isHost() {
      return this.role === "host";
    }

    _peerOptions() {
      return {
        debug: 0,
        config: {
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" },
            { urls: "stun:stun2.l.google.com:19302" },
            { urls: "stun:stun3.l.google.com:19302" },
            { urls: "stun:stun4.l.google.com:19302" }
          ]
        }
      };
    }

    _clearTimers() {
      if (this.syncTimer) {
        clearInterval(this.syncTimer);
        this.syncTimer = null;
      }
      this.retryTimers.forEach((t) => clearTimeout(t));
      this.retryTimers = [];
    }

    _emitStatus(status, message = "") {
      this.status = status;
      this.cb.onStatus?.({
        status,
        message,
        role: this.role,
        code: this.code,
        members: this.members.slice()
      });
    }

    _checkPeerLoaded() {
      if (typeof window.Peer !== "function") {
        this._emitStatus("error", "No se pudo cargar el módulo de sala en vivo. Revisa tu conexión a internet.");
        return false;
      }
      return true;
    }

    _statePacket() {
      return {
        type: "state",
        seq: this.stateSeq,
        state: this.lastState,
        anyoneCanAdvance: this.anyoneCanAdvance,
        members: this.members
      };
    }

    // HOST: Crea una sala nueva
    createRoom(hostName, initialState) {
      if (!this._checkPeerLoaded()) return;
      this.leave();

      this.manualLeave = false;
      this.role = "host";
      this.myName = hostName.trim().slice(0, 24) || "Anfitrión";
      this.code = generateCode(5);
      this.lastState = initialState;
      this.stateSeq = 1;
      this.lastAppliedSeq = 0;
      this._emitStatus("connecting", "Creando sala en vivo…");

      const peerId = PEER_PREFIX + this.code;
      const peer = new window.Peer(peerId, this._peerOptions());
      this.peer = peer;

      peer.on("open", (id) => {
        this.myId = id;
        this.members = [{ id, name: this.myName, isHost: true }];
        this._emitStatus("connected", `Sala ${this.code} lista`);
        this.cb.onMembers?.(this.members.slice());
      });

      peer.on("connection", (conn) => {
        this._handleGuestConn(conn);
      });

      peer.on("error", (err) => {
        if (err && err.type === "unavailable-id") {
          this.leave();
          this.createRoom(this.myName, this.lastState);
          return;
        }
        // Mantener role = "host" para que los invitados ya conectados sigan recibiendo updates
        this._emitStatus("reconnecting", this._friendlyError(err));
        if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
          setTimeout(() => {
            try {
              if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
                this.peer.reconnect();
              }
            } catch {}
          }, 1500);
        }
      });

      peer.on("disconnected", () => {
        if (this.manualLeave) return;
        this._emitStatus("reconnecting", "Reconectando señal de la sala…");
        if (this.peer && !this.peer.destroyed) {
          setTimeout(() => {
            try {
              if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
                this.peer.reconnect();
              }
            } catch {}
          }, 800);
        }
      });
    }

    _registerGuestMember(conn, guestName) {
      const cleanName = String(guestName || "Invitado").trim().slice(0, 24) || "Invitado";
      this.guestConns.set(conn.peer, conn);
      const existing = this.members.find((m) => m.id === conn.peer);
      if (existing) {
        existing.name = cleanName;
        return false;
      }
      this.members.push({ id: conn.peer, name: cleanName, isHost: false });
      return true;
    }

    _handleGuestConn(conn) {
      conn.on("open", () => {
        this.guestConns.set(conn.peer, conn);
      });

      conn.on("data", (raw) => {
        const msg = this._parseMsg(raw);
        if (!msg) return;

        if (msg.type === "join") {
          const isNew = this._registerGuestMember(conn, msg.name);
          this.cb.onMembers?.(this.members.slice(), isNew ? { joined: msg.name } : {});

          // Enviar bienvenida + estado actual inmediatamente
          this._sendTo(conn, {
            type: "welcome",
            code: this.code,
            seq: this.stateSeq,
            members: this.members,
            state: this.lastState,
            anyoneCanAdvance: this.anyoneCanAdvance
          });
          this._broadcast(
            { type: "members", members: this.members, joined: isNew ? msg.name : null },
            conn.peer
          );
          return;
        }

        if (msg.type === "request-sync") {
          this.guestConns.set(conn.peer, conn);
          if (msg.name) {
            const isNew = this._registerGuestMember(conn, msg.name);
            if (isNew) {
              this.cb.onMembers?.(this.members.slice(), { joined: msg.name });
            }
          }
          this._sendTo(conn, this._statePacket());
          return;
        }

        if (msg.type === "reaction") {
          const sender = this.members.find((m) => m.id === conn.peer);
          const payload = {
            type: "reaction",
            kind: msg.kind,
            value: msg.value,
            name: sender ? sender.name : msg.name || "Amigo",
            fromId: conn.peer
          };
          this.cb.onReaction?.(payload, false);
          this._broadcast(payload, conn.peer);
          return;
        }

        if (msg.type === "action") {
          const sender = this.members.find((m) => m.id === conn.peer);
          this.cb.onGuestAction?.({
            fromId: conn.peer,
            fromName: sender ? sender.name : "Amigo",
            action: msg.action,
            payload: msg.payload
          });
        }
      });

      const removeGuest = () => {
        // Evitar que una conexión vieja al cerrarse elimine una reconexión más reciente
        if (this.guestConns.get(conn.peer) !== conn) return;
        const left = this.members.find((m) => m.id === conn.peer);
        this.guestConns.delete(conn.peer);
        this.members = this.members.filter((m) => m.id !== conn.peer);
        this.cb.onMembers?.(this.members.slice(), { left: left ? left.name : null });
        this._broadcast({ type: "members", members: this.members, left: left ? left.name : null });
      };

      conn.on("close", removeGuest);
      conn.on("error", removeGuest);
    }

    _parseMsg(raw) {
      if (!raw) return null;
      if (typeof raw === "string") {
        try {
          const parsed = JSON.parse(raw);
          return parsed && typeof parsed === "object" ? parsed : null;
        } catch {
          return null;
        }
      }
      return typeof raw === "object" ? raw : null;
    }

    // GUEST: Unirse con código
    joinRoom(rawCode, guestName) {
      if (!this._checkPeerLoaded()) return;
      const cleanCode = sanitizeCode(rawCode);
      if (cleanCode.length < 4) {
        this._emitStatus("error", "Escribe el código de la sala (ej. VELA2).");
        return;
      }

      this.leave();
      this.manualLeave = false;
      this.role = "guest";
      this.code = cleanCode;
      this.myName = guestName.trim().slice(0, 24) || "Invitado";
      this.lastAppliedSeq = 0;
      this.reconnectAttempts = 0;
      this._emitStatus("connecting", `Conectando a la sala ${cleanCode}…`);

      this._connectGuestPeer();
    }

    _connectGuestPeer() {
      const peer = new window.Peer(undefined, this._peerOptions());
      this.peer = peer;

      const connectTimeout = setTimeout(() => {
        if (this.status === "connecting" && !this.manualLeave) {
          this._emitStatus(
            "error",
            "No pudimos conectar con el anfitrión. Verifica el código o prueba cambiando entre datos móviles y Wi-Fi."
          );
        }
      }, 14000);

      peer.on("open", (id) => {
        this.myId = id;
        this._openHostConnection(connectTimeout);
      });

      peer.on("disconnected", () => {
        if (this.manualLeave) return;
        this._emitStatus("reconnecting", "Reconectando…");
        if (this.peer && !this.peer.destroyed) {
          setTimeout(() => {
            try {
              if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
                this.peer.reconnect();
              }
            } catch {}
          }, 1000);
        }
      });

      peer.on("error", (err) => {
        clearTimeout(connectTimeout);
        if (this.manualLeave) return;
        this._emitStatus("error", this._friendlyError(err));
      });
    }

    _openHostConnection(connectTimeout) {
      if (!this.peer || this.peer.destroyed || this.manualLeave) return;

      const conn = this.peer.connect(PEER_PREFIX + this.code, {
        reliable: true,
        serialization: "json"
      });
      this.hostConn = conn;

      conn.on("open", () => {
        this.reconnectAttempts = 0;
        conn.send({ type: "join", name: this.myName });
        this._startGuestSyncLoop();
      });

      conn.on("data", (raw) => {
        const msg = this._parseMsg(raw);
        if (!msg) return;

        if (msg.type === "welcome") {
          if (connectTimeout) clearTimeout(connectTimeout);
          this.members = Array.isArray(msg.members) ? msg.members : [];
          this.anyoneCanAdvance = Boolean(msg.anyoneCanAdvance);
          this._emitStatus("connected", `Conectado a ${this.code}`);
          this.cb.onMembers?.(this.members.slice());
          if (msg.state) {
            this.lastAppliedSeq = Number(msg.seq) || 0;
            this.lastState = msg.state;
            this.cb.onStateSync?.(msg.state);
          }
          return;
        }

        if (msg.type === "members") {
          this.members = Array.isArray(msg.members) ? msg.members : [];
          this.cb.onMembers?.(this.members.slice(), { joined: msg.joined, left: msg.left });
          return;
        }

        if (msg.type === "state") {
          this.anyoneCanAdvance = Boolean(msg.anyoneCanAdvance);
          if (Array.isArray(msg.members) && msg.members.length > 0) {
            this.members = msg.members;
            this.cb.onMembers?.(this.members.slice());
          }
          const incomingSeq = Number(msg.seq) || 0;
          if (msg.state && (incomingSeq === 0 || incomingSeq >= this.lastAppliedSeq)) {
            this.lastAppliedSeq = incomingSeq;
            this.lastState = msg.state;
            this.cb.onStateSync?.(msg.state);
          }
          if (this.status !== "connected") {
            this._emitStatus("connected", `Conectado a ${this.code}`);
          }
          return;
        }

        if (msg.type === "reaction") {
          this.cb.onReaction?.(msg, false);
          return;
        }

        if (msg.type === "host-left") {
          this.manualLeave = true;
          this._clearTimers();
          this._emitStatus("error", "El anfitrión cerró la sala.");
          this.cb.onHostLeft?.();
        }
      });

      const handleDisconnect = () => {
        if (connectTimeout) clearTimeout(connectTimeout);
        if (this.manualLeave || this.hostConn !== conn) return;
        this._tryGuestReconnect();
      };

      conn.on("close", handleDisconnect);
      conn.on("error", handleDisconnect);
    }

    _tryGuestReconnect() {
      if (this.manualLeave || this.role !== "guest") return;
      if (this.reconnectAttempts >= 5) {
        this._emitStatus("error", "Se perdió la conexión con el anfitrión. Toca «Sincronizar» o vuelve a entrar.");
        return;
      }
      this.reconnectAttempts += 1;
      const delay = Math.min(5000, 1200 * this.reconnectAttempts);
      this._emitStatus("reconnecting", `Reconectando a ${this.code}… (${this.reconnectAttempts}/5)`);
      const t = setTimeout(() => {
        if (this.manualLeave || this.role !== "guest") return;
        if (this.peer && !this.peer.destroyed) {
          if (this.peer.disconnected) {
            try { this.peer.reconnect(); } catch {}
          }
          this._openHostConnection(null);
        } else {
          this._connectGuestPeer();
        }
      }, delay);
      this.retryTimers.push(t);
    }

    _startGuestSyncLoop() {
      if (this.syncTimer) clearInterval(this.syncTimer);
      // Heartbeat periódico para garantizar que ningún celular se quede atrás en el lobby o al leer
      this.syncTimer = setInterval(() => {
        if (this.manualLeave || this.role !== "guest") return;
        this.requestSync();
      }, 2500);
    }

    requestSync() {
      if (this.role !== "guest") return;
      if (this.hostConn && this.hostConn.open) {
        this._sendTo(this.hostConn, { type: "request-sync", name: this.myName });
      } else if (!this.manualLeave) {
        this._tryGuestReconnect();
      }
    }

    resyncIfVisible() {
      if (this.manualLeave) return;
      if (this.role === "host") {
        if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
          try { this.peer.reconnect(); } catch {}
        }
        if (this.lastState) {
          this._broadcast(this._statePacket());
        }
      } else if (this.role === "guest") {
        this.requestSync();
      }
    }

    syncState(stateObj, { burstRetry = false } = {}) {
      this.lastState = stateObj;
      if (this.role === "host") {
        this.stateSeq += 1;
        const pkt = this._statePacket();
        this._broadcast(pkt);
        // Reenvíos cortos al iniciar o cambiar de vista para celulares lentos
        if (burstRetry) {
          this.retryTimers.forEach((t) => clearTimeout(t));
          this.retryTimers = [
            setTimeout(() => {
              if (this.role === "host" && this.lastState === stateObj) {
                this._broadcast(this._statePacket());
              }
            }, 450),
            setTimeout(() => {
              if (this.role === "host" && this.lastState === stateObj) {
                this._broadcast(this._statePacket());
              }
            }, 1300)
          ];
        }
      }
    }

    openGuestCount() {
      let n = 0;
      this.guestConns.forEach((c) => {
        if (c && c.open) n += 1;
      });
      return n;
    }

    setAnyoneCanAdvance(flag) {
      this.anyoneCanAdvance = Boolean(flag);
      if (this.role === "host" && this.lastState) {
        this.syncState(this.lastState);
      }
    }

    shuffleMembers() {
      if (this.role !== "host" || this.members.length < 2) return;
      for (let i = this.members.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.members[i], this.members[j]] = [this.members[j], this.members[i]];
      }
      this.cb.onMembers?.(this.members.slice());
      this._broadcast({ type: "members", members: this.members });
      if (this.lastState) {
        this.syncState(this.lastState);
      }
    }

    sendAction(action, payload = {}) {
      if (this.role === "guest" && this.hostConn && this.hostConn.open) {
        this._sendTo(this.hostConn, { type: "action", action, payload });
      }
    }

    sendReaction(kind, value) {
      const payload = {
        type: "reaction",
        kind,
        value,
        name: this.myName,
        fromId: this.myId
      };
      this.cb.onReaction?.(payload, true);
      if (this.role === "host") {
        this._broadcast(payload);
      } else if (this.hostConn && this.hostConn.open) {
        this._sendTo(this.hostConn, payload);
      }
    }

    _sendTo(conn, msg) {
      try {
        if (conn && conn.open) conn.send(msg);
      } catch {
        // Ignorar si se cerró justo antes de enviar
      }
    }

    _broadcast(msg, excludeId = null) {
      this.guestConns.forEach((conn, id) => {
        if (id !== excludeId) this._sendTo(conn, msg);
      });
    }

    _friendlyError(err) {
      if (!err) return "No se pudo conectar a la sala.";
      if (err.type === "peer-unavailable") {
        return `No encontramos la sala "${this.code}". Confirma el código con quien la creó.`;
      }
      if (err.type === "network" || err.type === "server-error") {
        return "Problema de red temporal. Reintentando…";
      }
      return "Error de conexión. Verifica el código e intenta de nuevo.";
    }

    leave() {
      this.manualLeave = true;
      this._clearTimers();
      if (this.role === "host") {
        this._broadcast({ type: "host-left" });
      }
      this.guestConns.forEach((c) => {
        try { c.close(); } catch {}
      });
      this.guestConns.clear();
      if (this.hostConn) {
        try { this.hostConn.close(); } catch {}
        this.hostConn = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch {}
        this.peer = null;
      }
      this.role = null;
      this.code = "";
      this.members = [];
      this.status = "idle";
      this.cb.onStatus?.({ status: "idle", message: "", role: null, code: "", members: [] });
    }
  }

  window.NovenaLiveRoom = NovenaLiveRoom;
  window.sanitizeRoomCode = sanitizeCode;
})();
