function createMineSkinDialog() {
    const t = chrome.i18n.getMessage;
    const dialog = document.createElement("dialog");
    dialog.lang = t("languageCode");
    dialog.id = "namemc-mineskin-dialog";
    dialog.setAttribute("aria-labelledby", "namemc-mineskin-title");

    const header = document.createElement("header");
    const title = document.createElement("h2");
    title.id = "namemc-mineskin-title";
    title.textContent = "MineSkin";

    const close = document.createElement("button");
    close.type = "button";
    close.className = "mineskin-close";
    close.textContent = "×";
    close.setAttribute("aria-label", t("closeModal"));
    header.append(title, close);

    const selectedLabel = document.createElement("p");
    selectedLabel.className = "mineskin-selected";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const resultPanel = document.createElement("div");
    const link = document.createElement("a");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = t("openSkin");

    const fields = document.createElement("div");
    const textureLabel = document.createElement("label");
    textureLabel.htmlFor = "namemc-mineskin-texture";
    textureLabel.textContent = t("textureLabel");
    const texture = document.createElement("input");
    texture.id = textureLabel.htmlFor;
    texture.type = "text";
    texture.readOnly = true;
    texture.spellcheck = false;

    const signatureLabel = document.createElement("label");
    signatureLabel.htmlFor = "namemc-mineskin-signature";
    signatureLabel.textContent = t("signatureLabel");
    const signature = document.createElement("input");
    signature.id = signatureLabel.htmlFor;
    signature.type = "text";
    signature.readOnly = true;
    signature.spellcheck = false;

    const copyButtons = [];
    for (const [input, label, name] of [[texture, textureLabel, "texture"], [signature, signatureLabel, "signature"]]) {
        const row = document.createElement("div");
        row.className = "mineskin-value";
        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "btn btn-secondary";
        copy.textContent = t("copy");
        copy.setAttribute("aria-label", t("copyField", name));
        copyButtons.push({input, button: copy, name});
        row.append(input, copy);
        fields.append(label, row);
    }
    resultPanel.append(link, fields);

    const actions = document.createElement("div");
    actions.className = "mineskin-actions";

    const upload = document.createElement("button");
    upload.type = "button";
    upload.className = "btn btn-success";
    upload.textContent = t("upload");

    const download = document.createElement("button");
    download.type = "button";
    download.className = "btn btn-secondary";
    download.textContent = t("download");

    const settings = document.createElement("a");
    settings.href = chrome.runtime.getURL("options/index.html");
    settings.textContent = t("settingsLink");
    actions.append(upload, download, settings);
    dialog.append(header, selectedLabel, status, resultPanel, actions);

    return {
        dialog, close, selectedLabel, status, resultPanel, link, fields, texture, signature,
        upload, download, settings, copyButtons
    };
}
