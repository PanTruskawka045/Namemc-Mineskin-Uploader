const vm = require("node:vm");
const { dirname, join } = require("node:path");
const { source, manifest, localeMessages, sender } = require("./fixtures.cjs");

function background({ key = "test-key", replies = [], storage = { apiKey: key }, failWrites = false, locale = "pl" } = {}) {
  let listener;
  const calls = [];
  const downloads = [];
  let access;
  let opened = false;
  const context = vm.createContext({
    URL, AbortSignal,
    chrome: {
      i18n: localeMessages(locale),
      storage: { local: {
        setAccessLevel: async value => { access = value.accessLevel; },
        get: async key => ({ [key]: storage[key] }),
        set: async values => {
          if (failWrites) throw new Error("Write failed");
          Object.assign(storage, structuredClone(values));
        },
        remove: async key => { delete storage[key]; }
      } },
      downloads: { download: async options => { downloads.push(structuredClone(options)); return 1; } },
      action: { onClicked: { addListener() {} } },
      runtime: {
        id: sender.id,
        onMessage: { addListener(value) { listener = value; } },
        openOptionsPage: async () => { opened = true; }
      }
    },
    fetch: async (url, options) => {
      calls.push({ url, options });
      const reply = replies.shift();
      if (reply instanceof Error) throw reply;
      if (!reply) throw new Error("Unexpected request");
      return new Response(typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body), {
        status: reply.status ?? 200, headers: reply.headers
      });
    }
  });
  context.importScripts = (...paths) => {
    for (const path of paths) {
      const file = join(dirname(manifest.background.service_worker), path);
      vm.runInContext(source(file), context, { filename: file });
    }
  };
  vm.runInContext(source(manifest.background.service_worker), context, { filename: manifest.background.service_worker });
  return {
    calls, downloads, storage,
    get access() { return access; },
    get opened() { return opened; },
    send(message, from = sender) {
      return new Promise(resolve => {
        const keepOpen = listener(message, from, value => resolve(JSON.parse(JSON.stringify(value))));
        if (!keepOpen) resolve(undefined);
      });
    }
  };
}

module.exports = { background };
