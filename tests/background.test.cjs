const assert = require("node:assert/strict");
const { test } = require("node:test");
const { background } = require("./helpers/background.cjs");
const { skinId, uuid, texture, signature, skinData, ready, sender } = require("./helpers/fixtures.cjs");

test("missing key opens settings only on demand and never calls the API", async () => {
  const app = background({ key: "" });
  assert.equal((await app.send({ type: "queueSkin" })).needsApiKey, true);
  assert.equal(app.access, "TRUSTED_CONTEXTS");
  assert.equal(app.opened, false);
  assert.equal((await app.send({ type: "openOptions" })).ok, true);
  assert.equal(app.opened, true);
  assert.equal(app.calls.length, 0);
});

test("untrusted senders and unsafe job IDs cannot trigger authenticated requests", async () => {
  const app = background();
  for (const change of [
    { url: "https://namemc.com.evil.example/skin/" + skinId },
    { url: "http://namemc.com/skin/" + skinId },
    { url: "https://namemc.com/profile/player/followers" },
    { url: undefined }, { id: "other-extension" }, { frameId: 1 }, { tab: undefined }
  ]) {
    assert.equal((await app.send({ type: "queueSkin" }, { ...sender, ...change })).ok, false);
  }
  for (const jobId of ["../skins", "abc?key=value", "", 123, null]) {
    assert.equal((await app.send({ type: "getJob", jobId })).ok, false);
  }
  assert.equal(app.calls.length, 0);
});

test("queue request derives the PNG from the sender URL and returns texture/signature without the credential", async () => {
  const app = background({ replies: [{ body: { success: true, skin: skinData } }] });
  const result = await app.send({ type: "queueSkin", url: "https://evil.example/skin.png" });
  assert.deepEqual(result, ready);
  const { url, options } = app.calls[0];
  assert.equal(url, "https://api.mineskin.org/v2/queue");
  assert.equal(options.method, "POST");
  assert.equal(options.headers.Authorization, "Bearer test-key");
  assert.equal(options.redirect, "error");
  assert.equal(options.credentials, "omit");
  assert.deepEqual(JSON.parse(options.body), {
    url: `https://s.namemc.com/i/${skinId}.png`, name: `NameMC ${skinId}`, visibility: "unlisted"
  });
});

test("queued and completed jobs follow the v2 API response shapes", async () => {
  for (const status of ["waiting", "active", "processing"]) {
    const app = background({ replies: [
      { status: 202, body: { success: true, job: { id: "job-123", status } } },
      { body: { success: true, job: { id: "job-123", status: "completed", result: uuid } } },
      { body: { skin: skinData } }
    ] });
    assert.deepEqual(await app.send({ type: "queueSkin" }), { ok: true, jobId: "job-123" });
    assert.equal((await app.send({ type: "getJob", jobId: "job-123" })).skinUrl, `https://mineskin.org/skins/${uuid}`);
    assert.equal(app.calls[1].url, "https://api.mineskin.org/v2/queue/job-123");
    assert.equal(app.calls[1].options.method, "GET");
    assert.equal(app.calls[1].options.body, undefined);
  }
});

test("simultaneous uploads share one job per skin across tabs and both callers can poll it", async () => {
  const otherId = "241d5780cc237aee";
  const profile = { ...sender, tab: { id: 2 }, url: "https://namemc.com/profile/NotA_Dawg.1" };
  const app = background({ replies: [
    { status: 202, body: { success: true, job: { id: "job-123", status: "waiting" } } },
    { status: 202, body: { success: true, job: { id: "job-other", status: "waiting" } } },
    { body: { success: true, job: { id: "job-123", status: "completed", result: uuid }, skin: skinData } }
  ] });
  const [first, second, other] = await Promise.all([
    app.send({ type: "queueSkin" }),
    app.send({ type: "queueSkin", skinId: skinId.toUpperCase() }, profile),
    app.send({ type: "queueSkin", skinId: otherId }, profile)
  ]);
  assert.deepEqual(first, { ok: true, jobId: "job-123" });
  assert.deepEqual(second, first);
  assert.deepEqual(other, { ok: true, jobId: "job-other" });
  assert.equal(app.calls.filter(call => call.options.method === "POST").length, 2);
  assert.deepEqual(app.storage[`skin:${skinId}`], { jobId: "job-123" });
  assert.deepEqual(await app.send({ type: "getJob", jobId: first.jobId }), ready);
  assert.deepEqual(await app.send({ type: "getJob", jobId: second.jobId, skinId }, profile), ready);
  assert.deepEqual(app.storage[`skin:${otherId}`], { jobId: "job-other" });
});

