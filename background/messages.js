async function handleMessage(message, sender) {
    const page = new URL(sender.url);
    const pageSkinId = /^\/skin\/([a-f\d]{16})\/?$/i.exec(page.pathname)?.[1];
    const isProfile = /^\/profile\/[^/]+\/?$/.test(page.pathname);
    if (
        sender.id !== chrome.runtime.id || !sender.tab || sender.frameId !== 0 ||
        page.protocol !== "https:" || page.port ||
        !(page.hostname === "namemc.com" || page.hostname.endsWith(".namemc.com")) ||
        (!pageSkinId && !isProfile)
    ) {
        return {ok: false, error: t("pageOnly")};
    }
    if (message.type === "openOptions") {
        await chrome.runtime.openOptionsPage();
        return {ok: true};
    }

    const selectedId = pageSkinId ?? message.skinId;
    if (typeof selectedId !== "string" || !/^[a-f\d]{16}$/i.test(selectedId)) {
        return {ok: false, error: t("viewerSkinUnavailable")};
    }
    const skinId = selectedId.toLowerCase();
    if (message.type === "downloadSkin") {
        await chrome.downloads.download({
            url: `https://s.namemc.com/i/${skinId}.png`,
            filename: `namemc-${skinId}.png`
        });
        return {ok: true};
    }
    if (
        message.type === "getJob" &&
        (typeof message.jobId !== "string" || !/^[a-z\d_-]{1,128}$/i.test(message.jobId))
    ) {
        return {ok: false, error: t("invalidJob")};
    }

    return handleSkinRequest(message, skinId);
}
