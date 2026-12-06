<script lang="ts">
    import { onMount, type Snippet } from "svelte";
    import { pushState, replaceState } from "$app/navigation";
    import * as CRT from "$lib/components/crt";
    import Button, { buttonVariants } from "$lib/components/ui/button/button.svelte";
    import { cn } from "$lib/utils.js";
    import { Input } from "$lib/components/ui/input";
    import * as Popover from "$lib/components/ui/popover";
    import * as Alert from "$lib/components/ui/alert";
    import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
    import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
    import BookmarkIcon from "@lucide/svelte/icons/bookmark";
    import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
    import CircleHelpIcon from "@lucide/svelte/icons/circle-help";
    import CloudSunIcon from "@lucide/svelte/icons/cloud-sun";
    import CopyIcon from "@lucide/svelte/icons/copy";
    import CheckIcon from "@lucide/svelte/icons/check";
    import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
    import NewspaperIcon from "@lucide/svelte/icons/newspaper";
    import PencilIcon from "@lucide/svelte/icons/pencil";
    import PlusIcon from "@lucide/svelte/icons/plus";
    import StarIcon from "@lucide/svelte/icons/star";
    import TrophyIcon from "@lucide/svelte/icons/trophy";
    import TvIcon from "@lucide/svelte/icons/tv";
    import ShrinkIcon from "@lucide/svelte/icons/shrink";
    import ExpandIcon from "@lucide/svelte/icons/expand";
    import AstroidIcon from "@lucide/svelte/icons/astroid";
    import SparklesIcon from "@lucide/svelte/icons/sparkles";
    import Monitor from "@lucide/svelte/icons/monitor";
    import MonitorOff from "@lucide/svelte/icons/monitor-off";
  import Title from "$lib/components/title.svelte";

    type FavoriteIcon =
        | "star"
        | "newspaper"
        | "cloud-sun"
        | "trophy"
        | "tv"
        | "sparkles"
        | "bookmark";

    type Favorite = {
        page: string;
        name: string;
        icon: FavoriteIcon;
    };

    type DialStep = {
        label: string;
        disabled?: boolean;
        onclick: () => void;
    };

    type DialOptions = {
        label: string;
        rotation: number;
        knobLabel: string;
        knobDisabled?: boolean;
        open: boolean;
        onOpenChange: (open: boolean) => void;
        onStep?: (direction: number) => void;
        onDragEnd?: () => void;
        prev: DialStep;
        next: DialStep;
        content: Snippet;
    };

    type NumberFormOptions = {
        id: string;
        label: string;
        ariaLabel: string;
        value: string;
        oninput: (value: string) => void;
        submitLabel: string;
        submitDisabled?: boolean;
        inputDisabled?: boolean;
        inline?: boolean;
        onsubmit: (event: SubmitEvent) => void;
    };

    type TeletextRun = {
        bg?: string;
        fg?: string;
        length?: string | number;
        Text?: string;
        charcode?: string;
        link?: string;
        size?: string;
        conceal?: string;
    };

    type PositionedRun = {
        run: TeletextRun;
        column: number;
        length: number;
        separated: boolean;
    };

    type TeletextLine = {
        number: string | number;
        Text?: string;
        run?: TeletextRun[] | TeletextRun;
    };

    type TeletextSubpage = {
        number: string;
        time?: string;
        content?: Array<{ type: string; line?: TeletextLine[] }>;
    };

    type TeletextResponse = {
        teletext?: {
            network?: string;
            page?: {
                number: string;
                name?: string;
                time?: string;
                prevpg?: string;
                nextpg?: string;
                subpagecount?: string;
                subpage?: TeletextSubpage[];
            };
        };
    };

    const defaultPage = "100";
    let pageInput = $state(defaultPage);
    let subpageInput = $state("1");

    let loading = $state(false);
    let error = $state("");
    let data = $state<TeletextResponse | null>(null);
    let pageDialRotation = $state(0);
    let subpageDialRotation = $state(0);
    let tuneOpen = $state(false);
    let subpageOpen = $state(false);
    let subpageEntry = $state("1");
    let copiedJson = $state(false);
    let copiedText = $state(false);
    let headingClicks = $state(0);
    let debugOpen = $state(false);
    let debugPasteOpen = $state(false);
    let debugJsonInput = $state("");
    let scanlines = $state(false);
    let bloom = $state(false);
    let aspect43 = $state(false);
    const favoriteIcons = {
        star: StarIcon,
        newspaper: NewspaperIcon,
        "cloud-sun": CloudSunIcon,
        trophy: TrophyIcon,
        tv: TvIcon,
        sparkles: SparklesIcon,
        bookmark: BookmarkIcon,
    } as const;

    const favoriteIconOptions: Array<{ id: FavoriteIcon; label: string }> = [
        { id: "star", label: "Star" },
        { id: "newspaper", label: "News" },
        { id: "cloud-sun", label: "Weather" },
        { id: "trophy", label: "Sports" },
        { id: "tv", label: "TV" },
        { id: "sparkles", label: "Art" },
        { id: "bookmark", label: "Bookmark" },
    ];

    let favorites = $state<Favorite[]>([]);
    let editingFavIndex = $state<number | null>(null);
    let addingFavSlot = $state<number | null>(null);
    let favoriteDraft = $state<Favorite>({ page: "", name: "", icon: "star" });
    let typedPageBuffer = $state("");
    let typedPageTimer: ReturnType<typeof setTimeout> | null = null;
    const DOUBLE_TAP_MS = 300;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchActive = false;
    let lastTapTime = 0;
    let lastTapSide: "left" | "right" | null = null;
    let lastTouchTapTime = 0;
    let suppressNextLinkClick = false;
    let pendingLinkTimer: ReturnType<typeof setTimeout> | null = null;
    let tourStep = $state<number | null>(null);
    let screenEl = $state<HTMLElement | null>(null);
    let pageDialEl = $state<HTMLElement | null>(null);
    let subpageDialEl = $state<HTMLElement | null>(null);
    let mobileControlsEl = $state<HTMLElement | null>(null);
    let favoritesEl = $state<HTMLElement | null>(null);
    let toolbarEl = $state<HTMLElement | null>(null);
    let helpBtnEl = $state<HTMLButtonElement | null>(null);
    let isDesktop = $state(true);
    let canGoForward = $state(true);

    const TOUR_STORAGE_KEY = "yle-teletext-tour-seen";
    const SETTINGS_STORAGE_KEY = "yle-teletext-settings";
    let settingsLoaded = $state(false);
    const tourSteps = [
        {
            title: "Page dial",
            body: "Click the dial to type in a page number. If you'd like to make a finer adjustment, drag the knob up/down or use the -/+ buttons.",
        },
        {
            title: "Subpage dial",
            body: "Use this dial to navigate between subpages (only available on some pages). You can flip through subpages instantly by pressing the -/+ buttons, clicking, or dragging this dial.",
        },
        {
            title: "Favorites",
            body: "Click + to pin up to 3 favorite pages with a custom name and icon. Click an active favorite again to edit or remove it.",
        },
        {
            title: "Tools",
            body: `
                These tools are available to you:
                <ul>
                    <li>Go Back/Forward</li>
                    <li>Copy Text or Open in Yle's viewer</li>
                    <li>Toggle Scanlines, Bloom, or 4:3 Mode</li>
                </ul>
                Feel free to experiment with them—it can't hurt! :)
            `,
        },
        {
            title: "Getting help",
            body: "Click ? anytime to reopen this guide.",
        },
    ];

    let tourAnchor = $derived.by(() => {
        if (tourStep === null) return null;
        if (tourStep === 0) {
            return pageDialEl?.offsetParent ? pageDialEl : mobileControlsEl ?? screenEl;
        }
        if (tourStep === 1) {
            return subpageDialEl?.offsetParent ? subpageDialEl : mobileControlsEl ?? screenEl;
        }
        if (tourStep === 2) return favoritesEl ?? screenEl;
        if (tourStep === 3) return toolbarEl ?? screenEl;
        return helpBtnEl;
    });

    const palette: Record<string, string> = {
        black: "rgb(0, 0, 0)",
        red: "rgb(255, 0, 0)",
        green: "rgb(0, 255, 0)",
        yellow: "rgb(255, 255, 0)",
        blue: "rgb(0, 0, 255)",
        magenta: "rgb(255, 0, 255)",
        cyan: "rgb(0, 253, 255)",
        white: "rgb(255, 255, 255)",
        gblack: "rgb(0, 0, 0)",
        gred: "rgb(255, 0, 0)",
        ggreen: "rgb(0, 255, 0)",
        gyellow: "rgb(255, 255, 0)",
        gblue: "rgb(0, 0, 255)",
        gmagenta: "rgb(255, 0, 255)",
        gcyan: "rgb(0, 253, 255)",
        gwhite: "rgb(255, 255, 255)",
    };

    let page = $derived(data?.teletext?.page);
    let subpages = $derived(page?.subpage ?? []);
    let activeSubpage = $derived(
        subpages.find((s) => String(s.number) === String(subpageInput)) ??
            subpages[0],
    );
    let activeSubpageIndex = $derived(
        subpages.findIndex(
            (s) => String(s.number) === String(activeSubpage?.number),
        ),
    );
    let yleViewerUrl = $derived.by(() => {
        const pageNum = page?.number;
        if (!pageNum) return undefined;
        const sub = activeSubpage?.number;
        const hash = sub && String(sub) !== "1" ? `#${encodeURIComponent(sub)}` : "";
        return `https://yle.fi/aihe/tekstitv?P=${encodeURIComponent(pageNum)}${hash}`;
    });
    let structuredContent = $derived(
        activeSubpage?.content?.find((c) => c.type === "structured"),
    );
    let allContent = $derived(
        activeSubpage?.content?.find((c) => c.type === "all"),
    );
    type SeparatedSpan = {
        fg: string;
        compact: string;
    };

    let separatedSpansByLine = $derived.by(() => {
        const map = new Map<string, SeparatedSpan[]>();
        for (const line of allContent?.line ?? []) {
            if (!line.Text?.includes("{SG}")) continue;
            map.set(String(line.number), extractSeparatedSpans(line.Text));
        }
        return map;
    });
    let lines = $derived((structuredContent?.line ?? []).slice(0, 24));
    let plainText = $derived.by(() => {
        const textContent = activeSubpage?.content?.find((c) => c.type === "text");
        if (!textContent?.line?.length) return "";
        return textContent.line
            .map((l) => (l.Text ?? "").trimEnd())
            .join("\n")
            .trimEnd();
    });

    function extractSeparatedSpans(allText: string): SeparatedSpan[] {
        const spans: SeparatedSpan[] = [];
        let separated = false;
        let mosaic = false;
        let fg = "white";
        let current = "";

        const flush = () => {
            const compact = current.replace(/\s+/g, "");
            if (compact) spans.push({ fg, compact });
            current = "";
        };

        for (const token of allText.split(/(\{[^}]+\})/)) {
            if (!token) continue;
            if (token.startsWith("{") && token.endsWith("}")) {
                const tag = token.slice(1, -1);
                if (tag === "SG") {
                    separated = true;
                } else if (tag === "CG") {
                    flush();
                    separated = false;
                } else if (/^G(Black|Red|Green|Yellow|Blue|Magenta|Cyan|White)$/i.test(tag)) {
                    const nextFg = tag.slice(1).toLowerCase();
                    if (nextFg !== fg || !mosaic) flush();
                    fg = nextFg;
                    mosaic = true;
                } else if (/^(Black|Red|Green|Yellow|Blue|Magenta|Cyan|White)$/i.test(tag)) {
                    flush();
                    fg = tag.toLowerCase();
                    mosaic = false;
                }
            } else if (separated && mosaic) {
                current += token;
            }
        }
        flush();
        return spans;
    }

    function asRuns(run: TeletextLine["run"]): TeletextRun[] {
        if (!run) return [];
        return Array.isArray(run) ? run : [run];
    }

    function runLength(run: TeletextRun): number {
        const raw = String(run.Text ?? "");
        const declaredLength = Number(run.length);
        return Math.max(
            0,
            Math.min(
                40,
                Number.isFinite(declaredLength) ? declaredLength : raw.length,
            ),
        );
    }

    function findSeparatedSlice(text: string, target: string): [number, number] | null {
        if (!target) return null;
        for (let start = 0; start < text.length; start++) {
            if (text[start] !== target[0]) continue;
            let ti = 0;
            let end = start;
            while (end < text.length && ti < target.length) {
                if (text[end] === target[ti]) {
                    ti++;
                    end++;
                } else if (/\s/.test(text[end])) {
                    end++;
                } else {
                    break;
                }
            }
            if (ti === target.length) return [start, end];
        }
        return null;
    }

    function lineRuns(line: TeletextLine): PositionedRun[] {
        let column = 1;
        const positionedRuns: PositionedRun[] = [];
        const sgSpans = separatedSpansByLine.get(String(line.number)) ?? [];
        let sgIndex = 0;
        let sgRemaining = sgSpans[0]?.compact ?? "";

        for (const run of asRuns(line.run)) {
            const remaining = 41 - column;
            if (remaining === 0) break;

            const length = Math.min(runLength(run), remaining);
            if (length === 0) continue;

            if (run.conceal === "true") {
                if (String(run.Text ?? "").trim() === "sn") {
                    const label = `${activeSubpage?.number ?? "1"}/${page?.subpagecount ?? subpages.length}`;
                    let startCol = column;
                    let spanLen = length;
                    const extra = label.length - spanLen;
                    const prev = positionedRuns.at(-1);
                    if (
                        extra > 0 &&
                        prev &&
                        prev.run.Text &&
                        prev.run.Text.endsWith(" ".repeat(extra))
                    ) {
                        prev.length -= extra;
                        prev.run = {
                            ...prev.run,
                            length: prev.length,
                            Text: prev.run.Text.slice(0, -extra),
                        };
                        startCol -= extra;
                        spanLen += extra;
                    }
                    positionedRuns.push({
                        run: { ...run, conceal: undefined, length: spanLen, Text: label.padStart(spanLen) },
                        column: startCol,
                        length: spanLen,
                        separated: false,
                    });
                } else {
                    positionedRuns.push({
                        run: { ...run, length, Text: " ".repeat(length) },
                        column,
                        length,
                        separated: false,
                    });
                }
                column += length;
                if (column > 40) break;
                continue;
            }

            let separated = false;
            const rawFg = String(run.fg ?? "white").toLowerCase();
            const runFg = rawFg.startsWith("g") && rawFg.slice(1) in palette ? rawFg.slice(1) : rawFg;
            const compact = String(run.Text ?? "").replace(/\s+/g, "");
            if (mosaicMask(run) === null && sgIndex < sgSpans.length && compact) {
                if (
                    runFg === sgSpans[sgIndex].fg &&
                    sgRemaining.startsWith(compact)
                ) {
                    separated = true;
                    sgRemaining = sgRemaining.slice(compact.length);
                    if (!sgRemaining) {
                        sgIndex++;
                        sgRemaining = sgSpans[sgIndex]?.compact ?? "";
                    }
                } else {
                    let matchedSplit = false;
                    for (let k = sgIndex; k < sgSpans.length; k++) {
                        if (sgSpans[k].fg !== runFg) continue;
                        const target = k === sgIndex ? sgRemaining : sgSpans[k].compact;
                        if (target.startsWith(compact)) {
                            separated = true;
                            sgIndex = k;
                            sgRemaining = target.slice(compact.length);
                            if (!sgRemaining) {
                                sgIndex++;
                                sgRemaining = sgSpans[sgIndex]?.compact ?? "";
                            }
                            matchedSplit = true;
                            break;
                        }
                        const text = runText({ ...run, length });
                        const slice = findSeparatedSlice(text, target);
                        if (slice) {
                            const [startIdx, endIdx] = slice;
                            if (startIdx > 0) {
                                positionedRuns.push({
                                    run: { ...run, length: startIdx, Text: text.slice(0, startIdx) },
                                    column,
                                    length: startIdx,
                                    separated: false,
                                });
                            }
                            const matchLen = endIdx - startIdx;
                            positionedRuns.push({
                                run: { ...run, length: matchLen, Text: text.slice(startIdx, endIdx) },
                                column: column + startIdx,
                                length: matchLen,
                                separated: true,
                            });
                            if (endIdx < text.length) {
                                positionedRuns.push({
                                    run: { ...run, length: text.length - endIdx, Text: text.slice(endIdx) },
                                    column: column + endIdx,
                                    length: text.length - endIdx,
                                    separated: false,
                                });
                            }
                            sgIndex = k + 1;
                            sgRemaining = sgSpans[sgIndex]?.compact ?? "";
                            column += length;
                            matchedSplit = true;
                            break;
                        }
                    }
                    if (matchedSplit && !separated) {
                        if (column > 40) break;
                        continue;
                    }
                }
            }

            positionedRuns.push({
                run: { ...run, length },
                column,
                length,
                separated,
            });
            column += length;
            if (column > 40) break;
        }

        return positionedRuns;
    }

    function runText(run: TeletextRun): string {
        const raw = String(run.Text ?? "");
        const length = runLength(run);
        return raw.length >= length ? raw.slice(0, length) : raw + " ".repeat(length - raw.length);
    }

    function color(name?: string): string {
        return (
            palette[String(name ?? "white").toLowerCase()] ?? "rgb(255, 255, 255)"
        );
    }

    function mosaicMask(run: TeletextRun): number | null {
        if (
            !String(run.fg ?? "")
                .toLowerCase()
                .startsWith("g")
        )
            return null;

        const code = run.charcode?.match(/^(?:0x)?([a-f\d]{1,4})h?$/i)?.[1];
        if (!code) return null;

        const characterCode = Number.parseInt(code, 16);
        if (characterCode >= 0x20 && characterCode <= 0x3f) {
            return characterCode - 0x20;
        }
        if (characterCode >= 0x60 && characterCode <= 0x7f) {
            return characterCode - 0x40;
        }
        return null;
    }

    function charMosaicMask(char: string): number | null {
        const characterCode = char.codePointAt(0);
        if (characterCode === undefined) return null;
        if (characterCode >= 0x20 && characterCode <= 0x3f) {
            return characterCode - 0x20;
        }
        if (characterCode >= 0x60 && characterCode <= 0x7f) {
            return characterCode - 0x40;
        }
        return null;
    }

    function mosaicImage(mask: number, fill: string, separated = false): string {
        if (mask === 0) return "none";
        let rects = "";
        for (let cell = 0; cell < 6; cell++) {
            if (((mask >> cell) & 1) === 0) continue;
            const x = cell % 2;
            const y = Math.floor(cell / 2);
            rects += separated
                ? `<rect x='${x * 10 + 1}' y='${y * 10 + 1}' width='8' height='8'/>`
                : `<rect x='${x}' y='${y}' width='1' height='1'/>`;
        }
        const viewBox = separated ? "0 0 20 30" : "0 0 2 3";
        const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${viewBox}' preserveAspectRatio='none' shape-rendering='crispEdges' fill='${fill}'>${rects}</svg>`;
        return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }

    function isDoubleHeight(run: TeletextRun): boolean {
        return Boolean(run.Text) && /double\s*height/i.test(String(run.size ?? ""));
    }

    function isPageLink(link?: string): boolean {
        return /^\d{1,3}$/.test(String(link ?? ""));
    }

    function isExternalLink(link?: string): boolean {
        if (!link) return false;
        try {
            const url = new URL(link);
            return url.protocol === "https:" || url.protocol === "http:";
        } catch {
            return false;
        }
    }

    type NavigationLike = {
        canGoForward?: boolean;
        back?: () => void;
        forward?: () => void;
        addEventListener?: (type: string, listener: () => void) => void;
        removeEventListener?: (type: string, listener: () => void) => void;
    };

    function getNavigation(): NavigationLike | undefined {
        return (window as Window & { navigation?: NavigationLike }).navigation;
    }

    function updateNavState() {
        const nav = getNavigation();
        canGoForward = nav ? Boolean(nav.canGoForward) : true;
    }

    function back() {
        const nav = getNavigation();
        if (nav?.back) {
            nav.back();
        } else {
            window.history.back();
        }
    }

    function forward() {
        const nav = getNavigation();
        if (nav?.forward) {
            nav.forward();
        } else {
            window.history.forward();
        }
    }

    function syncUrl(
        pageNum: string,
        subpageNum: string,
        mode: "push" | "replace" = "push",
    ) {
        const url = new URL(window.location.href);
        url.searchParams.set("page", pageNum);
        url.searchParams.set("subpage", subpageNum);
        try {
            if (mode === "push") {
                pushState(url, {});
            } else {
                replaceState(url, {});
            }
        } catch {
            if (mode === "push") {
                window.history.pushState(window.history.state, "", url);
            } else {
                window.history.replaceState(window.history.state, "", url);
            }
        }
        updateNavState();
    }

    function handleHeadingClick() {
        headingClicks++;
        if (headingClicks >= 5) {
            debugOpen = !debugOpen;
            headingClicks = 0;
        }
    }

    async function copyToClipboard(text: string) {
        if (window.isSecureContext && navigator.clipboard?.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch {}
        }
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.pointerEvents = "none";
        document.body.appendChild(textarea);
        textarea.select();
        textarea.setSelectionRange(0, text.length);
        let ok = false;
        try {
            ok = document.execCommand("copy");
        } finally {
            document.body.removeChild(textarea);
        }
        return ok;
    }

    async function copyJson() {
        if (!data) return;
        if (await copyToClipboard(JSON.stringify(data, null, 2))) {
            copiedJson = true;
            setTimeout(() => (copiedJson = false), 2000);
        }
    }

    async function copyText() {
        if (!plainText) return;
        if (await copyToClipboard(plainText)) {
            copiedText = true;
            setTimeout(() => (copiedText = false), 2000);
        }
    }

    function openFavoriteEditor(target: number | "new", slot?: number) {
        if (target === "new") {
            editingFavIndex = null;
            addingFavSlot = slot ?? 0;
            favoriteDraft = {
                page: page?.number ?? pageInput ?? "100",
                name: "",
                icon: "star",
            };
        } else {
            addingFavSlot = null;
            editingFavIndex = target;
            favoriteDraft = { ...favorites[target] };
        }
    }

    function saveFavorite(event: SubmitEvent) {
        event.preventDefault();
        const trimmedPage = favoriteDraft.page.trim();
        if (!/^\d{1,3}$/.test(trimmedPage)) return;
        const entry: Favorite = {
            page: trimmedPage,
            name: favoriteDraft.name.trim(),
            icon: favoriteDraft.icon in favoriteIcons ? favoriteDraft.icon : "star",
        };
        if (addingFavSlot !== null) {
            favorites = [...favorites, entry];
        } else if (editingFavIndex !== null) {
            favorites = favorites.map((f, i) => (i === editingFavIndex ? entry : f));
        }
        editingFavIndex = null;
        addingFavSlot = null;
    }

    function removeFavorite(index: number) {
        favorites = favorites.filter((_, i) => i !== index);
        editingFavIndex = null;
        addingFavSlot = null;
    }

    function applyTeletextJson(
        json: TeletextResponse,
        desiredSubpage = "1",
        fallbackPage = pageInput,
        pushHistory = true,
    ) {
        if (!json?.teletext?.page?.subpage?.length) {
            throw new Error(
                "The response did not contain a teletext page with subpages.",
            );
        }

        data = json;
        pageInput = String(json.teletext.page.number ?? fallbackPage);
        const matchedSubpage = json.teletext.page.subpage.find(
            (s) => String(s.number) === String(desiredSubpage),
        );
        subpageInput = String(
            matchedSubpage?.number ?? json.teletext.page.subpage[0]?.number ?? "1",
        );
        syncUrl(pageInput, subpageInput, pushHistory ? "push" : "replace");
        try {
            if (!localStorage.getItem(TOUR_STORAGE_KEY) && tourStep === null) {
                tourStep = 0;
            }
        } catch {
            // Ignore storage errors in restricted contexts.
        }
    }

    function loadDebugJson(event: SubmitEvent) {
        event.preventDefault();
        error = "";
        try {
            const parsed = JSON.parse(debugJsonInput) as TeletextResponse;
            applyTeletextJson(parsed, "1", pageInput, false);
            debugPasteOpen = false;
            debugJsonInput = "";
        } catch (e) {
            error = e instanceof Error ? e.message : "Invalid teletext JSON.";
        }
    }

    async function fetchPage(
        target = pageInput,
        desiredSubpage = "1",
        pushHistory = true,
    ) {
        const pageNumber = String(target).trim();
        if (!/^\d{1,3}$/.test(pageNumber)) {
            error = "Enter a page number between 0 and 999.";
            return;
        }

        loading = true;
        error = "";

        try {
            const response = await fetch(`/api/yle-teletext/${encodeURIComponent(pageNumber)}`, {
                headers: { Accept: "application/json" },
            });

            if (!response.ok) {
                if (response.status === 404) {
                    throw new Error(
                        `Page ${pageNumber} is not a valid page. Please enter a different number.`,
                    );
                }
                const body = (await response.json().catch(() => null)) as { error?: string } | null;
                throw new Error(body?.error ?? `Teletext proxy returned HTTP ${response.status}`);
            }

            const json = (await response.json()) as TeletextResponse;
            applyTeletextJson(json, desiredSubpage, pageNumber, pushHistory);
        } catch (e) {
            error = e instanceof Error ? e.message : "Could not load the page.";
        } finally {
            loading = false;
        }
    }

    function goToPage(value: string) {
        pageInput = value;
        void fetchPage(value);
    }

    function submitPage(event: SubmitEvent) {
        event.preventDefault();
        void fetchPage();
        tuneOpen = false;
    }

    function openSubpageEditor(open: boolean) {
        if (open) subpageEntry = String(activeSubpage?.number ?? "1");
    }

    function submitSubpage(event: SubmitEvent) {
        event.preventDefault();
        const target = subpages.find((s) => String(s.number) === subpageEntry.trim());
        if (target) {
            subpageInput = String(target.number);
            error = "";
            subpageOpen = false;
            syncUrl(pageInput, subpageInput);
        } else {
            error = `Subpage ${subpageEntry.trim() || "?"} does not exist on this page.`;
        }
    }

    function changeSubpage(direction: number) {
        if (!subpages.length || activeSubpageIndex === -1) return;
        const next = Math.max(
            0,
            Math.min(subpages.length - 1, activeSubpageIndex + direction),
        );
        if (next === activeSubpageIndex) return;
        subpageInput = String(subpages[next].number);
        subpageDialRotation += direction * 30;
        syncUrl(pageInput, subpageInput);
    }

    let pendingPage = $state<number | null>(null);
    let pageCommitTimer: ReturnType<typeof setTimeout> | null = null;
    let suppressNextKnobClick = false;

    function startKnobDrag(
        event: PointerEvent,
        onStep: (direction: number) => void,
        onDragEnd?: () => void,
    ) {
        if (event.button !== 0) return;
        const startY = event.clientY;
        let lastStepY = startY;
        let dragged = false;
        const thresholdPx = 6;
        const stepPx = 22;

        const onMove = (moveEvent: PointerEvent) => {
            if (!dragged && Math.abs(moveEvent.clientY - startY) < thresholdPx) {
                return;
            }
            dragged = true;
            const delta = lastStepY - moveEvent.clientY;
            const steps = Math.trunc(delta / stepPx);
            if (steps !== 0) {
                const dir = steps > 0 ? 1 : -1;
                for (let i = 0; i < Math.abs(steps); i++) {
                    onStep(dir);
                }
                lastStepY -= steps * stepPx;
            }
        };

        const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
            if (dragged) {
                suppressNextKnobClick = true;
                queueMicrotask(() => {
                    suppressNextKnobClick = false;
                });
                onDragEnd?.();
            }
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
    }

    function stepPendingPage(direction: number) {
        pageDialRotation += direction * 30;
        if (pendingPage === null) {
            const linked = direction < 0 ? page?.prevpg : page?.nextpg;
            const base = linked && /^\d{1,3}$/.test(linked)
                ? Number(linked)
                : (Number(pageInput) || 100) + direction;
            pendingPage = Math.max(100, Math.min(899, base));
        } else {
            pendingPage = Math.max(100, Math.min(899, pendingPage + direction));
        }
        pageInput = String(pendingPage);
    }

    function commitPendingPage() {
        if (pageCommitTimer) {
            clearTimeout(pageCommitTimer);
            pageCommitTimer = null;
        }
        if (pendingPage === null) return;
        const target = String(pendingPage);
        pendingPage = null;
        goToPage(target);
    }

    function turnPageDial(direction: number) {
        stepPendingPage(direction);
        if (pageCommitTimer) clearTimeout(pageCommitTimer);
        pageCommitTimer = setTimeout(() => {
            commitPendingPage();
        }, 450);
    }

    function startTv() {
        void fetchPage(pageInput || defaultPage, subpageInput);
    }

    function handleKeyDown(event: KeyboardEvent) {
        if (!data || event.metaKey || event.ctrlKey || event.altKey) return;
        if (
            tuneOpen ||
            subpageOpen ||
            editingFavIndex !== null ||
            addingFavSlot !== null ||
            tourStep !== null
        ) {
            return;
        }
        const target = event.target as HTMLElement | null;
        if (
            target &&
            (target.tagName === "INPUT" ||
                target.tagName === "TEXTAREA" ||
                target.tagName === "SELECT" ||
                target.isContentEditable)
        ) {
            return;
        }

        if (/^[0-9]$/.test(event.key)) {
            event.preventDefault();
            if (typedPageTimer) clearTimeout(typedPageTimer);
            const next =
                typedPageBuffer.length >= 3 ? event.key : typedPageBuffer + event.key;
            if (next.length === 3) {
                typedPageBuffer = "";
                typedPageTimer = null;
                goToPage(next);
            } else {
                typedPageBuffer = next;
                typedPageTimer = setTimeout(() => {
                    typedPageBuffer = "";
                    typedPageTimer = null;
                }, 1500);
            }
            return;
        }

        if (event.key === "ArrowLeft") {
            event.preventDefault();
            turnPageDial(-1);
        } else if (event.key === "ArrowRight") {
            event.preventDefault();
            turnPageDial(1);
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            changeSubpage(-1);
        } else if (event.key === "ArrowDown") {
            event.preventDefault();
            changeSubpage(1);
        }
    }

    function handleTouchStart(event: TouchEvent) {
        if (!data || event.touches.length !== 1) {
            touchActive = false;
            return;
        }
        touchActive = true;
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
    }

    function handleTouchEnd(event: TouchEvent) {
        if (!touchActive || !data || event.changedTouches.length !== 1) {
            touchActive = false;
            return;
        }
        touchActive = false;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        const minSwipePx = 40;

        if (Math.abs(dx) >= minSwipePx && Math.abs(dx) > Math.abs(dy) * 1.2) {
            lastTapTime = 0;
            lastTapSide = null;
            turnPageDial(dx < 0 ? 1 : -1);
            return;
        }

        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
            const now = Date.now();
            lastTouchTapTime = now;
            const target = event.target as HTMLElement | null;
            if (target?.closest("a") && subpages.length <= 1) {
                lastTapTime = 0;
                lastTapSide = null;
                return;
            }
            const rect = (screenEl ?? (event.currentTarget as HTMLElement)).getBoundingClientRect();
            const side: "left" | "right" =
                touch.clientX < rect.left + rect.width / 2 ? "left" : "right";
            if (now - lastTapTime <= DOUBLE_TAP_MS && lastTapSide === side) {
                event.preventDefault();
                if (pendingLinkTimer) {
                    clearTimeout(pendingLinkTimer);
                    pendingLinkTimer = null;
                }
                suppressNextLinkClick = true;
                setTimeout(() => {
                    suppressNextLinkClick = false;
                }, 400);
                lastTapTime = 0;
                lastTapSide = null;
                changeSubpage(side === "left" ? -1 : 1);
            } else {
                lastTapTime = now;
                lastTapSide = side;
            }
        }
    }

    function handleTeletextLinkClick(
        event: MouseEvent,
        link: string | number | undefined,
        pageLink: boolean,
    ) {
        if (suppressNextLinkClick) {
            event.preventDefault();
            suppressNextLinkClick = false;
            return;
        }

        const isRecentTouch = Date.now() - lastTouchTapTime < 500;
        if (isRecentTouch && subpages.length > 1) {
            event.preventDefault();
            if (pendingLinkTimer) clearTimeout(pendingLinkTimer);
            pendingLinkTimer = setTimeout(() => {
                pendingLinkTimer = null;
                if (pageLink) {
                    goToPage(String(link));
                } else if (link) {
                    window.open(String(link), "_blank", "noopener,noreferrer");
                }
            }, DOUBLE_TAP_MS);
            return;
        }

        if (pageLink) {
            event.preventDefault();
            goToPage(String(link));
        }
    }

    function handlePopState() {
        updateNavState();
        const params = new URLSearchParams(window.location.search);
        const urlPage = params.get("page")?.trim();
        const urlSubpage = params.get("subpage")?.trim();
        const validSubpage = urlSubpage && /^\d{1,3}$/.test(urlSubpage) ? urlSubpage : "1";

        if (!urlPage || !/^\d{1,3}$/.test(urlPage)) return;
        if (urlPage === page?.number) {
            pageInput = urlPage;
            subpageInput = validSubpage;
        } else {
            void fetchPage(urlPage, validSubpage, false);
        }
    }

    function startTour() {
        tourStep = 0;
    }

    function finishTour() {
        tourStep = null;
        try {
            localStorage.setItem(TOUR_STORAGE_KEY, "1");
        } catch {
            // Ignore storage errors in restricted contexts.
        }
    }

    function nextTourStep() {
        if (tourStep === null) return;
        if (tourStep >= tourSteps.length - 1) {
            finishTour();
        } else {
            tourStep++;
        }
    }

    function prevTourStep() {
        if (tourStep === null || tourStep <= 0) return;
        tourStep--;
    }

    onMount(() => {
        const mq = window.matchMedia("(min-width: 768px)");
        isDesktop = mq.matches;
        const onMqChange = (e: MediaQueryListEvent) => {
            isDesktop = e.matches;
        };
        mq.addEventListener("change", onMqChange);

        updateNavState();
        const nav = getNavigation();
        nav?.addEventListener?.("currententrychange", updateNavState);

        const params = new URLSearchParams(window.location.search);
        const urlPage = params.get("page")?.trim();
        const urlSubpage = params.get("subpage")?.trim();
        const validSubpage = urlSubpage && /^\d{1,3}$/.test(urlSubpage) ? urlSubpage : "1";

        if (urlPage && /^\d{1,3}$/.test(urlPage)) {
            pageInput = urlPage;
            subpageInput = validSubpage;
            void fetchPage(urlPage, validSubpage, false);
        } else {
            syncUrl(defaultPage, "1", "replace");
        }

        try {
            const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "null");
            if (saved && typeof saved === "object") {
                scanlines = Boolean(saved.scanlines);
                bloom = Boolean(saved.bloom);
                aspect43 = Boolean(saved.aspect43);
                if (
                    Array.isArray(saved.favorites) &&
                    saved.favorites.length <= 3 &&
                    saved.favorites.every(
                        (f: unknown) =>
                            f &&
                            typeof f === "object" &&
                            typeof (f as Favorite).page === "string" &&
                            /^\d{1,3}$/.test((f as Favorite).page) &&
                            typeof (f as Favorite).name === "string" &&
                            (f as Favorite).icon in favoriteIcons,
                    )
                ) {
                    favorites = saved.favorites.map((f: Favorite) => ({ ...f }));
                }
            }
        } catch {
            // Ignore storage errors in restricted contexts.
        } finally {
            settingsLoaded = true;
        }

        return () => {
            mq.removeEventListener("change", onMqChange);
            nav?.removeEventListener?.("currententrychange", updateNavState);
            if (typedPageTimer) clearTimeout(typedPageTimer);
            if (pendingLinkTimer) clearTimeout(pendingLinkTimer);
        };
    });

    $effect(() => {
        subpageEntry = subpageInput;
    });

    $effect(() => {
        if (!settingsLoaded) return;
        try {
            localStorage.setItem(
                SETTINGS_STORAGE_KEY,
                JSON.stringify({ scanlines, bloom, aspect43, favorites }),
            );
        } catch {
            // Ignore storage errors in restricted contexts.
        }
    });
