const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readdirSync } = require("node:fs");
const { join } = require("node:path");
const { background } = require("./helpers/background.cjs");
const { optionsPage } = require("./helpers/options.cjs");
const { pageTools } = require("./helpers/content.cjs");
const { root, source, catalogs, ready, flush } = require("./helpers/fixtures.cjs");

const scripts = ["background", "content", "options"].flatMap(directory =>
  readdirSync(join(root, directory)).filter(file => file.endsWith(".js")).map(file => `${directory}/${file}`));

test("both locale catalogs cover every UI, API error and manifest message with matching placeholders", () => {
  assert.deepEqual(Object.keys(catalogs.en).sort(), Object.keys(catalogs.pl).sort());
  const references = scripts.flatMap(file =>
    [...source(file).matchAll(/\bt\("([a-zA-Z]+)"/g)].map(match => match[1]));
  references.push(...[...source("options/index.html").matchAll(/data-i18n="([^"]+)"/g)].map(match => match[1]));
  references.push(...[...source("manifest.json").matchAll(/__MSG_([a-zA-Z]+)__/g)].map(match => match[1]));
  assert.equal(JSON.parse(source("manifest.json")).default_locale, "en");
  for (const key of references) {
    assert.ok(catalogs.en[key]?.message, key);
    assert.ok(catalogs.pl[key]?.message, key);
  }
  for (const [key, entry] of Object.entries(catalogs.en)) {
    assert.ok(entry.message.trim(), key);
    assert.ok(catalogs.pl[key].message.trim(), key);
    assert.deepEqual(entry.placeholders, catalogs.pl[key].placeholders, key);
    assert.deepEqual((entry.message.match(/\$[a-z]+\$/g) ?? []).sort(),
      (catalogs.pl[key].message.match(/\$[a-z]+\$/g) ?? []).sort(), key);
  }
});

test("modal, copy feedback, options and API errors use Polish or English with regional and default fallback", async () => {
  for (const locale of ["pl", "pl-PL", "en", "en-US", "de"]) {
    const language = locale.startsWith("pl") ? "pl" : "en";
    const tools = pageTools({ locale, sendMessage: () => ready });
    await tools.trigger.click();
    assert.equal(tools.dialog.lang, language);
    assert.equal(tools.upload.textContent, language === "pl" ? "Ponów pobieranie danych" : "Retry fetching data");
    assert.equal(tools.png.textContent, language === "pl" ? "Pobierz PNG" : "Download PNG");
    assert.equal(tools.textureCopy.textContent, language === "pl" ? "Kopiuj" : "Copy");
    await tools.signatureCopy.click();
    assert.equal(tools.status.textContent, language === "pl" ? "Skopiowano signature do schowka." : "Copied signature to the clipboard.");
    const options = optionsPage(locale, { apiKey: "test-key" });
    await flush();
    assert.equal(options.documentElement.lang, language);
    assert.equal(options.captions.clearCache.textContent, language === "pl" ? "Wyczyść cały cache" : "Clear all cache");
    for (const caption of Object.values(options.captions)) assert.ok(caption.textContent);
    const error = await background({ locale, replies: [{ status: 429, body: {}, headers: { "Retry-After": "12" } }] }).send({ type: "queueSkin" });
    assert.equal(error.error, language === "pl" ? "Limit zapytań MineSkin. Spróbuj ponownie za 12 s." : "MineSkin rate limit reached. Try again in 12 s.");
  }
});
