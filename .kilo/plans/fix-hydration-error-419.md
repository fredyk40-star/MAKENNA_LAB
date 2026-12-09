# Fix React Hydration Errors #419 & #441

## Root Cause

Both errors stem from **components accessing browser-only APIs during render**, causing different server/client outputs:

| Error | Meaning | Cause |
|-------|---------|-------|
| #419 | Hydration mismatch | Server HTML ≠ Client HTML |
| #441 | Invalid hook call | Hook call order diverges due to #419 |

**Two components violate SSR rules:**

### 1. `StudentSupportChatWidget.tsx` (lines 222-240)
```typescript
const resolvedPanelStyle: React.CSSProperties = (() => {
  if (typeof window === "undefined") return { left: 8, top: 80, width: "min(92vw, 24rem)" };
  const anchor = pos;
  const w = Math.min(384, window.innerWidth - 16);  // ← window during render
  const h = 440;
  // ... uses window.innerHeight, window.innerWidth
})();
```
Runs during every render. Server returns fallback, client computes real values → mismatch.

### 2. `ChildNavigationHint.tsx` (line 18)
```typescript
const title = document.querySelector("main h1")?.textContent?.trim() || pageName(pathname);
```
Runs during render. Server has no `document` → returns fallback. Client finds element → mismatch.

---

## Fix Plan

### Task 1: Fix `StudentSupportChatWidget.tsx`

**Move panel style computation to `useEffect` + state:**

```typescript
// Add state for panel style
const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({ 
  left: 8, top: 80, width: "min(92vw, 24rem)" 
});

// Compute on mount + resize
useEffect(() => {
  function compute() {
    const anchor = pos;
    const w = Math.min(384, window.innerWidth - 16);
    const h = 440;
    const left = clamp(anchor.x, 8, Math.max(8, window.innerWidth - w - 8));
    const spaceAbove = anchor.y;
    const spaceBelow = window.innerHeight - anchor.y;
    const top = spaceAbove > h + 16
      ? clamp(anchor.y - h - 12, 8, window.innerHeight - 260)
      : clamp(anchor.y + 56, 8, Math.max(8, window.innerHeight - 260));
    setPanelStyle({ 
      left, 
      top, 
      width: "min(92vw, 24rem)", 
      maxHeight: Math.max(260, Math.min(h, (spaceAbove > spaceBelow ? spaceAbove : spaceBelow) - 24)) 
    });
  }
  compute();
  window.addEventListener("resize", compute);
  return () => window.removeEventListener("resize", compute);
}, [pos]);

// In JSX: style={panelStyle}
```

### Task 2: Fix `ChildNavigationHint.tsx`

**Use ref + useEffect to read heading after mount:**

```typescript
const headingRef = useRef<HTMLHeadingElement>(null);
const [title, setTitle] = useState(pageName(pathname));

useEffect(() => {
  if (headingRef.current) {
    setTitle(headingRef.current.textContent?.trim() || pageName(pathname));
  }
}, [pathname]);
```

**In parent page** (e.g., `abc-learning/page.tsx`), add ref to heading:
```tsx
<h1 ref={headingRef}>ABC Learning World</h1>
```

**Alternative (cleaner):** Pass title as prop from parent page:
```tsx
// In ChildNavigationHint
const [title, setTitle] = useState("");

useEffect(() => {
  // Wait for hydration, then read
  const h1 = document.querySelector("main h1");
  if (h1) setTitle(h1.textContent?.trim() || pageName(pathname));
}, [pathname]);
```

### Task 3: Add `useMounted` hook for consistency

Create `src/hooks/useMounted.ts`:
```typescript
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
```

Wrap browser-only code:
```typescript
const mounted = useMounted();
if (!mounted) return null; // or fallback
```

---

## Files to Modify

1. `src/components/student/StudentSupportChatWidget.tsx` - Move `resolvedPanelStyle` to state + useEffect
2. `src/components/child/ChildNavigationHint.tsx` - Use ref/useEffect for title
3. (Optional) `src/hooks/useMounted.ts` - Reusable hook

---

## Validation

- [ ] `npm run dev` - no hydration errors in console
- [ ] `npm run build` - successful production build
- [ ] Chat widget positions correctly on resize
- [ ] Navigation hint reads correct page title
- [ ] No layout shift on mount
- [ ] Hook call order consistent between server/client