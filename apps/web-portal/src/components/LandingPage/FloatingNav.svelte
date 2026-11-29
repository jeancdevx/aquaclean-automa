<script lang="ts">
  import { Dialog as DialogPrimitive } from 'bits-ui'
  import ArrowRight from 'phosphor-svelte/lib/ArrowRight'
  import List from 'phosphor-svelte/lib/List'
  import X from 'phosphor-svelte/lib/X'

  import { ThemeToggle } from '@/components/AppShell'
  import { BrandMark } from '@/components/BrandMark'
  import { Button } from '@/components/ui/button'

  const NAV_LINKS = [
    { label: 'Producto', href: '#producto' },
    { label: 'Recorrido', href: '#recorrido' },
    { label: 'Precios', href: '#precios' },
    { label: 'Preguntas', href: '#faq' }
  ]

  let mobileOpen = $state(false)
</script>

<header class="fixed top-4 right-0 left-0 z-40 flex justify-center px-4">
  <nav
    aria-label="Navegación principal"
    class="apple-nav-pill flex w-full max-w-5xl items-center justify-between gap-4 rounded-full border border-border-subtle px-4 py-2"
  >
    <a
      href="/"
      class="rounded-full pl-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      aria-label="AquaClean inicio"
    >
      <BrandMark size={24} showWordmark />
    </a>

    <div class="hidden items-center gap-6 md:flex">
      {#each NAV_LINKS as item (item.href)}
        <a
          href={item.href}
          class="title-4 rounded-full px-2.5 py-1 text-fg-secondary transition-colors duration-200 hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {item.label}
        </a>
      {/each}
    </div>

    <div class="flex items-center gap-2">
      <ThemeToggle />
      <a
        href="/login"
        class="title-4 hidden rounded-full px-3 py-1.5 text-fg-secondary transition-colors duration-200 hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:inline-flex"
      >
        Acceder
      </a>
      <a
        href="#precios"
        class="pressable button-sm hidden items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-white hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:inline-flex"
      >
        Ver planes
        <ArrowRight size={14} weight="bold" />
      </a>
      <Button
        variant="ghost"
        size="icon"
        class="rounded-full md:hidden"
        onclick={() => (mobileOpen = !mobileOpen)}
        aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={mobileOpen}
        aria-controls="landing-mobile-menu"
      >
        <span
          class="inline-flex transition-transform duration-300 motion-reduce:transition-none"
          style="transition-timing-function: var(--ease-editorial); transform: rotate({mobileOpen ? 90 : 0}deg);"
        >
          {#if mobileOpen}
            <X size={20} weight="regular" />
          {:else}
            <List size={20} weight="regular" />
          {/if}
        </span>
      </Button>
    </div>
  </nav>
</header>

<DialogPrimitive.Root bind:open={mobileOpen}>
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay
      class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm md:hidden"
    />
    <DialogPrimitive.Content
      id="landing-mobile-menu"
      class="fixed inset-0 z-50 flex flex-col justify-between gap-6 overflow-y-auto bg-canvas/98 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] backdrop-blur-2xl focus:outline-none md:hidden"
    >
      <div class="flex items-center justify-between">
        <DialogPrimitive.Title class="sr-only">
          Menú principal de AquaClean
        </DialogPrimitive.Title>
        <BrandMark size={26} showWordmark />
        <DialogPrimitive.Close
          class="flex size-9 cursor-pointer items-center justify-center rounded-full text-fg-primary hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Cerrar menú"
        >
          <X size={22} weight="regular" />
        </DialogPrimitive.Close>
      </div>

      <nav class="flex flex-col gap-4" aria-label="Menú móvil">
        {#each NAV_LINKS as item (item.href)}
          <a
            href={item.href}
            onclick={() => (mobileOpen = false)}
            class="heading-4 rounded-xl py-1 text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {item.label}
          </a>
        {/each}
      </nav>

      <div class="flex flex-col gap-3">
        <a
          href="/login"
          onclick={() => (mobileOpen = false)}
          class="pressable button-md flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-3.5 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Iniciar sesión
          <ArrowRight size={17} weight="bold" />
        </a>
        <a
          href="#precios"
          onclick={() => (mobileOpen = false)}
          class="pressable button-sm flex items-center justify-center rounded-full border border-border-subtle bg-surface px-5 py-3 text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Ver planes y precios
        </a>
      </div>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
</DialogPrimitive.Root>
