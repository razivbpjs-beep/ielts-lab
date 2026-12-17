/* ==========================================================================
   IELTS Lab – storage.js
   A tiny localStorage wrapper that never throws:
     - private browsing / disabled storage → falls back to in-memory
     - corrupt JSON → returns the fallback
   Exposed as window.IELTSStorage:  get(key, fallback) · set(key, value)
                                   remove(key) · keys()
   ========================================================================== */
(function () {
  "use strict";

  const PREFIX = "ieltslab:";
  const memory = {};
  let available = false;

  try {
    const probe = PREFIX + "__probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    available = true;
  } catch (e) {
    available = false;
  }

  window.IELTSStorage = {
    get(key, fallback) {
      try {
        const raw = available ? window.localStorage.getItem(PREFIX + key) : memory[key];
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },

    set(key, value) {
      try {
        const raw = JSON.stringify(value);
        if (available) window.localStorage.setItem(PREFIX + key, raw);
        else memory[key] = raw;
      } catch (e) {
        /* quota exceeded or storage blocked – fail silently */
      }
    },

    remove(key) {
      try {
        if (available) window.localStorage.removeItem(PREFIX + key);
        else delete memory[key];
      } catch (e) { /* ignore */ }
    },

    keys() {
      const out = [];
      try {
        if (available) {
          for (let i = 0; i < window.localStorage.length; i += 1) {
            const key = window.localStorage.key(i);
            if (key && key.indexOf(PREFIX) === 0) out.push(key.slice(PREFIX.length));
          }
        } else {
          Object.keys(memory).forEach((key) => out.push(key));
        }
      } catch (e) { /* ignore */ }
      return out;
    },

    get persistent() {
      return available;
    }
  };
})();
