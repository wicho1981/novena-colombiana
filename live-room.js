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
      this.status = "idle"; // idle | connecting | connected | error
      this.anyoneCanAdvance = false;
      this.lastState = null;
    }

    isActive() {
      return this.role !== null && (this.status === "connected" || this.status === "connecting");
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
            { urls: "stun:stun2.l.google.com:19302" }
          ]
        }
      };
    }

    _emitStatus(status, message = "") {
      this.status = status;
      this.cb.onStatus?.({ status, message, role: this.role, code: this.code, members: this.members.slice() });
    }

    _checkPeerLoaded() {
      if (typeof window.Peer !== "function") {
        this._emitStatus("error", "No se pudo cargar el módulo de sala en vivo. Revisa tu conexión a internet.");
        return false;
      }
      return true;
    }

    // HOST: Crea una sala nueva
    createRoom(hostName, initialState) {
      if (!this._checkPeerLoaded()) return;
      this.leave();

      this.role = "host";
      this.myName = hostName.trim().slice(0, 24) || "Anfitrión";
      this.code = generateCode(5);
      this.lastState = initialState;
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
          // Código ocupado; intentar con otro una sola vez
          this.leave();
          this.createRoom(this.myName, this.lastState);
          return;
        }
        this._emitStatus("error", this._friendlyError(err));
      });

      peer.on("disconnected", () => {
        if (this.peer && !this.peer.destroyed) {
          this.peer.reconnect();
        }
      });
    }

    _handleGuestConn(conn) {
      conn.on("data", (msg) => {
        if (!msg || typeof msg !== "object") return;

        if (msg.type === "join") {
          const guestName = String(msg.name || "Invitado").trim().slice(0, 24) || "Invitado";
          this.guestConns.set(conn.peer, conn);
          this.members = this.members.filter((m) => m.id !== conn.peer);
          this.members.push({ id: conn.peer, name: guestName, isHost: false });
          this.cb.onMembers?.(this.members.slice(), { joined: guestName });

          // Enviar estado actual al recién llegado y avisar a todos
          this._sendTo(conn, {
            type: "welcome",
            code: this.code,
            members: this.members,
            state: this.lastState,
            anyoneCanAdvance: this.anyoneCanAdvance
          });
          this._broadcast({ type: "members", members: this.members, joined: guestName }, conn.peer);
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
          this.cb.onGuestAction?.({
            fromId: conn.peer,
            action: msg.action,
            payload: msg.payload
          });
        }
      });

      const removeGuest = () => {
        if (!this.guestConns.has(conn.peer)) return;
        const left = this.members.find((m) => m.id === conn.peer);
        this.guestConns.delete(conn.peer);
        this.members = this.members.filter((m) => m.id !== conn.peer);
        this.cb.onMembers?.(this.members.slice(), { left: left ? left.name : null });
        this._broadcast({ type: "members", members: this.members, left: left ? left.name : null });
      };

      conn.on("close", removeGuest);
      conn.on("error", removeGuest);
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
      this.role = "guest";
      this.code = cleanCode;
      this.myName = guestName.trim().slice(0, 24) || "Invitado";
      this._emitStatus("connecting", `Conectando a la sala ${cleanCode}…`);

      const peer = new window.Peer(undefined, this._peerOptions());
      this.peer = peer;

      const connectTimeout = setTimeout(() => {
        if (this.status === "connecting") {
          this._emitStatus(
            "error",
            "No pudimos conectar con el anfitrión. Verifica el código o prueba cambiando entre datos móviles y Wi-Fi."
          );
        }
      }, 12000);

      peer.on("open", (id) => {
        this.myId = id;
        const conn = peer.connect(PEER_PREFIX + cleanCode, { reliable: true });
        this.hostConn = conn;

        conn.on("open", () => {
          conn.send({ type: "join", name: this.myName });
        });

        conn.on("data", (msg) => {
          if (!msg || typeof msg !== "object") return;
          if (msg.type === "welcome") {
            clearTimeout(connectTimeout);
            this.members = Array.isArray(msg.members) ? msg.members : [];
            this.anyoneCanAdvance = Boolean(msg.anyoneCanAdvance);
            this._emitStatus("connected", `Conectado a ${cleanCode}`);
            this.cb.onMembers?.(this.members.slice());
            if (msg.state) this.cb.onStateSync?.(msg.state);
          } else if (msg.type === "members") {
            this.members = Array.isArray(msg.members) ? msg.members : [];
            this.cb.onMembers?.(this.members.slice(), { joined: msg.joined, left: msg.left });
          } else if (msg.type === "state") {
            this.anyoneCanAdvance = Boolean(msg.anyoneCanAdvance);
            if (msg.state) {
              this.lastState = msg.state;
              this.cb.onStateSync?.(msg.state);
            }
          } else if (msg.type === "reaction") {
            this.cb.onReaction?.(msg, false);
          } else if (msg.type === "host-left") {
            this._emitStatus("error", "El anfitrión cerró la sala.");
            this.cb.onHostLeft?.();
          }
        });

        conn.on("close", () => {
          clearTimeout(connectTimeout);
          if (this.status === "connected") {
            this._emitStatus("error", "Se perdió la conexión con la sala.");
          }
        });

        conn.on("error", () => {
          clearTimeout(connectTimeout);
          this._emitStatus("error", "Error de conexión con el anfitrión.");
        });
      });

      peer.on("error", (err) => {
        clearTimeout(connectTimeout);
        this._emitStatus("error", this._friendlyError(err));
      });
    }

    syncState(stateObj) {
      this.lastState = stateObj;
      if (this.role === "host") {
        this._broadcast({
          type: "state",
          state: stateObj,
          anyoneCanAdvance: this.anyoneCanAdvance
        });
      }
    }

    setAnyoneCanAdvance(flag) {
      this.anyoneCanAdvance = Boolean(flag);
      if (this.role === "host" && this.lastState) {
        this.syncState(this.lastState);
      }
    }

    sendAction(action, payload = {}) {
      if (this.role === "guest" && this.hostConn && this.hostConn.open) {
        this.hostConn.send({ type: "action", action, payload });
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
        this.hostConn.send(payload);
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
        return "Problema de red conectando al servidor de salas. Intenta nuevamente.";
      }
      return "Error de conexión. Verifica el código e intenta de nuevo.";
    }

    leave() {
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
