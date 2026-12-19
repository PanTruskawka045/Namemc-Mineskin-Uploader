function findNameMcViewer() {
    const viewer = document.querySelector("canvas.skin-3d[data-id]");
    const frame = viewer?.closest(".position-relative") ?? viewer?.parentElement;
    if (!viewer || !frame) return false;

    const reference = frame.querySelector("#elytra-btn") ?? frame.querySelector("#play-pause-btn");
    let controls = reference?.closest(".position-absolute")
        ?? frame.querySelector(".position-absolute.top-0.end-0");
    if (!controls) {
        controls = document.createElement("div");
        controls.className = "position-absolute top-0 end-0 m-1 d-flex flex-column";
        frame.append(controls);
    }
    return {viewer, controls, reference};
}

function createMineSkinLauncher({controls, reference}) {
    const t = chrome.i18n.getMessage;
    const trigger = document.createElement("button");
    trigger.id = "namemc-mineskin-button";
    trigger.type = "button";
    trigger.className = "btn btn-secondary m-1 btn-icon";
    trigger.title = "MineSkin";
    trigger.setAttribute("aria-label", t("launcherLabel"));
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", "namemc-mineskin-dialog");
    const icon = document.createElement("i");
    icon.className = "fa-solid fa-cloud-arrow-up";
    icon.setAttribute("aria-hidden", "true");
    trigger.append(icon);

    const controlRow = document.createElement("div");
    controlRow.append(trigger);
    if (reference) {
        const anchor = reference.parentElement === controls
            ? reference
            : reference.closest("form") ?? reference.parentElement;
        anchor.after(controlRow);
    } else {
        controls.append(controlRow);
    }
    return trigger;
}
