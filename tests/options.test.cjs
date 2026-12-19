const assert = require("node:assert/strict");
const { test } = require("node:test");
const { optionsPage } = require("./helpers/options.cjs");
const { ready } = require("./helpers/fixtures.cjs");

test("settings persist a key and clear the whole skin cache without deleting the key or other settings", async () => {
  const values = { apiKey: "old-key", "skin:first": ready, "skin:pending": { jobId: "job-123" }, otherSetting: true };
  const { nodes, local } = optionsPage("pl", values);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nodes["api-key"].value, "old-key");
  assert.equal(nodes.save.disabled, false);
  const submit = async value => {
    nodes["api-key"].value = value;
    await nodes["settings-form"].submit({ preventDefault() {} });
  };
  await submit(" Bearer bad-key ");
  assert.equal(values.apiKey, "old-key");
  await submit(" new-key ");
  assert.equal(values.apiKey, "new-key");
  await nodes["clear-cache"].click();
  assert.deepEqual(values, { apiKey: "new-key", otherSetting: true });
  assert.match(nodes["cache-status"].textContent, /Cache został wyczyszczony/);
  local.remove = async () => { throw new Error("Remove failed"); };
  await nodes["clear-cache"].click();
  assert.match(nodes["cache-status"].textContent, /Nie udało/);
  assert.equal(nodes["clear-cache"].disabled, false);
  local.remove = async key => { delete values[key]; };
  local.set = async () => { throw new Error("Write failed"); };
  await submit("another-key");
  assert.equal(values.apiKey, "new-key");
  assert.match(nodes.status.textContent, /Nie udało/);
  assert.equal(nodes.save.disabled, false);
  await submit(" ");
  assert.equal(values.apiKey, undefined);
});
