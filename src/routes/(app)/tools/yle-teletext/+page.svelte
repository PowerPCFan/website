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
    import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
    import CircleHelpIcon from "@lucide/svelte/icons/circle-help";
    import CodeIcon from "@lucide/svelte/icons/code";
    import CopyIcon from "@lucide/svelte/icons/copy";
    import CheckIcon from "@lucide/svelte/icons/check";
    import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
    import ShrinkIcon from "@lucide/svelte/icons/shrink";
    import ExpandIcon from "@lucide/svelte/icons/expand";
    import AstroidIcon from "@lucide/svelte/icons/astroid";
    import SparklesIcon from "@lucide/svelte/icons/sparkles";
    import Monitor from "@lucide/svelte/icons/monitor";
    import MonitorOff from "@lucide/svelte/icons/monitor-off";
  import Title from "$lib/components/title.svelte";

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
    let channelDialRotation = $state(0);
    let subpageDialRotation = $state(0);
    let tuneOpen = $state(false);
    let subpageOpen = $state(false);
    let subpageEntry = $state("1");
    let copiedJson = $state(false);
    let copiedText = $state(false);
    let scanlines = $state(false);
    let bloom = $state(false);
    let aspect43 = $state(false);
    let tourStep = $state<number | null>(null);
    let screenEl = $state<HTMLElement | null>(null);
    let channelDialEl = $state<HTMLElement | null>(null);
    let subpageDialEl = $state<HTMLElement | null>(null);
    let mobileControlsEl = $state<HTMLElement | null>(null);
    let toolbarEl = $state<HTMLElement | null>(null);
    let helpBtnEl = $state<HTMLButtonElement | null>(null);

    const TOUR_STORAGE_KEY = "yle-teletext-tour-seen";
    const SETTINGS_STORAGE_KEY = "yle-teletext-settings";
    let settingsLoaded = $state(false);
    const tourSteps = [
        {
            title: "Channel dial",
            body: "Click the dial to type in a page number. If you'd like to make a finer adjustment, drag the knob up/down or use the -/+ buttons.",
        },
        {
            title: "Subpage dial",
            body: "Use this dial to navigate between subpages (only available on some pages). You can flip through subpages instantly by pressing the -/+ buttons, clicking, or dragging this dial.",
        },
        {
            title: "Tools",
            body: `
                These tools are available to you:
                <ul>
                    <li>Go Back/Forward</li>
                    <li>Copy JSON (for debugging)</li>
                    <li>Copy Text</li>
                    <li>Open in Yle's viewer</li>
                    <li>Toggle Scanlines</li>
                    <li>Toggle Bloom</li>
                    <li>Toggle 4:3 Mode</li>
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
            return channelDialEl?.offsetParent ? channelDialEl : mobileControlsEl ?? screenEl;
        }
        if (tourStep === 1) {
            return subpageDialEl?.offsetParent ? subpageDialEl : mobileControlsEl ?? screenEl;
        }
        if (tourStep === 2) return toolbarEl ?? screenEl;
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
            const runFg = String(run.fg ?? "white")
                .toLowerCase()
                .replace(/^g/, "");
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
                    for (let k = sgIndex + 1; k < sgSpans.length; k++) {
                        if (
                            sgSpans[k].fg === runFg &&
                            sgSpans[k].compact.startsWith(compact)
                        ) {
                            separated = true;
                            sgIndex = k;
                            sgRemaining = sgSpans[k].compact.slice(compact.length);
                            if (!sgRemaining) {
                                sgIndex++;
                                sgRemaining = sgSpans[sgIndex]?.compact ?? "";
                            }
                            break;
                        }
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
    }

    async function copyJson() {
        if (!data) return;
        await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
        copiedJson = true;
        setTimeout(() => (copiedJson = false), 2000);
    }

    async function copyText() {
        if (!plainText) return;
        await navigator.clipboard.writeText(plainText);
        copiedText = true;
        setTimeout(() => (copiedText = false), 2000);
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
            if (!json?.teletext?.page?.subpage?.length) {
                throw new Error(
                    "The response did not contain a teletext page with subpages.",
                );
            }

            data = json;
            pageInput = String(json.teletext.page.number ?? pageNumber);
            const matchedSubpage = json.teletext.page.subpage.find(
                (s) => String(s.number) === String(desiredSubpage),
            );
            subpageInput = String(
                matchedSubpage?.number ?? json.teletext.page.subpage[0]?.number ?? "1",
            );
            syncUrl(pageInput, subpageInput, pushHistory ? "push" : "replace");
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
        if (!subpages.length) return;
        const current = subpages.findIndex(
            (s) => String(s.number) === String(activeSubpage?.number),
        );
        const next = (current + direction + subpages.length) % subpages.length;
        subpageInput = String(subpages[next].number);
        subpageDialRotation += direction * 30;
        syncUrl(pageInput, subpageInput);
    }

    let pendingPage = $state<number | null>(null);
    let channelCommitTimer: ReturnType<typeof setTimeout> | null = null;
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

    function stepPendingChannel(direction: number) {
        channelDialRotation += direction * 30;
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

    function commitPendingChannel() {
        if (channelCommitTimer) {
            clearTimeout(channelCommitTimer);
            channelCommitTimer = null;
        }
        if (pendingPage === null) return;
        const target = String(pendingPage);
        pendingPage = null;
        goToPage(target);
    }

    function turnChannelDial(direction: number) {
        stepPendingChannel(direction);
        if (channelCommitTimer) clearTimeout(channelCommitTimer);
        channelCommitTimer = setTimeout(() => {
            commitPendingChannel();
        }, 450);
    }

    function startTv() {
        void fetchPage(pageInput || defaultPage, subpageInput);
    }

    function handlePopState() {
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
            }
            if (!localStorage.getItem(TOUR_STORAGE_KEY)) {
                tourStep = 0;
            }
        } catch {
            // Ignore storage errors in restricted contexts.
        } finally {
            settingsLoaded = true;
        }
    });

    $effect(() => {
        if (!settingsLoaded) return;
        try {
            localStorage.setItem(
                SETTINGS_STORAGE_KEY,
                JSON.stringify({ scanlines, bloom, aspect43 }),
            );
        } catch {
            // Ignore storage errors in restricted contexts.
        }
    });
</script>

<svelte:window onpopstate={handlePopState} />

<Title title="Teksti-TV" />

{#snippet stepButton(step: DialStep, symbol: string)}
    <Button
        variant="secondary"
        size="icon-xs"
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
            onclick={pageLink
                ? (e) => {
                      e.preventDefault();
                      goToPage(String(run.link));
                  }
                : undefined}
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

<div class="mx-auto min-h-screen max-w-6xl px-2 py-4 text-foreground sm:px-6 sm:py-8 lg:px-8">
    <div class="mb-4 flex items-start justify-between gap-4 sm:mb-8">
        <div>
            <h1>Yle Teksti-TV Viewer</h1>
            <p class="mt-1 text-sm text-muted-foreground">
                This is a work in progress, so some pages may have rendering bugs.
            </p>
        </div>
        <Button
            bind:ref={helpBtnEl}
            variant="outline"
            size="icon-sm"
            class={cn(
                "mt-1 shrink-0 rounded-full",
                tourStep === 3 && "ring-2 ring-primary ring-offset-2 ring-offset-background",
            )}
            aria-label="Quick start guide"
            title="Quick start guide"
            onclick={startTour}
        >
            <CircleHelpIcon />
        </Button>
    </div>

    <CRT.Root class={aspect43 ? "mx-auto max-w-243" : undefined}>
        <CRT.Display bind:ref={screenEl} class={aspect43 ? "crt-4-3" : undefined}>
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

        <CRT.Controls>
            <div class="rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-center md:border-0 md:bg-transparent md:p-0">
                <p class="m-0 font-bold text-xs text-muted-foreground md:text-[10px]">
                    {#if pendingPage !== null}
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
                    label: "Channel",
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

            <div class="hidden items-center gap-6 md:flex md:flex-col md:gap-4">
                <div
                    bind:this={channelDialEl}
                    class={tourStep === 0 ? "rounded-2xl ring-2 ring-primary ring-offset-4 ring-offset-background" : undefined}
                >
                    {@render dial({
                        label: "Channel",
                        rotation: channelDialRotation,
                        knobLabel: "Tune to a page",
                        open: tuneOpen,
                        onOpenChange: (open) => (tuneOpen = open),
                        onStep: stepPendingChannel,
                        onDragEnd: commitPendingChannel,
                        prev: {
                            label: "Previous page",
                            disabled: !data || loading,
                            onclick: () => turnChannelDial(-1),
                        },
                        next: {
                            label: "Next page",
                            disabled: !data || loading,
                            onclick: () => turnChannelDial(1),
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
                            disabled: subpages.length < 2,
                            onclick: () => changeSubpage(-1),
                        },
                        next: {
                            label: "Next subpage",
                            disabled: subpages.length < 2,
                            onclick: () => changeSubpage(1),
                        },
                        content: subpageForm,
                    })}
                </div>
            </div>
            {#if !data}
                <Button
                    class="w-full md:mt-auto"
                    disabled={loading}
                    onclick={startTv}
                >
                    {loading ? "Starting…" : "Start TV"}
                </Button>
            {:else}
                <div
                    bind:this={toolbarEl}
                    class={cn(
                        "flex flex-col items-center gap-2 md:mt-auto",
                        tourStep === 2 && "rounded-2xl p-1 ring-2 ring-primary ring-offset-2 ring-offset-background",
                    )}
                >
                    <div class="flex items-center justify-center gap-2">
                        <Button
                            variant="outline"
                            size="icon-sm"
                            class="rounded-full"
                            aria-label="Browser back"
                            title="Back"
                            onclick={() => window.history.back()}
                        >
                            <ArrowLeftIcon />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            class="rounded-full"
                            aria-label="Browser forward"
                            title="Forward"
                            onclick={() => window.history.forward()}
                        >
                            <ArrowRightIcon />
                        </Button>
                    </div>
                    <div class="flex items-center justify-center gap-2">
                        <Button
                            variant="outline"
                            size="icon-sm"
                            class="rounded-full"
                            aria-label="Copy JSON"
                            title={copiedJson ? "Copied JSON!" : "Copy JSON"}
                            onclick={copyJson}
                        >
                            {#if copiedJson}
                                <CheckIcon />
                            {:else}
                                <CodeIcon />
                            {/if}
                        </Button>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            class="rounded-full"
                            aria-label="Copy text"
                            title={copiedText ? "Copied text!" : "Copy text"}
                            disabled={!plainText}
                            onclick={copyText}
                        >
                            {#if copiedText}
                                <CheckIcon />
                            {:else}
                                <CopyIcon />
                            {/if}
                        </Button>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            class="rounded-full"
                            aria-label="Open in Yle's viewer"
                            title="Open in Yle's viewer"
                            href={yleViewerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            disabled={!yleViewerUrl}
                        >
                            <ExternalLinkIcon />
                        </Button>
                    </div>
                    <div class="flex items-center justify-center gap-2">
                        <label
                            class={cn(
                                buttonVariants({
                                    variant: scanlines ? "default" : "outline",
                                    size: "icon-sm",
                                }),
                                "cursor-pointer rounded-full",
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
                        </label>
                        <label
                            class={cn(
                                buttonVariants({
                                    variant: bloom ? "default" : "outline",
                                    size: "icon-sm",
                                }),
                                "cursor-pointer rounded-full",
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
                        </label>
                        <label
                            class={cn(
                                buttonVariants({
                                    variant: aspect43 ? "default" : "outline",
                                    size: "icon-sm",
                                }),
                                "cursor-pointer rounded-full",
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
                        </label>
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
                side="left"
                sideOffset={12}
                class="w-72"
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
