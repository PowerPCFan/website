<script lang="ts">
    import { cn, type WithElementRef } from "$lib/utils.js";
    import type { HTMLAttributes } from "svelte/elements";

    let {
        ref = $bindable(null),
        class: className,
        children,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
    data-slot="crt-display"
    class={cn(
        "min-w-0 rounded-2xl bg-muted/80 p-2 sm:rounded-[1.6rem] sm:p-4 md:p-6",
        className
    )}
    {...restProps}
>
    <div
        bind:this={ref}
        data-slot="crt-screen"
        class="crt-screen relative aspect-5/3 overflow-hidden bg-black"
    >
        {@render children?.()}
    </div>
</div>

<style>
    /* Lets children size things relative to the screen with cqw units. */
    .crt-screen {
        container-type: inline-size;
    }
</style>
