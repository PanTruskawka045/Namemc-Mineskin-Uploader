const assert = require("node:assert/strict");
const { test } = require("node:test");
const { pageTools } = require("./helpers/content.cjs");
const { skinId, texture, signature, ready, flush } = require("./helpers/fixtures.cjs");

test("the launcher follows the Elytra row in both nested skin controls and flat profile controls", () => {
  for (const nestedControls of [false, true]) {
    const tools = pageTools({ nestedControls, sendMessage: () => ({ ok: true }) });
    assert.equal(tools.trigger.type, "button");
    assert.equal(tools.dialog.open, false);
  }
});

test("one viewer button opens a modal, polls and displays texture/signature without reading the API key", async () => {
  const replies = [{ ok: true }, { ok: true, jobId: "job-123" }, ready];
  const tools = pageTools({ sendMessage: () => replies.shift() });
  assert.equal(tools.messages.length, 0);
  assert.equal(tools.dialog.open, false);
  assert.equal(tools.trigger.getAttribute("aria-haspopup"), "dialog");
  await tools.trigger.click();
  assert.equal(tools.dialog.open, true);
  assert.equal(tools.upload.disabled, false);
  await tools.upload.click();
  assert.deepEqual(tools.messages, [
    { type: "getSkin", skinId }, { type: "queueSkin", skinId }, { type: "getJob", skinId, jobId: "job-123" }
  ]);
  assert.equal(tools.link.href, ready.skinUrl);
  assert.equal(tools.textureField.value, texture);
  assert.equal(tools.signatureField.value, signature);
  assert.equal(tools.textureField.readOnly, true);
  assert.equal(tools.textureField.tag, "input");
  assert.equal(tools.textureField.type, "text");
  assert.equal(tools.signatureField.tag, "input");
  assert.equal(tools.signatureField.type, "text");
  assert.equal(tools.fields.hidden, false);
  assert.equal(tools.upload.hidden, true);
  tools.close.click();
  assert.equal(tools.dialog.open, false);
});

test("missing key hides upload and the configuration link opens the extension settings", async () => {
  const tools = pageTools({ sendMessage: message => message.type === "openOptions"
    ? { ok: true } : { ok: false, needsApiKey: true, error: "Brak klucza API" } });
  await tools.trigger.click();
  assert.equal(tools.upload.hidden, true);
  assert.match(tools.status.textContent, /Brak klucza/);
  assert.match(tools.settings.href, /options\/index\.html$/);
  await tools.settings.click({ preventDefault() {} });
  assert.deepEqual(tools.messages.at(-1), { type: "openOptions" });
});

test("profile modal follows the viewer and downloads the selected PNG", async () => {
  const otherId = "241d5780cc237aee";
  const tools = pageTools({ pathname: "/profile/NotA_Dawg.1", sendMessage: message =>
    message.type === "getSkin" && message.skinId === skinId ? ready : { ok: true } });
  await tools.trigger.click();
  assert.equal(tools.upload.hidden, true);
  tools.close.click();
  tools.viewer.setAttribute("data-id", otherId);
  await tools.trigger.click();
  assert.equal(tools.upload.disabled, false);
  assert.equal(tools.upload.hidden, false);
  await tools.png.click();
  assert.deepEqual(tools.messages.at(-1), { type: "downloadSkin", skinId: otherId });
  await tools.upload.click();
  assert.deepEqual(tools.messages.at(-1), { type: "queueSkin", skinId: otherId });
  tools.viewer.setAttribute("data-id", skinId);
  await flush();
  assert.equal(tools.link.href, ready.skinUrl);
  assert.equal(tools.upload.hidden, true);
  tools.viewer.setAttribute("data-id", "invalid");
  assert.equal(tools.trigger.disabled, true);
  assert.equal(tools.png.disabled, true);
});

test("a delayed upload result cannot overwrite another viewer selection", async () => {
  let finishUpload;
  const otherId = "241d5780cc237aee";
  const otherReady = { ...ready, skinUrl: "https://mineskin.org/skins/0123456789abcdef0123456789abcdef", texture: "other-texture" };
  const tools = pageTools({ pathname: "/profile/NotA_Dawg.1", sendMessage: message => {
    if (message.type === "queueSkin") return new Promise(resolve => { finishUpload = resolve; });
    return message.skinId === otherId ? otherReady : { ok: true };
  } });
  await tools.trigger.click();
  const pending = tools.upload.click();
  tools.viewer.setAttribute("data-id", otherId);
  await flush();
  finishUpload(ready);
  await pending;
  assert.equal(tools.link.href, otherReady.skinUrl);
  assert.equal(tools.textureField.value, "other-texture");
});

test("returning from settings refreshes cache and key state without leaving upload disabled", async () => {
  const replies = [ready, { ok: true }];
  const tools = pageTools({ sendMessage: () => replies.shift() });
  await tools.trigger.click();
  assert.equal(tools.upload.hidden, true);
  tools.documentEvents.visibilitychange();
  await flush();
  assert.equal(tools.upload.hidden, false);
  assert.equal(tools.upload.disabled, false);
  assert.equal(tools.resultPanel.hidden, true);
});

test("copy buttons write the full matching value and allow manual copying when clipboard access fails", async () => {
  const copied = [];
  let blocked = false;
  const tools = pageTools({ sendMessage: () => ready, writeText: async value => {
    if (blocked) throw new Error("Clipboard denied");
    copied.push(value);
  } });
  await tools.trigger.click();
  await tools.textureCopy.click();
  await tools.signatureCopy.click();
  assert.deepEqual(copied, [texture, signature]);
  assert.match(tools.status.textContent, /Skopiowano signature/);
  assert.equal(tools.textureCopy.getAttribute("aria-label"), "Kopiuj texture");
  blocked = true;
  await tools.textureCopy.click();
  assert.equal(tools.textureField.selected, true);
  assert.equal(tools.textureCopy.disabled, false);
  assert.match(tools.status.textContent, /Ctrl\+C/);
  assert.deepEqual(copied, [texture, signature]);
});
