# Fix React Hydration Error #419

## Root Cause

React error #419 = **Hydration mismatch** - server-rendered HTML doesn't match client render.

Two components access browser-only APIs during render:

### 1. `StudentSupportChatWidget.tsx` - Line 222-240
```typescript
const resolvedPanelStyle: React.CSSProperties = (() => {
  if (typeof window === "undefined") return { left: 8, top: 80, width: "min(92vw, 24rem)" };
  const anchor = pos;
  const w = Math.min(384, window.innerWidth - 16);  // ← window.innerWidth during render
  const h = 440;
  // ... uses window.innerHeight, window.innerWidth
})();
```
Runs during every render. Server has no `window` → returns fallback. Client has real values → mismatch.

### 2. `ChildNavigationHint.tsx` - Line 18
```typescript
const title = document.querySelector("main h1")?.textContent?.trim() || pageName(pathname);
```
Runs during render. Server has no `document` → returns `pageName()`. Client finds element → mismatch.

---

## Fix Plan

### Task 1: Fix `StudentSupportChatWidget.tsx`

**Option A: Move panel style to state + useEffect (recommended)**
```typescript
const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({ 
  left: 8, top: 80, width: "min(92vw, 24rem)" 
});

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
    setPanelStyle({ left, top, width: "min(92vw, 24rem)", maxHeight: Math.max(260, Math.min(h, (spaceAbove > spaceBelow ? spaceAbove : spaceBelow) - 24)) });
  }
  compute();
  window.addEventListener("resize", compute);
  return () => window.removeEventListener("resize", compute);
}, [pos]);
```
Then use `style={panelStyle}` in JSX.

**Option B: Use `useLayoutEffect` for synchronous measurement** (if flicker occurs)

---

### Task 2: Fix `ChildNavigationHint.tsx`

**Option A: Use ref + useEffect (recommended)**
```typescript
const headingRef = useRef<HTMLHeadingElement>(null);
const [title, setTitle] = useState(pageName(pathname));

useEffect(() => {
  if (headingRef.current) {
    setTitle(headingRef.current.textContent?.trim() || pageName(pathname));
  }
}, [pathname]);
```
Then in JSX: `<h1 ref={headingRef}>` on the page title element.

**Option B: Pass title as prop from parent page** (cleaner, no DOM query)

---

### Task 3: Add `useMounted` hook for consistency

Create `src/hooks/useMounted.ts`:
```typescript
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
```
Wrap browser-only code: `if (!mounted) return null;` or `if (!mounted) return fallback;`

---

## Validation

- [ ] `npm run dev` - no hydration errors in console
- [ ] `npm run build` - successful production build
- [ ] Chat widget positions correctly on resize
- [ ] Navigation hint reads correct page title
- [ ] No layout shift on mount

---

## Files to Modify

1. `src/components/student/StudentSupportChatWidget.tsx` - Move `resolvedPanelStyle` to state + useEffect
2. `src/components/child/ChildNavigationHint.tsx` - Use ref + useEffect for title
3. (Optional) `src/hooks/useMounted.ts` - Reusable hook