const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const root = join(__dirname, "..", "..");
const source = name => readFileSync(join(root, name), "utf8");
const catalogs = Object.fromEntries(["en", "pl"].map(locale => [locale, JSON.parse(source(`_locales/${locale}/messages.json`))]));
function localeMessages(locale = "pl") {
  const catalog = catalogs[locale.toLowerCase().split(/[-_]/)[0]] ?? catalogs.en;
  return { getMessage(key, substitutions = []) {
    const entry = catalog[key] ?? catalogs.en[key];
    if (!entry) return "";
    const values = Array.isArray(substitutions) ? substitutions : [substitutions];
    return entry.message.replace(/\$([a-z]+)\$/gi, (_, name) => {
      const position = Number(entry.placeholders[name].content.slice(1)) - 1;
      return values[position] ?? "";
    });
  } };
}
const skinId = "d0b219cbc6a71312";
const uuid = "9c7b6f5f285c4c5b9b1ca4be73fa857b";
const texture = "test-texture-value";
const signature = "test-signature";
const skinData = { uuid, texture: { data: { value: texture, signature } } };
const ready = { ok: true, skinUrl: `https://mineskin.org/skins/${uuid}`, texture, signature };
const sender = {
  id: "test-extension", tab: { id: 1 }, frameId: 0,
  url: `https://pl.namemc.com/skin/${skinId}`
};

const manifest = JSON.parse(source("manifest.json"));
const flush = () => new Promise(resolve => setImmediate(resolve));

module.exports = { root, source, manifest, catalogs, localeMessages, skinId, uuid, texture, signature, skinData, ready, sender, flush };
