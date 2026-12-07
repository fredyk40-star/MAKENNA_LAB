# Makenna Lab - Comprehensive Improvement Plan

## Project Overview

Makenna Lab is a multi-portal educational platform:
- **Child Portal** (ages 4-8): ABC Learning, 123 Numbers, Discovery, Culture
- **Student Portal** (ages 8+): Lessons, quizzes, games, KG activities
- **Teacher Portal**: Dashboard, analytics
- **Parent Portal**: Progress, reports, settings
- **Developer Portal**: Lesson management, AI generation

Tech: Next.js 15, React 19, Tailwind CSS v4, Drizzle ORM, TiDB

---

## Priority 1: Critical Mobile Fixes (Already Planned)

### SearchableSelect Mobile Dropdown (`.kilo/plans/1795821474028-searchable-select-mobile-fixes.md`)

**4 bugs to fix in `src/components/developer/SearchableSelect.tsx`:**
1. Misaligned trigger button & chevron
2. Bottom viewport clipping (opens downward only)
3. Width mismatch between trigger & menu
4. Excessive option vertical padding + missing status badges

---

## Priority 2: Cascading Style System Improvements

### 2.1 Unified Design Token System

**Current state:** Colors defined in `globals.css` with `:root` variables, but no systematic token structure for spacing, typography, shadows, radii.

**Proposed: Create `src/lib/design-tokens.ts`**
```typescript
export const designTokens = {
  colors: {
    // Semantic colors (already in CSS vars)
    // Add: state colors, data viz colors, gradient presets
  },
  spacing: {
    // 4px base scale: 0.25rem = 4px
    0: '0',
    1: '0.25rem',  // 4px
    2: '0.5rem',   // 8px
    3: '0.75rem',  // 12px
    4: '1rem',     // 16px
    5: '1.25rem',  // 20px
    6: '1.5rem',   // 24px
    8: '2rem',     // 32px
    10: '2.5rem',  // 40px
    12: '3rem',    // 48px
  },
  radii: {
    none: '0',
    sm: '0.25rem',   // 4px
    md: '0.5rem',    // 8px
    lg: '0.75rem',   // 12px
    xl: '1rem',      // 16px
    '2xl': '1.5rem', // 24px
    full: '9999px',
  },
  shadows: {
    sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
    md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
    xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
    '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
    inner: 'inset 0 2px 4px 0 rgb(0 0 0 / 0.05)',
    focus: '0 0 0 2px var(--ring)',
  },
  transitions: {
    fast: '150ms cubic-bezier(0.16, 1, 0.3, 1)',
    normal: '250ms cubic-bezier(0.16, 1, 0.3, 1)',
    slow: '350ms cubic-bezier(0.16, 1, 0.3, 1)',
  },
  zIndex: {
    base: 0,
    dropdown: 50,
    sticky: 40,
    fixed: 30,
    modal: 60,
    popover: 55,
    tooltip: 70,
    toast: 90,
  },
};
```

**Migration:** Update `globals.css` to use these tokens via `@theme inline`, replace hardcoded values in components.

### 2.2 Component Variant System

**Current state:** Variants scattered across components (`PortalCard` has 4 variants, `ProgressMorphButton` has multiple states).

**Proposed: Create `src/components/ui/variants.ts` with CVA (Class Variance Authority) patterns:**
```typescript
// PortalCard variants
portalCardVariants = cva('rounded-2xl transition-all duration-200', {
  variants: {
    variant: {
      default: 'bg-card border border-card-border shadow-sm',
      elevated: 'bg-card border border-card-border shadow-xl shadow-black/15',
      outlined: 'bg-transparent border-2 border-primary/30',
      ghost: 'bg-transparent border border-transparent hover:bg-primary/5',
      glass: 'bg-white/5 border border-white/10 backdrop-blur-sm',
    },
    size: {
      sm: 'p-3',
      md: 'p-5',
      lg: 'p-6',
      xl: 'p-8',
    },
    interactive: {
      true: 'hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99]',
      false: '',
    },
  },
  defaultVariants: { variant: 'default', size: 'md', interactive: true },
});

// Button variants
buttonVariants = cva('inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-200', {
  variants: {
    intent: {
      primary: 'bg-primary text-primary-foreground hover:brightness-110',
      secondary: 'bg-card border border-card-border text-foreground hover:bg-foreground/5',
      success: 'bg-emerald-500 text-white hover:brightness-110',
      warning: 'bg-amber-500 text-white hover:brightness-110',
      danger: 'bg-rose-500 text-white hover:brightness-110',
      ghost: 'bg-transparent hover:bg-foreground/5',
    },
    size: {
      sm: 'min-h-9 px-3 text-xs',
      md: 'min-h-11 px-4 text-sm',
      lg: 'min-h-12 px-6 text-base',
      xl: 'min-h-14 px-8 text-lg',
    },
    fullWidth: { true: 'w-full', false: '' },
  },
  defaultVariants: { intent: 'primary', size: 'md', fullWidth: false },
});
```