test("an unsuccessful shared upload releases the pending request for a retry", async () => {
  for (const reply of [new TypeError("Network failed"), { status: 503, body: "Unavailable" }]) {
    const app = background({ replies: [reply, { body: { success: true, skin: skinData } }] });
    const results = await Promise.all([app.send({ type: "queueSkin" }), app.send({ type: "queueSkin" })]);
    assert.equal(results[0].ok, false);
    assert.deepEqual(results[1], results[0]);
    assert.equal(app.calls.length, 1);
    assert.deepEqual(await app.send({ type: "queueSkin" }), ready);
    assert.equal(app.calls.length, 2);
  }
});

test("auth failures, non-JSON rate limits, job failures, bad responses and network errors are reported", async () => {
  const cases = [
    [{ status: 401, body: "Unauthorized" }, /klucz API/],
    [{ status: 403, body: {} }, /uprawnienia/],
    [{ status: 429, body: "Too many requests", headers: { "Retry-After": "12" } }, /12 s/],
    [{ status: 503, body: "Unavailable" }, /HTTP 503/],
    [{ body: { job: { status: "failed" } } }, /nie mógł/],
    [{ body: { skin: { uuid: "javascript:alert(1)" } } }, /nieznany status/],
    [new TypeError("Network failed"), /Zadanie mogło zostać przyjęte/]
  ];
  for (const [reply, expected] of cases) {
    const result = await background({ replies: [reply] }).send({ type: "queueSkin" });
    assert.equal(result.ok, false);
    assert.match(result.error, expected);
    assert.ok(!JSON.stringify(result).includes("test-key"));
  }
});

test("completed links survive a worker restart and are shared between skin and profile pages without an API key", async () => {
  const app = background({ replies: [{ body: { success: true, skin: skinData } }] });
  await app.send({ type: "queueSkin" });
  delete app.storage.apiKey;
  const restarted = background({ storage: app.storage });
  const expected = ready;
  assert.deepEqual(await restarted.send({ type: "getSkin" }), expected);
  assert.deepEqual(await restarted.send({ type: "queueSkin", skinId }, {
    ...sender, url: "https://namemc.com/profile/NotA_Dawg.1"
  }), expected);
  assert.equal(restarted.calls.length, 0);
});

test("refresh resumes the saved job and rejects associating another job with this skin", async () => {
  const app = background({ replies: [{ status: 202, body: { job: { id: "job-123", status: "waiting" } } }] });
  await app.send({ type: "queueSkin" });
  const restarted = background({ storage: app.storage, replies: [
    { body: { job: { id: "job-123", status: "completed", result: uuid }, skin: skinData } }
  ] });
  assert.deepEqual(await restarted.send({ type: "getSkin" }), { ok: true, jobId: "job-123" });
  assert.deepEqual(await restarted.send({ type: "queueSkin" }), { ok: true, jobId: "job-123" });
  assert.equal((await restarted.send({ type: "getJob", jobId: "other-job" })).ok, false);
  assert.equal(restarted.calls.length, 0);
  assert.equal((await restarted.send({ type: "getJob", jobId: "job-123" })).skinUrl, `https://mineskin.org/skins/${uuid}`);
  assert.deepEqual(app.storage[`skin:${skinId}`], { skinUrl: ready.skinUrl, texture, signature });
});

test("profile skin IDs are validated and PNG downloads do not need a key or call MineSkin", async () => {
  const app = background({ key: "" });
  const profile = { ...sender, url: "https://namemc.com/profile/NotA_Dawg.1" };
  for (const id of [null, "../other", "https://evil.example/skin.png", 123]) {
    assert.equal((await app.send({ type: "downloadSkin", skinId: id }, profile)).ok, false);
  }
  assert.equal((await app.send({ type: "downloadSkin", skinId: skinId.toUpperCase() }, profile)).ok, true);
  assert.deepEqual(app.downloads, [{ url: `https://s.namemc.com/i/${skinId}.png`, filename: `namemc-${skinId}.png` }]);
  assert.equal(app.calls.length, 0);
});

