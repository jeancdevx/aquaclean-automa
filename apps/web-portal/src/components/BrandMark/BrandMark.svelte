<script lang="ts">
  import { cn } from '@/helpers/cn'

  interface Props {
    size?: number
    showWordmark?: boolean
    class?: string
  }

  let { size = 28, showWordmark = false, class: className = '' }: Props = $props()
</script>

<span class={cn('inline-flex items-center gap-2.5 select-none', className)}>
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    class="shrink-0"
  >
    <path d="M26.5 9H36.8L18.4 55L13 44.5L26.5 9Z" fill="currentColor" />
    <path
      d="M36.8 9L51 44.5L45.6 55L39.8 41.2L32.8 23.5L36.8 9Z"
      fill="currentColor"
    />
    <path
      d="M34.2 15.8L38.2 25.4L34.6 31.8L31.4 23.8L34.2 15.8Z"
      fill="var(--tenant-accent, oklch(0.62 0.17 245))"
    />
    <path
      d="M23.5 41.5C25.3 45.4 28.4 47.4 32 47.4C35.8 47.4 38.9 45.2 40.5 41.5L44.2 49.5H20.8L23.5 41.5Z"
      fill="currentColor"
    />
  </svg>
  {#if showWordmark}
    <span class="title-2 tracking-tight font-semibold text-fg-primary">
      AquaClean
    </span>
  {/if}
</span>
