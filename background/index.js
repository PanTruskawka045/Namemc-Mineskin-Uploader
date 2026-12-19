const t = chrome.i18n.getMessage;

importScripts("mineskin-api.js", "skins.js", "messages.js");

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!["queueSkin", "getJob", "getSkin", "downloadSkin", "openOptions"].includes(message?.type)) return false;
    handleMessage(message, sender).then(sendResponse, () => {
        sendResponse({ok: false, error: t("operationFailed")});
    });
    return true;
});
