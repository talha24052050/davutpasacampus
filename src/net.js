// WebSocket istemcisi: bağlan, kopunca artan aralıklarla yeniden dene.
export class Net {
  constructor({ onStatus, onMessage, server = null }) { this.onStatus = onStatus; this.onMessage = onMessage; this.server = server; this.ws = null; this.wanted = false; this.attempt = 0; }
  url() { return this.server || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`; }
  connect(name, look, fak) { this.name = name; this.look = look; this.fak = fak; this.wanted = true; this.open(); }
  open() {
    if (!this.wanted || this.ws) return;
    this.onStatus('connecting');
    let ws;
    try { ws = new WebSocket(this.url()); } catch { return this.retry(); }
    this.ws = ws;
    ws.onopen = () => { this.attempt = 0; ws.send(JSON.stringify({ t: 'hello', name: this.name, look: this.look, fak: this.fak, ...(this.ekstra?.() || {}) })); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } this.onMessage(m); };
    ws.onclose = () => { if (this.ws !== ws) return; this.ws = null; this.onStatus('offline'); this.retry(); };
    ws.onerror = () => {};
  }
  retry() {
    if (!this.wanted) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.open(), Math.min(15000, 1000 * 2 ** this.attempt++));
  }
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
}
