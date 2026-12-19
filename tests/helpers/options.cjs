const vm = require("node:vm");
const { source, localeMessages } = require("./fixtures.cjs");

function optionsPage(locale, values) {
  const nodes = Object.fromEntries(["settings-form", "api-key", "save", "status", "clear-cache", "cache-status"].map(id => [id, {
    disabled: true, value: "", textContent: "", focus() {},
    addEventListener(type, handler) { this[type] = handler; }
  }]));
  const local = {
    setAccessLevel: async () => {}, get: async () => ({ ...values }),
    set: async value => Object.assign(values, value),
    remove: async keys => { for (const key of Array.isArray(keys) ? keys : [keys]) delete values[key]; }
  };
  const documentElement = {};
  const captions = Object.fromEntries([...source("options/index.html").matchAll(/data-i18n="([^"]+)"/g)].map(([, key]) => [key, {
    textContent: "", getAttribute: () => key
  }]));
  vm.runInNewContext(source("options/index.js"), {
    document: { documentElement, getElementById: id => nodes[id], querySelectorAll: () => Object.values(captions) },
    chrome: { i18n: localeMessages(locale), storage: { local } }
  });
  return { nodes, local, documentElement, captions };
}

module.exports = { optionsPage };
