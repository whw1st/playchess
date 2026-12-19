// Cross-device WebSocket client for PlayChess 3D online multiplayer

export class OnlineClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.pingTimer = null;
    this.roomCode = null;
    this.side = null;
  }

  getWsUrl() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  connect() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }

      this.disconnect();

      let settled = false;
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          ws.close();
          reject(new Error('连接联机服务器超时，请稍后重试'));
        }
      }, 6000);

      ws.onopen = () => {
        clearTimeout(timeout);
        if (!settled) {
          settled = true;
          resolve();
        }
        this.pingTimer = setInterval(() => {
          this.send({ type: 'ping' });
        }, 20000);
      };

      ws.onerror = () => {
        clearTimeout(timeout);
        if (!settled) {
          settled = true;
          reject(new Error('无法连接到 WebSocket 联机服务器'));
        }
      };

      ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.type === 'pong') return;
        if (msg.type === 'room_created' || msg.type === 'room_joined') {
          this.roomCode = msg.code;
          this.side = msg.side;
        }
        if (this.handlers.onMessage) {
          this.handlers.onMessage(msg);
        }
      };

      ws.onclose = () => {
        clearTimeout(timeout);
        if (this.pingTimer) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.ws === ws) {
          this.ws = null;
          if (this.handlers.onClose) {
            this.handlers.onClose();
          }
        }
      };
    });
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  async createRoom(password = '') {
    await this.connect();
    this.send({ type: 'create_room', password });
  }

  async joinRoom(code, password = '') {
    await this.connect();
    this.send({ type: 'join_room', code, password });
  }

  sendMove(move) {
    this.send({
      type: 'move',
      from: move.from,
      to: move.to,
      promotion: move.promotion || null,
    });
  }

  sendRestart() {
    this.send({ type: 'restart' });
  }

  sendResign() {
    this.send({ type: 'resign' });
  }

  sendDrawOffer() {
    this.send({ type: 'draw_offer' });
  }

  sendDrawResponse(accept) {
    this.send({ type: accept ? 'draw_accept' : 'draw_decline' });
  }

  sendEmote(text) {
    this.send({ type: 'emote', text });
  }

  leaveRoom() {
    this.send({ type: 'leave_room' });
    this.roomCode = null;
    this.side = null;
  }

  disconnect() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.onclose = null;
      old.close();
    }
    this.roomCode = null;
    this.side = null;
  }
}
