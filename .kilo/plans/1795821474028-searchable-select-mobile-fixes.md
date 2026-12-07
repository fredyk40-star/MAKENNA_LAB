# SearchableSelect Mobile Dropdown Fixes

## Problem Statement

The `SearchableSelect` component in `src/components/developer/SearchableSelect.tsx` has four mobile-specific usability bugs when used as the lesson dropdown in `LessonManager`:

1. **Misaligned Trigger Button & Chevron**: Text centered, chevron pushed to bottom-left instead of inline right
2. **Bottom Viewport Clipping**: Dropdown opens downward (`top-full`), clipped by viewport/browser bottom bar
3. **Width Mismatch**: Panel narrower than trigger due to `inset-x-0` in `relative min-w-0` container
4. **Excessive Option Padding**: `min-h-11` + `py-2` limits to ~3.5 visible options on phone

## Root Cause Analysis

**File**: `src/components/developer/SearchableSelect.tsx`

| Issue | Location | Current Code |
|-------|----------|--------------|
| Trigger layout | Line 9 | `flex min-h-11 w-full min-w-0 items-center justify-between gap-3` - missing `flex-wrap: nowrap` and `truncate` on text |
| Dropdown direction | Line 11 | `absolute inset-x-0 top-full` - always opens downward |
| Panel width | Line 11 | `inset-x-0` inside `relative min-w-0` - doesn't guarantee match |
| Option height | Line 145 | `min-h-11` + `px-3 py-2` = ~44px per option |

## Solution Design

### 1. Fix Trigger Button Layout
- Add `flex-nowrap` to prevent wrapping
- Ensure text has `truncate` (already at line 93)
- Add explicit `min-w-0` to text span for truncation to work

### 2. Add Upward Opening on Mobile (Flip Logic)
- Detect if trigger is in lower viewport half
- Use `bottom-full` instead of `top-full` when needed
- Add `mb-1` (margin-bottom) for spacing from trigger

### 3. Fix Panel Width
- Replace `inset-x-0` with `w-full left-0` 
- Ensure container has `width: 100%` not just `min-w-0`

### 4. Compact Options for Mobile
- Reduce `min-h-11` → `min-h-9` (36px)
- Reduce `py-2` → `py-1.5` 
- Use responsive padding: `py-1.5 sm:py-2`
- Add status badge for `(published)` instead of plain text

## Implementation Plan

### Task 1: Update Trigger Button Styles (Lines 8-9, 93-96)
```tsx
const triggerClass =
  "flex min-h-11 w-full min-w-0 flex-nowrap items-center justify-between gap-3 rounded-xl border border-foreground/15 bg-card px-3 py-2.5 text-left text-sm text-foreground outline-none transition focus:border-emerald-400/50 disabled:cursor-not-allowed disabled:opacity-50";

// In JSX (line 93-96):
<span className={`min-w-0 flex-1 truncate ${selected ? "" : "text-foreground/45"}`}>
  {selected?.label ?? placeholder}
</span>
<ChevronDown className="size-4 shrink-0 text-foreground/45" aria-hidden />
```

### Task 2: Add Viewport-Aware Dropdown Direction (New Hook)
Create `useDropdownDirection` hook that:
- Measures trigger position relative to viewport
- Returns `openUpward: boolean` when trigger in lower 60% of viewport
- Updates on resize/scroll

Apply to panel:
```tsx
<div className={cn(
  panelClass,
  openUpward ? "bottom-full top-auto mb-1" : "top-full"
)}>
```

### Task 3: Fix Panel Width (Line 11)
```tsx
const panelClass =
  "absolute left-0 w-full z-50 mt-1 max-h-[min(70dvh,28rem)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-foreground/15 bg-slate-950 shadow-xl";
```

### Task 4: Compact Option Styles (Lines 117, 145)
```tsx
// Panel list max-height (line 117):
className="max-h-[min(50dvh,16rem)] overflow-y-auto overscroll-contain p-1"

// Option button (line 145):
className="flex min-h-9 w-full items-center gap-2 rounded-lg px-3 py-1.5 sm:py-2 text-left text-sm text-foreground transition hover:bg-white/10 aria-selected:bg-emerald-400/10 aria-selected:text-emerald-100"

// Add status badge rendering for labels containing "(published)"
```

### Task 5: Status Badge for Published Lessons
In option rendering (line 151), parse label:
```tsx
const { label, status } = parseLessonLabel(option.label);
return (
  <>
    <span className="min-w-0 break-words">{label}</span>
    {status && (
      <span className="shrink-0 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
        {status}
      </span>
    )}
  </>
);
```

## Validation Checklist

- [ ] Trigger button: text left-aligned, chevron right-aligned, no wrapping
- [ ] Dropdown opens upward when trigger in lower viewport half
- [ ] Panel width exactly matches trigger button width
- [ ] 5-6 options visible on 375px height mobile screen
- [ ] Published status shows as badge, not parentheses
- [ ] No clipping by browser bottom bar
- [ ] Works on iOS Safari (safe-area-inset-bottom)
- [ ] Keyboard navigation still works (ArrowUp/Down, Enter, Escape)

## Affected Files

1. `src/components/developer/SearchableSelect.tsx` - Main component fix
2. No other files - `AdaptiveSelect` in `LessonManager` uses this component

## Testing Scenarios

| Scenario | Expected |
|----------|----------|
| Trigger at top of page | Opens downward |
| Trigger at bottom of page | Opens upward |
| 20+ lessons in list | Scrollable, 5+ visible |
| Lesson labeled "Math (published)" | Shows "Math" + green "published" badge |
| Rotate device | Recalculates direction |
| Keyboard navigation | Arrow keys move selection |

## Out of Scope

- Multi-select variant (`SearchableMultiSelect`) - same fixes can be applied later
- Native `<select>` fallback (`AdaptiveSelect` when ≤10 options)
- Animation/transition for flip direction