</script>

<svelte:window onpopstate={handlePopState} onkeydown={handleKeyDown} />

<Title title="Teksti-TV" />

{#snippet stepButton(step: DialStep, symbol: string)}
    <Button
        variant="outline"
        size="icon-xs"
        class="rounded-full text-lg size-7!"
        aria-label={step.label}
        title={step.label}
        disabled={step.disabled}
        onclick={step.onclick}
    >
        {symbol}
    </Button>
{/snippet}

{#snippet dial(opts: DialOptions)}
    <div class="text-center">
        <p class="mb-2 text-[10px] font-medium text-muted-foreground">{opts.label}</p>
        <div class="flex items-center gap-1">
            {@render stepButton(opts.prev, "-")}
            <Popover.Root open={opts.open} onOpenChange={opts.onOpenChange}>
                <Popover.Trigger>
                    {#snippet child({ props })}
                        <Button
                            {...props}
                            variant="ghost"
                            class="dial-face size-14 touch-none rounded-full p-0 cursor-ns-resize"
                            aria-label={opts.knobLabel}
                            title={opts.knobLabel}
                            disabled={opts.knobDisabled}
                            onpointerdown={(e) => {
                                (props.onpointerdown as ((e: PointerEvent) => void) | undefined)?.(e);
                                if (opts.onStep) startKnobDrag(e, opts.onStep, opts.onDragEnd);
                            }}
                            onclick={(e) => {
                                if (suppressNextKnobClick) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    return;
                                }
                                (props.onclick as ((e: MouseEvent) => void) | undefined)?.(e);
                            }}
                        >
                            <span
                                class="relative flex size-10 items-center justify-center rounded-full bg-black p-1.5"
                                style={`transform: rotate(${opts.rotation}deg)`}
                            >
                                <span
                                    aria-hidden="true"
                                    class="dial-arrow pointer-events-none absolute bottom-full left-1/2 h-2.5 w-2.5 -translate-x-1/2 translate-y-[10%] bg-black"
                                ></span>
                                <span class="dial-cap size-full rounded-full"></span>
                            </span>
                        </Button>
                    {/snippet}
                </Popover.Trigger>
                <Popover.Content class="w-64">
                    {@render opts.content()}
                </Popover.Content>
            </Popover.Root>
            {@render stepButton(opts.next, "+")}
        </div>
    </div>
{/snippet}

{#snippet numberForm(opts: NumberFormOptions)}
    <form class={opts.inline ? "flex items-end gap-2" : "flex flex-col gap-3"} onsubmit={opts.onsubmit}>
        <div class={opts.inline ? "min-w-0 flex-1" : "contents"}>
            <label class="mb-1 block text-xs font-medium text-muted-foreground" for={opts.id}>
                {opts.label}
            </label>
            <Input
                id={opts.id}
                value={opts.value}
                oninput={(e) => opts.oninput(e.currentTarget.value)}
                inputmode="numeric"
                maxlength={3}
                disabled={opts.inputDisabled}
                aria-label={opts.ariaLabel}
                class={opts.inline ? "h-8 font-mono font-bold" : "font-mono font-bold"}
            />
        </div>
        <Button type="submit" size={opts.inline ? "sm" : "default"} disabled={opts.submitDisabled}>
            {opts.submitLabel}
        </Button>
    </form>
{/snippet}

{#snippet favoriteEditorForm(target: number | "new")}
    <form class="flex flex-col gap-3" onsubmit={saveFavorite}>
        <p class="m-0 text-xs font-bold">
            {target === "new" ? "Add favorite" : "Edit favorite"}
        </p>
        <div class="flex items-end gap-2">
            <label class="flex flex-col gap-1">
                <span class="text-[10px] font-medium text-muted-foreground">Page</span>
                <Input
                    bind:value={favoriteDraft.page}
                    inputmode="numeric"
                    maxlength={3}
                    placeholder="100"
                    aria-label="Favorite page"
                    class="h-6 w-14 rounded-sm px-2 text-center font-mono text-xs! font-semibold"
                />
            </label>
            <label class="flex min-w-0 flex-1 flex-col gap-1">
                <span class="text-[10px] font-medium text-muted-foreground">Name</span>
                <Input
                    bind:value={favoriteDraft.name}
                    maxlength={20}
                    placeholder="Label"
                    aria-label="Favorite name"
                    class="h-6 min-w-0 w-full rounded-sm px-2 text-xs! font-semibold"
                />
            </label>
        </div>
        <div class="flex flex-col gap-1">
            <span class="text-[10px] font-medium text-muted-foreground">Icon</span>
            <div class="flex items-center justify-between gap-1">
                {#each favoriteIconOptions as opt (opt.id)}
                    {@const Icon = favoriteIcons[opt.id]}
                    <Button
                        variant={favoriteDraft.icon === opt.id ? "default" : "ghost"}
                        size="icon-xs"
                        aria-label={opt.label}
                        title={opt.label}
                        onclick={() => (favoriteDraft.icon = opt.id)}
                    >
                        <Icon />
                    </Button>
                {/each}
            </div>
        </div>
        <div class="flex items-center gap-2">
            {#if typeof target === "number"}
                <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onclick={() => removeFavorite(target)}
                >
                    Remove
                </Button>
            {/if}
            <Button type="submit" size="sm" class="flex-1">Save</Button>
        </div>
    </form>
{/snippet}

{#snippet pageForm()}
    {@render numberForm({
        id: "page-number",
        label: "Tune to a page",
        ariaLabel: "Teletext page number",
        value: pageInput,
        oninput: (v) => (pageInput = v),
        submitLabel: loading ? "Tuning…" : "Tune",
        submitDisabled: loading,
        onsubmit: submitPage,
    })}
{/snippet}

{#snippet subpageForm()}
    {@render numberForm({
        id: "subpage-number",
        label: `Subpage (1–${subpages.length})`,
        ariaLabel: "Subpage number",
        value: subpageEntry,
        oninput: (v) => (subpageEntry = v),
        submitLabel: "Go",
        onsubmit: submitSubpage,
    })}
{/snippet}

{#snippet teletextRun(positioned: PositionedRun)}
    {@const run = positioned.run}
    {@const pageLink = isPageLink(run.link)}
    {@const extLink = !pageLink && isExternalLink(run.link)}
    {@const style = `--run-column:${positioned.column}; --run-length:${positioned.length}; color:${color(run.fg)}; background-color:${color(run.bg)}`}
    {#if pageLink || extLink}
        <a
            href={pageLink ? `#page-${run.link}` : run.link}
            target={extLink ? "_blank" : undefined}
            rel={extLink ? "noopener noreferrer" : undefined}
            title={pageLink ? `Tune to page ${run.link}` : `Open ${run.link} in a new tab`}
            class="teletext-run whitespace-pre no-underline hover:brightness-125 focus-visible:outline focus-visible:outline-white"
            {style}
            onclick={(e) => handleTeletextLinkClick(e, run.link, pageLink)}
        >
            {@render runContent(run, positioned.separated)}
        </a>
    {:else}
        <span class="teletext-run whitespace-pre" {style}>
            {@render runContent(run, positioned.separated)}
        </span>
    {/if}
{/snippet}

{#snippet runContent(run: TeletextRun, separated = false)}
    {@const mask = mosaicMask(run)}
    {#if mask !== null}
        <span
            class="teletext-mosaic"
            aria-hidden="true"
            style={`background-image:${mosaicImage(mask, color(run.fg), separated)}`}
        ></span>
    {:else if separated}
        <span class="contents" aria-hidden="true">
            {#each Array.from(runText(run)) as char, i (i)}
                {@const cellMask = charMosaicMask(char)}
                <span
                    class="teletext-mosaic-cell"
                    style={cellMask ? `background-image:${mosaicImage(cellMask, color(run.fg), true)}` : undefined}
                ></span>
            {/each}
        </span>
    {:else}
        <span class="contents" aria-hidden="true">
            {#each Array.from(runText(run)) as char, i (i)}
                <span class="teletext-char" class:teletext-dh={isDoubleHeight(run)}>{char}</span>
            {/each}
        </span>
    {/if}
{/snippet}

<div class="mx-auto min-h-screen max-w-7xl px-2 py-4 text-foreground sm:px-6 sm:py-8 lg:px-8">
    <div class="mb-4 flex items-start justify-between gap-4 sm:mb-8">
        <div>
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
            <h1 onclick={handleHeadingClick}>Teksti-TV</h1>
            <p class="mt-1 text-sm text-muted-foreground">
                This is a work in progress, so some pages may have rendering bugs.
            </p>
            {#if debugOpen}
                <div class="mt-3 flex flex-col gap-2 rounded-xl border border-border bg-card px-3 py-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs font-medium text-muted-foreground">Debug</span>
                        <Button variant="outline" size="sm" disabled={!data} onclick={copyJson}>
                            {copiedJson ? "Copied!" : "Copy JSON"}
                        </Button>
                        <Button
                            variant={debugPasteOpen ? "default" : "outline"}
                            size="sm"
                            onclick={() => (debugPasteOpen = !debugPasteOpen)}
                        >
                            Paste JSON
                        </Button>
                    </div>
                    {#if debugPasteOpen}
                        <form class="flex flex-col gap-2" onsubmit={loadDebugJson}>
                            <textarea
                                bind:value={debugJsonInput}
                                rows={5}
                                placeholder="Paste Yle teletext JSON here…"
                                aria-label="Teletext JSON"
                                class="w-full rounded-md border border-input bg-background px-2.5 py-1.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            ></textarea>
                            <div class="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onclick={() => (debugPasteOpen = false)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" size="sm" disabled={!debugJsonInput.trim()}>
                                    Load JSON
                                </Button>
                            </div>
                        </form>
                    {/if}
                </div>
            {/if}
        </div>
        <Button
            bind:ref={helpBtnEl}
            variant="outline"
            size="icon-sm"
            class={cn(
                "mt-1 shrink-0 rounded-full",
                tourStep === 4 && "ring-2 ring-primary ring-offset-2 ring-offset-background",
            )}
            aria-label="Quick start guide"
            title="Quick start guide"
            onclick={startTour}
        >
            <CircleHelpIcon />
        </Button>
    </div>

    <CRT.Root class={aspect43 ? "mx-auto max-w-255" : undefined}>
        <CRT.Display
            bind:ref={screenEl}
            class={cn("touch-pan-y", aspect43 && "crt-4-3")}
            ontouchstart={handleTouchStart}
            ontouchend={handleTouchEnd}
        >
            <div
                class="screen-content absolute inset-0 z-10 flex flex-col overflow-hidden font-teletext"
                class:crt-bloom={bloom}
            >
                {#if !data}
                    <p class="m-auto text-center text-base text-muted-foreground">
                        {loading ? "Loading..." : "Standby"}
                    </p>
                {:else if lines.length}
                    <div class="teletext-page select-none">
                        {#each lines as line (line.number)}
                            <div class="teletext-line grid min-h-0 whitespace-pre" style={`--line-number:${Number(line.number)}`}>
                                {#each lineRuns(line) as positioned, i (`${line.number}-${i}`)}
                                    {@render teletextRun(positioned)}
                                {/each}
                            </div>
                        {/each}
                    </div>
                {:else}
                    <div class="m-auto text-base text-muted-foreground">
                        Error loading content
                    </div>
                {/if}
            </div>
            {#if scanlines}
                <div
                    class="crt-scanlines pointer-events-none absolute inset-0 z-20"
                    aria-hidden="true"
                ></div>
            {/if}
        </CRT.Display>

        <CRT.Controls class={!data ? "justify-center" : undefined}>
            {#if !data}
                <Button
                    class="w-full md:my-auto"
                    disabled={loading}
                    onclick={startTv}
                >
                    {loading ? "Starting…" : "Start TV"}
                </Button>
            {:else}
                <div class="text-center">
                    <p class="m-0 font-bold text-xs text-muted-foreground md:text-[10px]">
                        {#if typedPageBuffer}
                            Tuning {typedPageBuffer.padEnd(3, "_")}
                        {:else if pendingPage !== null}
                            Page {pendingPage}…
                        {:else if page?.number}
                            Page {page.number}
                            {#if activeSubpage?.number}
                                &bullet; Subpage {activeSubpage.number}
                            {/if}
                        {:else}
                            Unknown page
                        {/if}
                    </p>
                </div>

            <div bind:this={mobileControlsEl} class="grid grid-cols-1 gap-3 sm:grid-cols-2 md:hidden">
                {@render numberForm({
                    id: "mobile-page-number",
                    label: "Page",
                    ariaLabel: "Teletext page number",
                    value: pageInput,
                    oninput: (v) => (pageInput = v),
                    submitLabel: loading ? "Tuning…" : "Tune",
                    submitDisabled: loading,
                    inline: true,
                    onsubmit: submitPage,
                })}
                {@render numberForm({
                    id: "mobile-subpage-number",
                    label: subpages.length > 1 ? `Subpage (1–${subpages.length})` : "Subpage",
                    ariaLabel: "Subpage number",
                    value: subpageEntry,
                    oninput: (v) => (subpageEntry = v),
                    submitLabel: "Go",
                    inputDisabled: subpages.length < 2,
                    submitDisabled: subpages.length < 2,
                    inline: true,
                    onsubmit: submitSubpage,
                })}
            </div>

            <div class="hidden items-center gap-5 md:flex md:flex-col md:gap-4">
                <div
                    bind:this={pageDialEl}
                    class={tourStep === 0 ? "rounded-2xl ring-2 ring-primary ring-offset-4 ring-offset-background" : undefined}
                >
                    {@render dial({
                        label: "Page",
                        rotation: pageDialRotation,
                        knobLabel: "Tune to a page",
                        open: tuneOpen,
                        onOpenChange: (open) => (tuneOpen = open),
                        onStep: stepPendingPage,
                        onDragEnd: commitPendingPage,
                        prev: {
                            label: "Previous page",
                            disabled: !data || loading,
                            onclick: () => turnPageDial(-1),
                        },
                        next: {
                            label: "Next page",
                            disabled: !data || loading,
                            onclick: () => turnPageDial(1),
                        },
                        content: pageForm,
                    })}
                </div>

                <div
                    bind:this={subpageDialEl}
                    class={tourStep === 1 ? "rounded-2xl ring-2 ring-primary ring-offset-4 ring-offset-background" : undefined}
                >
                    {@render dial({
                        label: "Subpage",
                        rotation: subpageDialRotation,
                        knobLabel: "Choose a subpage",
                        knobDisabled: subpages.length < 2,
                        open: subpageOpen,
                        onOpenChange: (open) => {
                            subpageOpen = open;
                            openSubpageEditor(open);
                        },
                        onStep: changeSubpage,
                        prev: {
                            label: "Previous subpage",
                            disabled: subpages.length < 2 || activeSubpageIndex <= 0,
                            onclick: () => changeSubpage(-1),
                        },
                        next: {
                            label: "Next subpage",
                            disabled: subpages.length < 2 || activeSubpageIndex >= subpages.length - 1,
                            onclick: () => changeSubpage(1),
                        },
                        content: subpageForm,
                    })}
                </div>
            </div>

            <div
                bind:this={favoritesEl}
                class={cn(
                    "flex w-full flex-col items-center gap-1.5",
                    tourStep === 2 && "rounded-2xl p-1 ring-2 ring-primary ring-offset-2 ring-offset-background",
                )}
            >
                <p class="m-0 text-[10px] font-medium text-muted-foreground">Favorites</p>
                <div class="grid w-full grid-cols-1 gap-1.5 sm:grid-cols-3 md:grid-cols-1">
                    {#each [0, 1, 2] as slotIndex (slotIndex)}
                        {@const fav = favorites[slotIndex]}
                        {#if fav}
                            {@const Icon = favoriteIcons[fav.icon] ?? StarIcon}
                            {@const isActive = page?.number === fav.page}
                            <Popover.Root
                                open={editingFavIndex === slotIndex}
                                onOpenChange={(open) => {
                                    if (!open && editingFavIndex === slotIndex) editingFavIndex = null;
                                }}
                            >
                                <Popover.Trigger>
                                    {#snippet child({ props })}
                                        <Button
                                            {...props}
                                            variant={isActive ? "default" : "outline"}
                                            size="xs"
                                            class="h-7 w-full justify-between gap-1.5 rounded-full px-2.5"
                                            disabled={loading}
                                            title={isActive ? "Click to edit favorite" : `Tune to page ${fav.page}`}
                                            onclick={() => {
                                                if (isActive) {
                                                    openFavoriteEditor(slotIndex);
                                                } else {
                                                    goToPage(fav.page);
                                                }
                                            }}
                                        >
                                            <span class="flex min-w-0 items-center gap-1.5">
                                                <Icon class="size-3 shrink-0" />
                                                <span class="truncate text-[11px]">{fav.name || fav.page}</span>
                                            </span>
                                            <span class="flex shrink-0 items-center gap-1 font-mono text-[10px] opacity-70">
                                                {#if isActive}
                                                    <PencilIcon class="size-2.5 shrink-0" />
                                                {/if}
                                                {fav.page}
                                            </span>
                                        </Button>
                                    {/snippet}
                                </Popover.Trigger>
                                <Popover.Content
                                    collisionPadding={12}
                                    class="w-68 max-w-[calc(100vw-1.5rem)]"
                                >
                                    {@render favoriteEditorForm(slotIndex)}
                                </Popover.Content>
                            </Popover.Root>
                        {:else}
                            <Popover.Root
                                open={addingFavSlot === slotIndex}
                                onOpenChange={(open) => {
                                    if (open) {
                                        openFavoriteEditor("new", slotIndex);
                                    } else if (addingFavSlot === slotIndex) {
                                        addingFavSlot = null;
                                    }
                                }}
                            >
                                <Popover.Trigger>
                                    {#snippet child({ props })}
                                        <Button
                                            {...props}
                                            variant="outline"
                                            size="xs"
                                            class={cn(
                                                "h-7 w-full justify-center rounded-full border-dashed border-border text-muted-foreground hover:text-foreground",
                                                slotIndex > favorites.length && "hidden sm:inline-flex",
                                            )}
                                            aria-label="Add favorite page"
                                            title="Add favorite page"
                                        >
                                            <PlusIcon class="size-3.5" />
                                        </Button>
                                    {/snippet}
                                </Popover.Trigger>
                                <Popover.Content
                                    collisionPadding={12}
                                    class="w-68 max-w-[calc(100vw-1.5rem)]"
                                >
                                    {@render favoriteEditorForm("new")}
                                </Popover.Content>
                            </Popover.Root>
                        {/if}
                    {/each}
                </div>
            </div>

                <div
                    bind:this={toolbarEl}
                    class={cn(
                        "grid w-full grid-cols-1 items-start gap-2 sm:grid-cols-3 sm:gap-3 md:mt-auto md:grid-cols-1 md:gap-2",
                        tourStep === 3 && "rounded-2xl p-1 ring-2 ring-primary ring-offset-2 ring-offset-background",
                    )}
                >
                    <div class="flex w-full min-w-fit flex-col items-center gap-1.5">
                        <p class="m-0 text-[10px] font-medium text-muted-foreground">Navigation</p>
                        <div class="flex flex-row gap-1.5">
                            <Button
                                variant="outline"
                                size="xs"
                                class="h-7 w-21 rounded-full px-2 text-[11px] gap-1 [&_svg]:size-3!"
                                aria-label="Browser back"
                                title="Back"
                                onclick={back}
                            >
                                <ArrowLeftIcon />
                                Back
                            </Button>
                            <Button
                                variant="outline"
                                size="xs"
                                class="h-7 w-21 rounded-full px-2 text-[11px] gap-1 [&_svg]:size-3!"
                                aria-label="Browser forward"
                                title="Forward"
                                disabled={!canGoForward}
                                onclick={forward}
                            >
                                Forward
                                <ArrowRightIcon />
                            </Button>
                        </div>
                    </div>
                    <div class="flex w-full flex-col items-center gap-1.5">
                        <p class="m-0 text-[10px] font-medium text-muted-foreground">Actions</p>
                        <div class="flex w-full flex-wrap items-center justify-center gap-1.5">
                            <Button
                                variant="outline"
                                size="xs"
                                class="h-7 rounded-full px-2 text-[11px] gap-1 [&_svg]:size-3!"
                                aria-label="Copy text"
                                title={copiedText ? "Copied text!" : "Copy text"}
                                disabled={!plainText}
                                onclick={copyText}
                            >
                                {#if copiedText}
                                    <CheckIcon />
                                    Copied
                                {:else}
                                    <CopyIcon />
                                    Copy
                                {/if}
                            </Button>
                            <Button
                                variant="outline"
                                size="xs"
                                class="h-7 rounded-full px-2 text-[11px] gap-1 [&_svg]:size-3!"
                                aria-label="Open in Yle's viewer"
                                title="Open in Yle's viewer"
                                href={yleViewerUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                disabled={!yleViewerUrl}
                            >
                                <ExternalLinkIcon />
                                Open in Yle
                            </Button>
                        </div>
                    </div>
                    <div class="flex w-full flex-col items-center gap-1.5">
                        <p class="m-0 text-[10px] font-medium text-muted-foreground">Display</p>
                        <div class="flex w-full flex-wrap items-center justify-center gap-1.5">
                            <label
                                class={cn(
                                    buttonVariants({
                                        variant: scanlines ? "default" : "outline",
                                        size: "xs",
                                    }),
                                    "h-7 cursor-pointer rounded-full px-2 text-[11px] gap-1 [&_svg]:size-3!",
                                    scanlines && "bg-primary text-primary-foreground",
                                )}
                                title="Toggle scanlines"
                            >
                                <input
                                    type="checkbox"
                                    class="sr-only"
                                    aria-label="Toggle scanlines"
                                    bind:checked={scanlines}
                                />
                                {#if scanlines}
                                    <Monitor />
                                {:else}
                                    <MonitorOff />
                                {/if}
                                Lines
                            </label>
                            <label
                                class={cn(
                                    buttonVariants({
                                        variant: bloom ? "default" : "outline",
                                        size: "xs",
                                    }),
                                    "h-7 cursor-pointer rounded-full px-2 text-[11px] gap-1 [&_svg]:size-3!",
                                    bloom && "bg-primary text-primary-foreground",
                                )}
                                title="Toggle bloom"
                            >
                                <input
                                    type="checkbox"
                                    class="sr-only"
                                    aria-label="Toggle bloom"
                                    bind:checked={bloom}
                                />
                                {#if bloom}
                                    <SparklesIcon />
                                {:else}
                                    <AstroidIcon />
                                {/if}
                                Bloom
                            </label>
                            <label
                                class={cn(
                                    buttonVariants({
                                        variant: aspect43 ? "default" : "outline",
                                        size: "xs",
                                    }),
                                    "h-7 cursor-pointer rounded-full px-2 text-[11px] gap-1 [&_svg]:size-3!",
                                    aspect43 && "bg-primary text-primary-foreground",
                                )}
                                title="Toggle aspect ratio"
                            >
                                <input
                                    type="checkbox"
                                    class="sr-only"
                                    aria-label="Toggle aspect ratio"
                                    bind:checked={aspect43}
                                />
                                {#if aspect43}
                                    <ExpandIcon />
                                {:else}
                                    <ShrinkIcon />
                                {/if}
                                Squish
                            </label>
                        </div>
                    </div>
                </div>
            {/if}
        </CRT.Controls>
    </CRT.Root>

    {#if error}
       <Alert.Root variant="destructive" class="mt-4">
            <CircleAlertIcon />
            <Alert.Title>Error</Alert.Title>
            <Alert.Description>
                {error}
            </Alert.Description>
        </Alert.Root>
    {/if}

    {#if tourStep !== null && tourAnchor}
        {@const step = tourSteps[tourStep]}
        <Popover.Root
            open={true}
            onOpenChange={(open) => {
                if (!open) finishTour();
            }}
        >
            <Popover.Content
                customAnchor={tourAnchor}
                side={isDesktop ? "left" : "bottom"}
                sideOffset={12}
                collisionPadding={12}
                class="w-72 max-w-[calc(100vw-1.5rem)]"
            >
                <div class="flex flex-col gap-2">
                    <div class="flex items-center justify-between gap-2">
                        <p class="m-0 text-sm font-semibold">{step.title}</p>
                        <span class="text-xs text-muted-foreground">
                            {tourStep + 1}/{tourSteps.length}
                        </span>
                    </div>
                    <p class="m-0 text-xs text-muted-foreground">{@html step.body}</p>
                    <div class="mt-1 flex items-center justify-between gap-2">
                        <Button variant="ghost" size="xs" onclick={finishTour}>
                            Skip
                        </Button>
                        <div class="flex items-center gap-1.5">
                            {#if tourStep > 0}
                                <Button variant="outline" size="xs" onclick={prevTourStep}>
                                    Back
                                </Button>
                            {/if}
                            <Button size="xs" onclick={nextTourStep}>
                                {tourStep === tourSteps.length - 1 ? "Done" : "Next"}
                            </Button>
                        </div>
                    </div>
                </div>
            </Popover.Content>
        </Popover.Root>
    {/if}
</div>

<style>
    .screen-content {
        font-size: 2.5cqw;
        line-height: 1;
    }

    .crt-scanlines {
        background: repeating-linear-gradient(
            to bottom,
            transparent 0 2px,
            rgb(0 0 0 / 28%) 2px 4px
        );
    }

    .crt-bloom .teletext-char {
        text-shadow: 0 0 6px currentColor;
    }

    .crt-bloom .teletext-mosaic,
    .crt-bloom .teletext-mosaic-cell {
        filter: drop-shadow(0 0 3px rgb(255 255 255 / 35%));
    }

    :global(.crt-4-3 [data-slot="crt-screen"]) {
        aspect-ratio: 4 / 3;
    }

    .teletext-page {
        display: grid;
        flex: 1;
        min-height: 0;
        grid-template-rows: repeat(24, minmax(0, 1fr));
    }

    .teletext-line {
        grid-row: var(--line-number);
        grid-template-columns: repeat(40, minmax(0, 1fr));
        grid-template-rows: minmax(0, 1fr);
        line-height: inherit;
    }

    .teletext-run {
        display: grid;
        grid-template-columns: repeat(var(--run-length), minmax(0, 1fr));
        font-stretch: 125%;
        grid-column: var(--run-column) / span var(--run-length);
        min-width: 0;
        overflow: hidden;
        height: 100%;
    }

    .teletext-char {
        display: block;
        font-stretch: 125%;
        -webkit-text-stroke: 0.035em currentColor;
        transform: scaleX(1.2);
        min-width: 0;
        text-align: center;
        white-space: pre;
    }

    .teletext-page :global(.teletext-run:has(.teletext-dh)) {
        position: relative;
        z-index: 1;
        overflow: visible;
    }

    .teletext-dh {
        transform: scaleX(1.2) scaleY(2);
        transform-origin: top center;
    }

    .teletext-mosaic {
        display: block;
        grid-column: 1 / -1;
        background-repeat: repeat-x;
        background-size: calc(100% / var(--run-length)) 100%;
    }

    .teletext-mosaic-cell {
        display: block;
        min-width: 0;
        background-repeat: no-repeat;
        background-size: 100% 100%;
    }

    :global(.dial-face) {
        display: grid;
        place-items: center;
        background: conic-gradient(
            from 30deg,
            #d9dbde,
            #f4f5f6,
            #c3c6ca,
            #eef0f1,
            #cfd2d5,
            #f4f5f6,
            #c8cbce,
            #e6e8ea,
            #d9dbde
        );
    }

    .dial-cap {
        background: conic-gradient(from 0deg, #e9ebed, #b9bcc0, #f2f3f4, #b9bcc0, #e9ebed);
    }

    .dial-arrow {
        clip-path: polygon(50% 0, 100% 100%, 0 100%);
    }
</style>
