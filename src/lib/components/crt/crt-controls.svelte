<script lang="ts">
    import { cn, type WithElementRef } from "$lib/utils.js";
    import type { HTMLAttributes } from "svelte/elements";

    let {
        ref = $bindable(null),
        class: className,
        children,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLElement>> = $props();
</script>

<aside
    bind:this={ref}
    data-slot="crt-controls"
    class={cn(
        "flex flex-col items-stretch justify-start gap-3 rounded-2xl border border-border/70 bg-background/40 p-2 py-3 md:items-center md:gap-4 md:p-3 md:py-4",
        className
    )}
    {...restProps}
>
    {@render children?.()}
</aside>
