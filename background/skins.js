const storageReady = chrome.storage.local.setAccessLevel({accessLevel: "TRUSTED_CONTEXTS"});
const pendingUploads = new Map();

function handleSkinRequest(message, skinId) {
    if (message.type !== "queueSkin") return processSkinRequest(message, skinId);
    if (!pendingUploads.has(skinId)) {
        const upload = processSkinRequest(message, skinId).finally(() => pendingUploads.delete(skinId));
        pendingUploads.set(skinId, upload);
    }
    return pendingUploads.get(skinId);
}

async function processSkinRequest(message, skinId) {
    await storageReady;
    const cacheKey = `skin:${skinId}`;
    const cached = (await chrome.storage.local.get(cacheKey))[cacheKey];
    if (typeof cached?.skinUrl === "string" && /^https:\/\/mineskin\.org\/skins\/[a-f\d]{32}$/.test(cached.skinUrl)) {
        if (
            typeof cached.texture === "string" && cached.texture &&
            typeof cached.signature === "string" && cached.signature
        ) {
            return {ok: true, skinUrl: cached.skinUrl, texture: cached.texture, signature: cached.signature};
        }
        const {apiKey} = await chrome.storage.local.get("apiKey");
        return resolveCompletedSkin(cacheKey, cached.skinUrl, undefined, apiKey);
    }
    if (message.type === "getJob" && cached?.jobId !== message.jobId) {
        return {ok: false, error: t("jobMismatch")};
    }

    const {apiKey} = await chrome.storage.local.get("apiKey");
    if (!apiKey) return {ok: false, error: t("missingApiKey"), needsApiKey: true};
    if (message.type === "getSkin" || message.type === "queueSkin") {
        if (typeof cached?.jobId === "string" && /^[a-z\d_-]{1,128}$/i.test(cached.jobId)) {
            return {ok: true, jobId: cached.jobId};
        }
        if (message.type === "getSkin") return {ok: true};
    }

    const isQueue = message.type === "queueSkin";
    const path = isQueue ? "/queue" : `/queue/${message.jobId}`;
    const body = isQueue ? {
        url: `https://s.namemc.com/i/${skinId}.png`,
        name: `NameMC ${skinId}`,
        visibility: "unlisted"
    } : undefined;
    const response = await requestMineSkin(path, apiKey, body);
    if (!response.ok) {
        if (response.jobFailed || response.httpStatus === 404) await chrome.storage.local.remove(cacheKey);
        return response;
    }
    const {data} = response;

    const uuid = data?.skin?.uuid ?? (data?.job?.status === "completed" ? data.job.result : undefined);
    if (typeof uuid === "string" && /^(?:[a-f\d]{32}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(uuid)) {
        const skinUrl = `https://mineskin.org/skins/${uuid.replaceAll("-", "").toLowerCase()}`;
        return resolveCompletedSkin(cacheKey, skinUrl, data.skin, apiKey);
    }
    if (
        ["waiting", "active", "processing"].includes(data?.job?.status) &&
        typeof data.job.id === "string" && /^[a-z\d_-]{1,128}$/i.test(data.job.id)
    ) {
        if (isQueue) {
            try {
                await chrome.storage.local.set({[cacheKey]: {jobId: data.job.id}});
            } catch {
                return {ok: false, error: t("jobSaveFailed")};
            }
        }
        return {ok: true, jobId: data.job.id};
    }
    return {ok: false, error: t("unknownJob")};
}

async function resolveCompletedSkin(cacheKey, skinUrl, skin, apiKey) {
    let warning;
    if (!skin?.texture?.data?.value || !skin?.texture?.data?.signature) {
        const response = await requestMineSkin(`/skins/${skinUrl.split("/").at(-1)}`, apiKey);
        if (!response.ok) {
            warning = t("textureLoadFailed", response.error);
        } else {
            skin = response.data?.skin;
        }
    }
    const texture = skin?.texture?.data?.value;
    const signature = skin?.texture?.data?.signature;
    const result = {skinUrl};
    if (typeof texture !== "string" || !texture || typeof signature !== "string" || !signature) {
        warning ??= t("textureMissing");
    } else {
        Object.assign(result, {texture, signature});
    }
    try {
        await chrome.storage.local.set({[cacheKey]: result});
        return {ok: true, ...result, ...(warning ? {warning} : {})};
    } catch {
        return {ok: true, ...result, warning: `${warning ? `${warning} ` : ""}${t("cacheSaveFailed")}`};
    }
}
