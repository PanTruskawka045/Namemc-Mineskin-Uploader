(() => {
    const pageSkinId = /^\/skin\/([a-f\d]{16})\/?$/i.exec(location.pathname)?.[1]?.toLowerCase();
    const isProfile = /^\/profile\/[^/]+\/?$/.test(location.pathname);
    if (!pageSkinId && !isProfile) return;

    function addTools() {
        if (document.getElementById("namemc-mineskin-button")) return true;
        const viewerControls = findNameMcViewer();
        if (!viewerControls) return false;

        const trigger = createMineSkinLauncher(viewerControls);
        bindMineSkinDialog(viewerControls.viewer, trigger, {pageSkinId, isProfile});
        return true;
    }

    if (!addTools()) {
        const observer = new MutationObserver(() => {
            if (addTools()) observer.disconnect();
        });
        observer.observe(document.documentElement, {childList: true, subtree: true});
    }
})();