**Benefits:** Consistent API, type-safe variants, easier theming, reduced bundle size.

### 2.3 Unified Animation System

**Current state:** Animations defined in `globals.css` with keyframes, but no systematic approach.

**Proposed: Create `src/lib/animations.ts`**
```typescript
export const animations = {
  // Entrance
  fadeIn: 'fade-in 300ms cubic-bezier(0.16, 1, 0.3, 1) both',
  fadeInUp: 'fade-in-up 400ms cubic-bezier(0.16, 1, 0.3, 1) both',
  fadeInDown: 'fade-in-down 300ms cubic-bezier(0.16, 1, 0.3, 1) both',
  slideUp: 'slide-up 300ms cubic-bezier(0.16, 1, 0.3, 1) both',
  slideDown: 'slide-down 300ms cubic-bezier(0.16, 1, 0.3, 1) both',
  scaleIn: 'scale-in 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
  
  // Stagger
  staggerIn: (delay: number) => `stagger-in 400ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms both`,
  
  // Feedback
  pulse: 'pulse 2s ease-in-out infinite',
  bounce: 'bounce-gentle 2s ease-in-out infinite',
  wiggle: 'wiggle 1s ease-in-out infinite',
  shake: 'shake 400ms cubic-bezier(0.16, 1, 0.3, 1) both',
  ripple: 'ripple 460ms cubic-bezier(0.16, 1, 0.3, 1)',
  
  // Loading
  shimmer: 'shimmer 1.5s infinite',
  spin: 'spin 1s linear infinite',
};

// CSS keyframes to add to globals.css
export const keyframes = `
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes fade-in-up { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
@keyframes fade-in-down { from { opacity: 0; transform: translateY(-12px); } to { opacity: 1; transform: translateY(0); } }
@keyframes slide-up { from { opacity: 0; transform: translateY(20px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes slide-down { from { opacity: 0; transform: translateY(-20px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes scale-in { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } }
@keyframes stagger-in { from { opacity: 0; transform: translateY(18px) scale(0.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
@keyframes bounce-gentle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
@keyframes wiggle { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
@keyframes ripple { from { opacity: 0.55; transform: scale(0.08); } to { opacity: 0; transform: scale(1.25); } }
@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
`;
```

---

## Priority 3: Child Portal Feature Enhancements

### 3.1 Daily Learning Streak & "Today's 5-Minute Mission"

**File:** Create `src/components/child/DailyMissionCard.tsx`

**Features:**
- 3 daily missions (e.g., "Read 1 sentence", "Play 1 ABC game", "Count 5 objects")
- Visual streak counter (🔥 3 Days in a Row)
- Auto-speak mission text on mount
- Persists to `learningProgress` + `childRewards` tables
- Celebration animation on completion

**API Integration:**
```typescript
// New table or extend existing
dailyMissions: {
  childId,
  date,
  missions: [
    { id, type: 'abc' | '123' | 'trace' | 'read', completed: boolean, completedAt }
  ],
  streak: number,
  lastCompletedDate,
}
```

### 3.2 Ghanaian Language & Cultural Touch (NaCCA Alignment)

**Files:** Extend `src/components/child/GhanaianLanguageCulture.tsx`

**Features:**
- **Greeting Corner**: Twi/Ga/Ewe/Dagbani audio flashcards (Maakye, Ojekoo, Ŋdi)
- **Number System**: 1-10 in Twi (Baako, Mmienu, Mmiɛnsa...)
- **Adinkra Explorer**: Symbol meanings (Gye Nyame, Sankofa, Dwennimmen)
- **Kente Pattern Builder**: Visual pattern completion (ABAB, ABCABC)
- **Local Items**: Plantain, kokonte, adinkra symbols with cultural context

**Audio:** Use existing `speakText()` with Twi/Ga/Ewe voice options or recorded audio in `/public/audio/ghana/`

### 3.3 "Our World & Science" Discovery World (Third Learning World)

**Files:** Extend `src/components/child/DiscoveryWorld.tsx`, create `/child/discovery/*` pages

**Modules:**
1. **Living & Non-Living**: Sort animals, plants, stones, water (drag-drop)
2. **Body Parts**: Interactive diagram with `speakText()` labels
3. **Ghana Weather**: Dry Harmattan vs Rainy Season, sun/cloud/rain
4. **Animals & Habitats**: Forest, river, farm, sky - reuse existing images
5. **Healthy Habits**: Brushing teeth, washing hands, exercise

**Reuse:** Existing `TracingCanvas`, `PortalCard`, `SpeakButton`, images from `/public/images/`

### 3.4 Child-Safe Customization (Avatar & Theme Picker)

**File:** Extend `src/components/child/ChildCustomization.tsx`

**Enhancements:**
- **Unlockable Avatars**: Animal buddies (Lion, Elephant, Owl, Zebra, Frog) earned via points
- **Special Frames**: Gold/rainbow frames for milestones
- **Theme Switcher**: 4 themes (Savannah Gold, Ocean Blue, Forest Green, Berry Purple)
- **Preview Mode**: Live preview before saving
- **Per-child persistence**: Saved to `childCustomization` table

### 3.5 Audio-First Accessibility & Offline Pack Manager

**Enhancements to existing:**
- **One-Tap Download**: Upgrade `ChildOfflinePackManager` with clear progress bar
  - "ABC World Offline Ready ✓ · 123 World Offline Ready ✓"
  - Pre-caches `/images/*`, `/audio/*`, core routes
- **Spoken Navigation Hints**: Long-press or 🔊 icon on any portal card reads title
  - Use `onPointerDown` with 500ms delay → `speakText(cardTitle)`
- **Auto-Speak on Page Load**: For pre-readers, auto-read page title + primary action
  - Integrate with `useAutoSpeak` hook (to be created)

### 3.6 Printable "Star Certificate" for Parents

**Files:** Create `src/app/parent/certificates/[id]/page.tsx`, `src/components/child/CertificatePrintButton.tsx`

**Features:**
- Trigger: Complete all 26 letters OR 123 Numbers milestone
- Certificate: "Awarded to [Name] for mastering ABC Learning World"
- Parent portal view + PDF download (use `@react-pdf/renderer` or HTML print)
- Shareable image (social media ready)
- Includes: Child name, date, achievement, star rating, teacher/parent signature line

---

## Priority 4: Cross-Portal UX Improvements

### 4.1 Unified Navigation Shell

**Current state:** Separate layouts for child/student/teacher/parent with duplicated Navbar/TabBar logic.

**Proposed: Create `src/components/layout/PortalShell.tsx`**
```typescript
interface PortalShellProps {
  children: ReactNode;
  user: 'child' | 'student' | 'teacher' | 'parent';
  tabs: TabConfig[];
  header?: ReactNode;
  footer?: ReactNode;
}
```

**Benefits:** Consistent header/footer, shared auth state, unified theming, reduced duplication.

### 4.2 Toast Notification System (Already Exists - Enhance)

**Current:** `ToastProvider` with 4 tones, 3 max visible, 5s duration.

**Enhancements:**
- **Action toasts**: "Undo" button for deletions
- **Progress toasts**: Show upload/download progress
- **Celebration confetti**: Canvas confetti for "celebrate" tone
- **Sound feedback**: Optional chime per tone
- **Persistent drawer**: Swipe-down drawer for notification history

### 4.3 Gesture System for Child Portal

**File:** Create `src/hooks/useChildGestures.ts`

**Gestures:**
- **Swipe left/right**: Navigate between activities (Learn → Phonics → Vocabulary)
- **Pull to refresh**: Reload content
- **Long press**: Speak element label (accessibility)
- **Double tap**: Repeat last audio
- **Pinch**: Zoom canvas (tracing, images)
- **Three-finger tap**: Toggle full-screen mode

**Integration:** Wrap `ChildPortalShell` main content with gesture detector.

### 4.4 Reading Level Adaptation

**File:** Create `src/hooks/useReadingLevel.ts`

**Levels:**
- **Pre-reader** (default): Full audio guidance, minimal text, large touch targets
- **Early-reader**: Text + audio, stroke order numbers visible
- **Confident**: Text-only option, advanced tools unlocked

**Auto-detection:** Track correct text-based activity completion → promote level
**Persistence:** `localStorage.setItem('child-reading-level', level)`

---

## Priority 5: Developer/Teacher Portal Enhancements

### 5.1 Lesson Manager Improvements

**Files:** `src/components/developer/LessonManager.tsx`, `SearchableSelect.tsx`

**Enhancements:**
- **Bulk actions**: Select multiple lessons → bulk publish/archive/duplicate
- **Advanced filters**: By subject, status, readiness, author, date range
- **Keyboard shortcuts**: `j/k` navigate, `Enter` edit, `Escape` close
- **Inline editing**: Click title to edit without modal
- **Drag-drop reorder**: Sections within lesson
- **Version history**: View/restore previous lesson versions

### 5.2 AI Generation Enhancements

**Current:** Basic bulk generation by subject.

**Enhancements:**
- **Template system**: Pre-defined lesson structures (phonics, math, science)
- **Curriculum alignment**: Auto-map to NaCCA standards
- **Review workflow**: AI draft → human review → approve → publish
- **Quality scoring**: Auto-check for completeness, age-appropriateness
- **Custom prompts**: Per-subject prompt templates

### 5.3 Analytics Dashboard

**Current:** Basic teacher analytics.

**Enhancements:**
- **Child progress heatmap**: Calendar view of daily activity
- **Skill mastery matrix**: Per-letter/number mastery % across class
- **Engagement trends**: Time spent, sessions/week, completion rates
- **Offline sync status**: Which children have synced recently
- **Export reports**: CSV/PDF for parent conferences

---

## Priority 6: Performance & Technical Debt

### 6.1 Bundle Optimization

- **Code splitting**: Dynamic imports for heavy pages (games, PDF viewer)
- **Image optimization**: WebP/AVIF, responsive sizes, lazy loading
- **Font optimization**: `next/font` with `display: swap`, preload critical
- **Service worker**: Cache-first for static assets, network-first for API

### 6.2 Database Query Optimization

- **N+1 fixes**: Use `join`/`include` in Drizzle queries
- **Indexes**: Add composite indexes for common query patterns
- **Pagination**: Cursor-based for large lists (lessons, students)
- **Caching**: React Query / SWR for client-side caching

### 6.3 Accessibility Audit

**Target:** WCAG 2.1 AA compliance

**Checklist:**
- [ ] Color contrast ratios (4.5:1 text, 3:1 UI)
- [ ] Focus indicators (visible, 2px ring)
- [ ] ARIA labels on all interactive elements
- [ ] Keyboard navigation (Tab, Arrow keys, Escape)
- [ ] Screen reader testing (NVDA, VoiceOver)
- [ ] Reduced motion support
- [ ] Text scaling (up to 200%)

---

## Priority 7: New Features (Future Phases)

### 7.1 Social Features (Careful - Child Safety)
- **Class leaderboards**: Anonymous, opt-in, teacher-controlled
- **Buddy system**: Pair children for collaborative activities
- **Shared achievements**: "We both mastered letter A!"

### 7.2 AI Tutor Enhancement
- **Conversational practice**: Voice-based Q&A for reading/math
- **Adaptive difficulty**: Real-time adjustment based on performance
- **Misconception detection**: Identify common errors, provide targeted help

### 7.3 Parent-Teacher Communication
- **Progress sharing**: Secure link to child's progress (no login)
- **Message center**: Teacher → parent announcements
- **Conference scheduling**: Integrated calendar booking

---

## Implementation Roadmap

| Phase | Focus | Est. Effort | Dependencies |
|-------|-------|-------------|--------------|
| 1 | SearchableSelect mobile fixes | 1 day | - |
| 2 | Design token system | 2 days | - |
| 3 | Component variant system | 2 days | Design tokens |
| 4 | Animation system | 1 day | - |
| 5 | Daily Learning Streak | 3 days | DB schema, API |
| 6 | Ghanaian Culture | 3 days | Audio assets |
| 7 | Discovery World | 5 days | New pages, components |
| 8 | Customization enhancements | 2 days | Existing component |
| 9 | Offline pack UX | 2 days | Service worker |
| 10 | Star Certificates | 3 days | PDF generation |
| 11 | Unified PortalShell | 3 days | Layout refactor |
| 12 | Gesture system | 2 days | Hooks |
| 13 | Reading level adaptation | 2 days | State management |
| 14 | Lesson Manager enhancements | 3 days | - |
| 15 | AI Generation enhancements | 3 days | AI prompts |
| 16 | Analytics dashboard | 3 days | Queries |
| 17 | Performance optimization | Ongoing | - |
| 18 | Accessibility audit | 2 days | Testing |

**Total estimated: ~50 days (can be parallelized)**

---

## Open Questions

1. **Audio assets for Ghanaian languages**: Do we have budget for native speaker recordings, or use TTS?
2. **PDF generation**: Use `@react-pdf/renderer` (client-side) or server-side with Puppeteer?
3. **Real-time features**: WebSocket for collaborative activities, or stick to REST?
4. **Analytics retention**: How long to keep detailed event data?
5. **Internationalization**: Plan for non-English locales beyond Ghanaian languages?

---

## Validation Checklist

Each feature must pass:
- [ ] Mobile-first responsive (320px - 1440px+)
- [ ] Dark/light theme support
- [ ] Offline-capable (cached assets, queued mutations)
- [ ] Accessibility (WCAG 2.1 AA)
- [ ] Performance (LCP < 2.5s, CLS < 0.1)
- [ ] Error boundaries + fallback UI
- [ ] E2E tests for critical paths
- [ ] Visual regression tests (Chromatic/Playwright)