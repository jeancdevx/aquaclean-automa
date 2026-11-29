<script lang="ts">
  import { Toaster as SonnerToaster } from 'svelte-sonner'

  let theme = $state<'dark' | 'light'>('dark')

  $effect(() => {
    const read = () =>
      document.documentElement.getAttribute('data-theme') === 'light'
        ? 'light'
        : 'dark'

    theme = read()

    const observer = new MutationObserver(() => {
      theme = read()
    })

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    })

    return () => observer.disconnect()
  })
</script>

<SonnerToaster
  {theme}
  position="bottom-right"
  richColors
  closeButton
  toastOptions={{
    class:
      'rounded-xl border border-border-subtle bg-elevated text-fg-primary shadow-lg font-sans'
  }}
/>
