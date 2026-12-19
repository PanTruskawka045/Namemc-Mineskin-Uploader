const assert = require("node:assert/strict");
const { test } = require("node:test");
const { existsSync } = require("node:fs");
const { dirname, join } = require("node:path");
const { root, source } = require("./helpers/fixtures.cjs");

test("manifest loads existing files and limits access to NameMC and the MineSkin API", () => {
  const manifest = JSON.parse(source("manifest.json"));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ["storage", "downloads"]);
  assert.deepEqual(manifest.host_permissions, ["https://api.mineskin.org/*"]);
  assert.deepEqual(manifest.content_scripts[0].matches, ["https://*.namemc.com/skin/*", "https://*.namemc.com/profile/*"]);
  for (const file of [manifest.background.service_worker, manifest.options_ui.page,
    ...manifest.content_scripts[0].js, ...manifest.content_scripts[0].css]) {
    assert.ok(existsSync(join(root, file)), file);
  }
  const optionsDirectory = dirname(manifest.options_ui.page);
  for (const [, file] of source(manifest.options_ui.page).matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
    assert.ok(existsSync(join(root, optionsDirectory, file)), file);
  }
});
