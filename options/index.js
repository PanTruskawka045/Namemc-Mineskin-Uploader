const t = chrome.i18n.getMessage;
document.documentElement.lang = t("languageCode");
for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = t(element.getAttribute("data-i18n"));
}

const form = document.getElementById("settings-form");
const input = document.getElementById("api-key");
const save = document.getElementById("save");
const status = document.getElementById("status");
const clearCache = document.getElementById("clear-cache");
const cacheStatus = document.getElementById("cache-status");

async function loadKey() {
    try {
        await chrome.storage.local.setAccessLevel({accessLevel: "TRUSTED_CONTEXTS"});
        const {apiKey = ""} = await chrome.storage.local.get("apiKey");
        input.value = apiKey;
        input.disabled = false;
        save.disabled = false;
        clearCache.disabled = false;
    } catch {
        status.textContent = t("settingsReadFailed");
    }
}

form.addEventListener("submit", async event => {
    event.preventDefault();
    const apiKey = input.value.trim();
    if (/\s/.test(apiKey)) {
        status.textContent = t("apiKeyInvalid");
        input.focus();
        return;
    }
    save.disabled = true;
    try {
        if (apiKey) {
            await chrome.storage.local.set({apiKey});
        } else {
            await chrome.storage.local.remove("apiKey");
        }
        input.value = apiKey;
        status.textContent = apiKey ? t("apiKeySaved") : t("apiKeyRemoved");
    } catch {
        status.textContent = t("settingsSaveFailed");
    } finally {
        save.disabled = false;
    }
});

clearCache.addEventListener("click", async () => {
    clearCache.disabled = true;
    try {
        const stored = await chrome.storage.local.get(null);
        const keys = Object.keys(stored).filter(key => key.startsWith("skin:"));
        await chrome.storage.local.remove(keys);
        cacheStatus.textContent = t("cacheCleared");
    } catch {
        cacheStatus.textContent = t("cacheClearFailed");
    } finally {
        clearCache.disabled = false;
    }
});

loadKey();
