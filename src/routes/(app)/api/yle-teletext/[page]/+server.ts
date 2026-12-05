import { env } from "$env/dynamic/private";
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

const YLE_ENDPOINT = "https://external.api.yle.fi/v1/teletext/pages";

export const GET: RequestHandler = async ({ params, fetch }) => {
    const pageNumber = params.page.trim();
    if (!/^\d{1,3}$/.test(pageNumber)) {
        return json(
            { error: "Page number must be between 0 and 999." },
            { status: 400, headers: { "Cache-Control": "no-store" } }
        );
    }

    const appId = env.YLE_APP_ID?.trim();
    const appKey = env.YLE_APP_KEY?.trim();
    if (!appId || !appKey) {
        return json(
            { error: "Yle API credentials are not configured on the server." },
            { status: 500, headers: { "Cache-Control": "no-store" } }
        );
    }

    const url = new URL(`${YLE_ENDPOINT}/${encodeURIComponent(pageNumber)}.json`);
    url.searchParams.set("app_id", appId);
    url.searchParams.set("app_key", appKey);

    const upstream = await fetch(url.toString(), {
        headers: { Accept: "application/json" }
    });

    if (!upstream.ok) {
        const detail = await upstream.text();
        return json(
            {
                error: `Yle API returned HTTP ${upstream.status}${detail ? `: ${detail.slice(0, 160)}` : ""}`
            },
            { status: upstream.status, headers: { "Cache-Control": "no-store" } }
        );
    }

    const data = await upstream.json();
    return json(data, {
        headers: {
            "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=300"
        }
    });
};
