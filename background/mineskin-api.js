async function requestMineSkin(path, apiKey, body) {
    let response;
    let data;
    try {
        response = await fetch(`https://api.mineskin.org/v2${path}`, {
            method: body ? "POST" : "GET",
            headers: {
                ...(apiKey ? {Authorization: `Bearer ${apiKey}`} : {}),
                "Content-Type": "application/json",
                "MineSkin-User-Agent": "NameMC-MineSkin-Uploader/0.4.0"
            },
            body: body ? JSON.stringify(body) : undefined,
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.timeout(20000)
        });
        data = await response.json().catch(() => null);
    } catch {
        return {
            ok: false,
            error: body ? t("queueNoResponse") : t("dataReadFailed")
        };
    }
    if (response.status === 401 || response.status === 403) {
        return {ok: false, error: t("accessDenied")};
    }
    if (response.status === 429) {
        const retryAfter = Number(response.headers.get("Retry-After"));
        return {
            ok: false,
            error: Number.isFinite(retryAfter) && retryAfter > 0
                ? t("rateSeconds", String(Math.ceil(retryAfter)))
                : t("rateLimit")
        };
    }
    if (
        data?.job?.status === "failed" ||
        (Array.isArray(data?.errors) && data.errors.some(error => error?.code === "job_failed"))
    ) {
        return {ok: false, httpStatus: response.status, jobFailed: true, error: t("skinFailed")};
    }
    if (!response.ok || data?.success === false) {
        return {ok: false, httpStatus: response.status, error: t("requestFailed", String(response.status))};
    }
    return {ok: true, data};
}
