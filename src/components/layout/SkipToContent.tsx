/**
 * Keyboard-only shortcut that jumps past the portal navigation. The target
 * element is the page's `<main>`, which carries `id="main-content"` and
 * `tabIndex={-1}` so focus actually moves there.
 */
export function SkipToContent({ target = "main-content" }: { target?: string }) {
  return (
    <a
      href={`#${target}`}
      className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-[calc(var(--makenna-safe-top)+0.75rem)] focus-visible:z-[60] focus-visible:rounded-full focus-visible:bg-primary focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-primary-foreground"
    >
      Skip to content
    </a>
  );
}
