// For a check whose cloud is a stand-in window.fetch: the page sends files with XMLHttpRequest (direct.js sendFile), which goes to that same fetch
// here, whichever it is at the time. Runs in the page.
module.exports = () => {
  window.XMLHttpRequest = class {
    upload = {}; status = 0; o = { headers: {} };
    open(method, url) { this.o.method = method; this.url = url; }
    setRequestHeader(k, v) { this.o.headers[k] = v; }
    getAllResponseHeaders() { return [...this.r.headers].map(([k, v]) => `${k}: ${v}\r\n`).join(''); }
    abort() { this.gone = true; }
    async send(body) {
      try { this.r = await window.fetch(this.url, { ...this.o, body }); this.response = await this.r.arrayBuffer(); } catch { if (!this.gone) this.onerror?.(); return; }
      if (!this.gone) { this.status = this.r.status; this.onload?.(); }
    }
  };
};
