<script lang="ts">
  import Moon from 'phosphor-svelte/lib/Moon'
  import Sun from 'phosphor-svelte/lib/Sun'

  import { Button } from '@/components/ui/button'

  let theme = $state<'dark' | 'light'>('dark')

  $effect(() => {
    const sync = () => {
      theme =
        document.documentElement.getAttribute('data-theme') === 'light'
          ? 'light'
          : 'dark'
    }

    sync()

    const observer = new MutationObserver(sync)

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    })

    return () => observer.disconnect()
  })

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'

    theme = next
    document.documentElement.setAttribute('data-theme', next)
    window.localStorage.setItem('aquaclean_theme', next)
    const metaTheme = document.querySelector('meta[name="theme-color"]')

    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        next === 'light' ? '#faf9f6' : '#000000'
      )
    }

    window.dispatchEvent(
      new CustomEvent('aquaclean:theme-change', { detail: next })
    )
  }
</script>

<Button
  variant="ghost"
  size="icon"
  onclick={toggleTheme}
  aria-label={theme === 'dark'
    ? 'Cambiar a modo claro lino'
    : 'Cambiar a modo oscuro'}
  title={theme === 'dark' ? 'Modo claro lino' : 'Modo oscuro'}
>
  {#if theme === 'dark'}
    <Sun size={18} weight="regular" />
  {:else}
    <Moon size={18} weight="regular" />
  {/if}
</Button>
