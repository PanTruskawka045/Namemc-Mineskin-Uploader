function bindMineSkinDialog(viewer, trigger, {pageSkinId, isProfile}) {
    const t = chrome.i18n.getMessage;
    const {
        dialog, close, selectedLabel, status, resultPanel, link, fields, texture, signature,
        upload, download, settings, copyButtons
    } = createMineSkinDialog();
    let selectedSkin;

    async function loadSkin(type, skin) {
        if (skin.busy) return;
        skin.busy = true;
        skin.complete = false;
        upload.disabled = true;
        upload.hidden = false;
        upload.textContent = t("upload");
        resultPanel.hidden = true;
        dialog.setAttribute("aria-busy", "true");
        status.textContent = type === "getSkin" ? t("readingSkin") : t("sendingSkin");
        try {
            let result = await chrome.runtime.sendMessage({type, skinId: skin.id});
            while (selectedSkin === skin && result?.ok && result.jobId) {
                status.textContent = t("waitingSkin");
                await new Promise(resolve => setTimeout(resolve, 2000));
                if (selectedSkin !== skin) return;
                status.textContent = t("receivingSkin");
                result = await chrome.runtime.sendMessage({type: "getJob", skinId: skin.id, jobId: result.jobId});
            }
            if (selectedSkin !== skin) return;
            if (!result?.ok) {
                status.textContent = result?.error ?? t("operationFailed");
                upload.hidden = Boolean(result?.needsApiKey);
                return;
            }
            if (!result.skinUrl) {
                status.textContent = t("readyToUpload");
                return;
            }
            link.href = result.skinUrl;
            resultPanel.hidden = false;
            texture.value = result.texture ?? "";
            signature.value = result.signature ?? "";
            skin.complete = Boolean(result.texture && result.signature);
            fields.hidden = !skin.complete;
            upload.hidden = skin.complete;
            upload.textContent = t("retryDetails");
            status.textContent = result.warning ?? t("skinReady");
        } catch {
            if (selectedSkin === skin) status.textContent = t("connectionLost");
        } finally {
            skin.busy = false;
            if (selectedSkin === skin) {
                upload.disabled = Boolean(skin.complete);
                dialog.setAttribute("aria-busy", "false");
            }
        }
    }

    function updateSelectedSkin() {
        const id = isProfile ? viewer.getAttribute("data-id")?.toLowerCase() : pageSkinId;
        if (selectedSkin && selectedSkin.id === id) return;
        selectedSkin = {id};
        const valid = typeof id === "string" && /^[a-f\d]{16}$/.test(id);
        trigger.disabled = !valid;
        upload.disabled = !valid;
        download.disabled = !valid;
        upload.hidden = false;
        upload.textContent = t("upload");
        resultPanel.hidden = true;
        texture.value = "";
        signature.value = "";
        selectedLabel.textContent = valid ? t("selectedSkin", id) : t("viewerSkinUnavailable");
        if (valid && dialog.open) loadSkin("getSkin", selectedSkin);
    }

    for (const {input, button: copy, name} of copyButtons) {
        copy.addEventListener("click", async () => {
            const skin = selectedSkin;
            copy.disabled = true;
            try {
                await navigator.clipboard.writeText(input.value);
                if (selectedSkin === skin) status.textContent = t("copied", name);
            } catch {
                if (selectedSkin === skin) {
                    input.focus();
                    input.select();
                    status.textContent = t("copyFailed");
                }
            } finally {
                copy.disabled = false;
            }
        });
    }

    trigger.addEventListener("click", () => {
        if (!dialog.open) dialog.showModal();
        return loadSkin("getSkin", selectedSkin);
    });
    close.addEventListener("click", () => dialog.close());
    upload.addEventListener("click", () => loadSkin("queueSkin", selectedSkin));

    settings.addEventListener("click", async event => {
        event.preventDefault();
        try {
            const result = await chrome.runtime.sendMessage({type: "openOptions"});
            if (!result?.ok) status.textContent = result?.error ?? t("openSettingsFailed");
        } catch {
            status.textContent = t("reloadPage");
        }
    });

    download.addEventListener("click", async () => {
        const skin = selectedSkin;
        download.disabled = true;
        try {
            const result = await chrome.runtime.sendMessage({type: "downloadSkin", skinId: skin.id});
            if (selectedSkin === skin && !result?.ok) status.textContent = result?.error ?? t("downloadFailed");
        } catch {
            if (selectedSkin === skin) status.textContent = t("downloadReloadFailed");
        } finally {
            if (selectedSkin === skin) download.disabled = false;
        }
    });

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden && dialog.open) loadSkin("getSkin", selectedSkin);
    });

    document.body.append(dialog);
    updateSelectedSkin();
    if (isProfile) {
        new MutationObserver(updateSelectedSkin).observe(viewer, {attributes: true, attributeFilter: ["data-id"]});
    }
}
