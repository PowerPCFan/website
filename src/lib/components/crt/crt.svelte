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

<section
    bind:this={ref}
    data-slot="crt"
    class={cn(
        "grid grid-cols-1 gap-x-5 gap-y-2.5 rounded-3xl border border-border bg-card p-2 shadow-2xl ring-1 ring-foreground/10 sm:rounded-4xl sm:p-5 md:grid-cols-[minmax(0,1fr)_15rem] md:gap-y-3",
        className
    )}
    {...restProps}
>
    {@render children?.()}
</section>