test("failed jobs can be retried, other cache entries remain intact, and write failures preserve the result link", async () => {
  const otherId = "241d5780cc237aee";
  for (const failure of [
    { body: { success: true, job: { status: "failed" } } },
    { status: 500, body: { success: false, job: { status: "failed" } } },
    { body: { success: false, job: { status: "failed" } } },
    { status: 500, body: { success: false, errors: [{ code: "job_failed" }] } },
    { body: { success: false, errors: [{ code: "job_failed" }] } }
  ]) {
    const storage = { apiKey: "test-key", [`skin:${skinId}`]: { jobId: "job-123" }, [`skin:${otherId}`]: { skinUrl: `https://mineskin.org/skins/${uuid}` } };
    const app = background({ storage, replies: [failure, { body: { success: true, skin: skinData } }] });
    assert.equal((await app.send({ type: "getJob", jobId: "job-123" })).ok, false);
    assert.equal(storage[`skin:${skinId}`], undefined);
    assert.deepEqual(await app.send({ type: "queueSkin" }), ready);
    assert.equal(app.calls.filter(call => call.options.method === "POST").length, 1);
    assert.equal(storage[`skin:${otherId}`].skinUrl, `https://mineskin.org/skins/${uuid}`);
  }
  const failed = background({ failWrites: true, replies: [{ body: { skin: skinData } }] });
  const result = await failed.send({ type: "queueSkin" });
  assert.equal(result.skinUrl, `https://mineskin.org/skins/${uuid}`);
  assert.match(result.warning, /Nie udało się zapamiętać/);
});

test("temporary polling errors preserve the saved job instead of submitting another upload", async () => {
  for (const failure of [
    new TypeError("Network failed"),
    { status: 401, body: { success: false } },
    { status: 403, body: { success: false } },
    { status: 429, body: { success: false } },
    { status: 500, body: { success: false, errors: [{ code: "internal_error" }] } },
    { status: 503, body: "Unavailable" }
  ]) {
    const storage = { apiKey: "test-key", [`skin:${skinId}`]: { jobId: "job-123" } };
    const app = background({ storage, replies: [failure] });
    assert.equal((await app.send({ type: "getJob", jobId: "job-123" })).ok, false);
    assert.deepEqual(storage[`skin:${skinId}`], { jobId: "job-123" });
    assert.deepEqual(await app.send({ type: "queueSkin" }), { ok: true, jobId: "job-123" });
    assert.equal(app.calls.length, 1);
  }
});

test("old cached links are enriched with texture/signature without submitting the PNG again", async () => {
  const app = background({ key: "", storage: { [`skin:${skinId}`]: { skinUrl: ready.skinUrl } },
    replies: [{ body: { skin: skinData } }] });
  assert.deepEqual(await app.send({ type: "getSkin" }), ready);
  assert.equal(app.calls.length, 1);
  assert.equal(app.calls[0].url, `https://api.mineskin.org/v2/skins/${uuid}`);
  assert.equal(app.calls[0].options.method, "GET");
  assert.equal(app.calls[0].options.headers.Authorization, undefined);
  assert.deepEqual(await app.send({ type: "getSkin" }), ready);
  assert.equal(app.calls.length, 1);
});

test("failed texture lookup preserves the cached link and permits a retry", async () => {
  const app = background({ replies: [
    { body: { skin: { uuid } } }, { status: 503, body: {} }, { body: { skin: skinData } }
  ] });
  const result = await app.send({ type: "queueSkin" });
  assert.equal(result.skinUrl, ready.skinUrl);
  assert.match(result.warning, /texture\/signature/);
  assert.equal(app.storage[`skin:${skinId}`].skinUrl, ready.skinUrl);
  assert.deepEqual(await app.send({ type: "queueSkin" }), ready);
  assert.equal(app.calls.filter(call => call.options.method === "POST").length, 1);
});
