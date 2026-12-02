# Child Tracing Page - Major Enhancement Plan

## Current State Analysis

**What exists:**
- Basic canvas tracing with single blue stroke (#1e3a8a, 14px width)
- Dotted SVG guide for digits (0-20) and number words
- Two modes: trace digits, trace/type words
- Simple "Clear" and "Next" navigation
- Auto-speak on completion

**Gaps identified:**
- Single drawing tool (no variety)
- Single color (no palette)
- No paper textures/backgrounds
- No undo/redo
- No stroke replay/recording
- No guided stroke order animation
- No pressure sensitivity
- No saving/sharing
- Limited accessibility (no auto-speak on select, no gestures)

---

## Enhancement Plan

### Phase 1: Core Drawing Engine Upgrade

#### 1.1 Multi-Tool System
Create a `DrawingTool` type with configurable properties:
```typescript
type DrawingTool = {
  id: string;
  name: string;
  icon: string;
  cursor: string;
  strokeStyle: (ctx: CanvasRenderingContext2D, color: string, pressure: number) => void;
  lineWidth: (pressure: number) => number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  globalCompositeOperation?: GlobalCompositeOperation;
  // Visual feedback
  previewColor: string;
  previewWidth: number;
};

const DRAWING_TOOLS: DrawingTool[] = [
  {
    id: 'pen',
    name: 'Pen',
    icon: '✒️',
    cursor: 'crosshair',
    lineWidth: (p) => 2 + p * 4,
    lineCap: 'round',
    lineJoin: 'round',
    strokeStyle: (ctx, color, pressure) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.9;
    },
    previewColor: '#1e3a8a',
    previewWidth: 3,
  },
  {
    id: 'pencil',
    name: 'Pencil',
    icon: '✏️',
    cursor: 'crosshair',
    lineWidth: (p) => 1 + p * 3,
    lineCap: 'round',
    lineJoin: 'round',
    strokeStyle: (ctx, color, pressure) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.6 + pressure * 0.3;
      // Add graphite texture
      ctx.shadowColor = 'transparent';
    },
    previewColor: '#374151',
    previewWidth: 2,
  },
  {
    id: 'crayon',
    name: 'Crayon',
    icon: '🖍️',
    cursor: 'crosshair',
    lineWidth: (p) => 4 + p * 8,
    lineCap: 'round',
    lineJoin: 'round',
    strokeStyle: (ctx, color, pressure) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.5 + pressure * 0.3;
      // Waxy texture with slight scatter
    },
    previewColor: '#e11d48',
    previewWidth: 6,
  },
  {
    id: 'marker',
    name: 'Marker',
    icon: '🖊️',
    cursor: 'crosshair',
    lineWidth: (p) => 6 + p * 6,
    lineCap: 'square',
    lineJoin: 'round',
    strokeStyle: (ctx, color, pressure) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.8;
    },
    previewColor: '#dc2626',
    previewWidth: 8,
  },
  {
    id: 'brush',
    name: 'Paintbrush',
    icon: '🎨',
    cursor: 'crosshair',
    lineWidth: (p) => 3 + p * 12,
    lineCap: 'round',
    lineJoin: 'round',
    strokeStyle: (ctx, color, pressure) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.4 + pressure * 0.4;
      // Soft edges
    },
    previewColor: '#7c3aed',
    previewWidth: 8,
  },
  {
    id: 'chalk',
    name: 'Chalk',
    icon: '✨',
    cursor: 'crosshair',
    lineWidth: (p) => 5 + p * 7,
    lineCap: 'round',
    lineJoin: 'round',
    strokeStyle: (ctx, color, pressure) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.3 + pressure * 0.3;
      // Chalk dust effect
    },
    previewColor: '#f8fafc',
    previewWidth: 8,
  },
  {
    id: 'highlighter',
    name: 'Highlighter',
    icon: '🖋️',
    cursor: 'crosshair',
    lineWidth: (p) => 10 + p * 10,
    lineCap: 'square',
    lineJoin: 'round',
    strokeStyle: (ctx, color, pressure) => {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.3;
      ctx.globalCompositeOperation = 'multiply';
    },
    previewColor: '#fde047',
    previewWidth: 16,
  },
  {
    id: 'eraser',
    name: 'Eraser',
    icon: '🧽',
    cursor: 'cell',
    lineWidth: (p) => 20 + p * 20,
    lineCap: 'round',
    lineJoin: 'round',
    strokeStyle: (ctx, color, pressure) => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    },
    previewColor: '#94a3b8',
    previewWidth: 24,
  },
];
```

#### 1.2 Color Palette System
```typescript
const COLOR_PALETTES = {
  classic: [
    '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#22c55e', '#06b6d4',
    '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
    '#1f2937', '#6b7280', '#ffffff',
  ],
  pastel: [
    '#fecaca', '#fed7aa', '#fef08a', '#d9f99d', '#bbf7d0', '#a5f3fc',
    '#bfdbfe', '#c4b5fd', '#ddd6fe', '#f3d8ff', '#fce7f3', '#fda4af',
    '#f3f4f6', '#d1d5db', '#ffffff',
  ],
  nature: [
    '#7f1d1d', '#9a3412', '#854d0e', '#365314', '#14532d', '#0c4a6e',
    '#1e3a8a', '#312e81', '#4c1d95', '#701a75', '#831843', '#9d174d',
    '#111827', '#374151', '#fefce8',
  ],
  ghana: [
    '#ce1126', '#fcd116', '#006b3f', '#000000', '#ffffff', '#8b4513',
    '#daa520', '#cd853f', '#d2691e', '#a0522d', '#8b7355', '#c19a6b',
    '#004225', '#ffcc00', '#ff9900',
  ],
  vibrant: [
    '#ff0000', '#ff4000', '#ff8000', '#ffbf00', '#ffff00', '#bfff00',
    '#80ff00', '#40ff00', '#00ff00', '#00ff40', '#00ff80', '#00ffbf',
    '#00ffff', '#00bfff', '#0080ff',
  ],
};
```

#### 1.3 Paper Textures/Backgrounds
```typescript
const PAPER_TEXTURES = [
  { id: 'white', name: 'White Paper', bg: '#ffffff', pattern: null },
  { id: 'lined', name: 'Lined Paper', bg: '#fefefe', pattern: 'lines' },
  { id: 'grid', name: 'Graph Paper', bg: '#fafafa', pattern: 'grid' },
  { id: 'dots', name: 'Dot Grid', bg: '#fefefe', pattern: 'dots' },
  { id: 'sepia', name: 'Aged Paper', bg: '#f5f0e1', pattern: 'grain' },
  { id: 'dark', name: 'Blackboard', bg: '#1a1a2e', pattern: 'chalk' },
  { id: 'kente', name: 'Kente Cloth', bg: '#1a1a1a', pattern: 'kente' },
  { id: 'adinkra', name: 'Adinkra Print', bg: '#fdf6e3', pattern: 'adinkra' },
];
```

### Phase 2: Advanced Canvas Features

#### 2.1 Stroke History (Undo/Redo)
```typescript
interface Stroke {
  id: string;
  toolId: string;
  color: string;
  points: { x: number; y: number; pressure: number; timestamp: number }[];
  timestamp: number;
}

const [strokes, setStrokes] = useState<Stroke[]>([]);
const [historyIndex, setHistoryIndex] = useState(-1);
const MAX_HISTORY = 50;

function addStroke(stroke: Stroke) {
  // Trim future history
  const newStrokes = strokes.slice(0, historyIndex + 1);
  newStrokes.push(stroke);
  if (newStrokes.length > MAX_HISTORY) newStrokes.shift();
  setStrokes(newStrokes);
  setHistoryIndex(newStrokes.length - 1);
}

function undo() { if (historyIndex >= 0) setHistoryIndex(h => h - 1); }
function redo() { if (historyIndex < strokes.length - 1) setHistoryIndex(h => h + 1); }
```

#### 2.2 Guided Stroke Order Animation
```typescript
interface StrokePath {
  id: string;
  path: Path2D; // The ideal stroke path
  order: number; // Sequence number
  direction: 'start-to-end' | 'end-to-start';
  label?: string; // e.g., "1", "2" for stroke order
}

const GUIDED_STROKES: Record<string, StrokePath[]> = {
  '0': [{ id: '0-1', path: ovalPath(0), order: 1, direction: 'start-to-end' }],
  '1': [
    { id: '1-1', path: linePath(1, 'top'), order: 1 },
    { id: '1-2', path: linePath(1, 'diagonal'), order: 2 },
  ],
  // ... complete for all digits and common letter strokes
};

function animateStrokeOrder(canvas: HTMLCanvasElement, strokes: StrokePath[]) {
  // Show animated ghost stroke for each path in sequence
}
```

#### 2.3 Pressure Sensitivity
```typescript
// Use PointerEvent.pressure (0-1) for supported devices
function getPressure(event: ReactPointerEvent): number {
  return event.nativeEvent.pressure ?? 0.5; // Default 0.5 for mouse
}

// Apply to lineWidth, opacity, scatter
const lineWidth = tool.lineWidth(pressure);
const alpha = 0.3 + pressure * 0.6;
```

#### 2.4 Stroke Replay/Recording
```typescript
// Record full stroke with timestamps for playback
const [isReplaying, setIsReplaying] = useState(false);
const [replayProgress, setReplayProgress] = useState(0);

function replayStrokes(strokes: Stroke[], speed = 1) {
  // Animate each stroke point by point with timing
}
```

### Phase 3: UI/UX Enhancements

#### 3.1 Tool Selector Panel
- Collapsible bottom sheet with tool icons
- Color palette with palette switcher (classic/pastel/nature/ghana/vibrant)
- Paper texture selector
- Size slider (affects base line width)
- Opacity slider
- Undo/Redo buttons
- Clear/Reset button
- Save/Share button

#### 3.2 Responsive Layout
```
┌─────────────────────────────────────────────────┐
│ Header (Title, Back, Settings)                  │
├─────────────────────────────────────────────────┤
│ Tab Bar (Digits | Words | Free Draw)            │
├─────────────────────────────────────────────────┤
│                                                 │
│              CANVAS AREA                        │
│  (with guide overlay, stroke order hints)       │
│                                                 │
├─────────────────────────────────────────────────┤
│ Bottom Toolbar (collapsible)                    │
│ [Tools] [Colors] [Paper] [Size] [Undo] [Redo]  │
│ [Clear] [Save] [Share] [Speak]                  │
└─────────────────────────────────────────────────┘
```

#### 3.3 Mobile Gestures
- Two-finger pan to move canvas
- Pinch to zoom
- Three-finger tap = undo
- Four-finger tap = redo
- Long-press color = color picker
- Swipe left/right on toolbar = switch palette

### Phase 4: Accessibility & Learning Features

#### 4.1 Auto-Speak Integration
```typescript
// Auto-speak when:
- Tool selected: "Pen selected"
- Color changed: "Red selected"  
- Number/word changed: "Number five"
- Guide appeared: "Trace the number five. Start at the top."
- Stroke completed: "Good job! You traced the first stroke."
- All strokes done: "Excellent! You completed the number five!"
```

#### 4.2 Reading Level Adaptation
```typescript
// Pre-reader: Full audio guidance, minimal text
// Early-reader: Text + audio, stroke order numbers visible
// Confident: Text-only option, advanced tools unlocked
```

#### 4.3 Progress Tracking
- Track which numbers/words traced
- Accuracy scoring (how close to guide)
- Time spent per character
- Tool/color preferences
- Streak counting

### Phase 5: Data & Sharing

#### 5.1 Save Artwork
```typescript
interface SavedArtwork {
  id: string;
  childId: string;
  type: 'digit' | 'word' | 'free';
  value: string; // '5' or 'five'
  imageData: string; // base64 PNG
  strokes: Stroke[];
  toolUsed: string;
  colorsUsed: string[];
  duration: number;
  completedAt: Date;
  isComplete: boolean;
}
```

#### 5.2 Gallery/Progress View
- Grid of completed tracings
- Filter by type (digits/words/free)
- Replay animation
- Share to parent portal
- Print certificate

#### 5.3 Offline Support
- Cache all guide SVGs
- Cache audio prompts
- Queue saves for sync
- Service worker for canvas assets

---

## Implementation Order

| Priority | Task | Dependencies |
|----------|------|--------------|
| 1 | Create DrawingTool system + types | - |
| 2 | Build ColorPalette component | - |
| 3 | Build PaperTexture selector | - |
| 4 | Implement stroke history (undo/redo) | DrawingTool |
| 4 | Refactor TracingCanvas to use tool system | DrawingTool, ColorPalette |
| 5 | Add pressure sensitivity | TracingCanvas |
| 6 | Build Toolbar UI (collapsible bottom sheet) | All tools |
| 7 | Add guided stroke order data + animation | TracingCanvas |
| 8 | Implement stroke replay/recording | Stroke history |
| 9 | Add auto-speak integration | useAutoSpeak hook |
| 10 | Add gesture support | useGestures hook |
| 11 | Build Free Draw mode | TracingCanvas |
| 12 | Save/Load artwork + Gallery | Backend API |
| 13 | Offline caching | Service worker |
| 14 | Progress analytics + badges | Backend |

---

## Technical Considerations

### Performance
- Use `OffscreenCanvas` for heavy rendering (web worker)
- Debounce stroke points (max 60fps)
- Limit max stroke points per stroke (500)
- Use `requestAnimationFrame` for animations
- Virtualize color/tool grids

### Accessibility
- High contrast mode support
- Screen reader announcements for tool changes
- Keyboard navigation for all tools
- Reduced motion preference
- Touch target minimums (44x44px)

### Cross-Device
- Mouse: pressure = 0.5 constant
- Touch: pressure = 0.5 (or PointerEvent.pressure)
- Pen/stylus: full pressure support
- Responsive canvas sizing

### Data Model (New Tables)
```sql
-- child_artwork table
CREATE TABLE child_artwork (
  id UUID PRIMARY KEY,
  child_id UUID REFERENCES children(id),
  type VARCHAR(20), -- 'digit', 'word', 'free'
  value VARCHAR(50), -- '5', 'five', 'free-draw'
  image_data TEXT, -- base64 or S3 key
  strokes JSONB, -- full stroke data
  tool_used VARCHAR(20),
  colors_used TEXT[],
  duration_ms INTEGER,
  completed_at TIMESTAMP,
  is_complete BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);

-- child_tracing_progress table
CREATE TABLE child_tracing_progress (
  child_id UUID REFERENCES children(id),
  value VARCHAR(50),
  type VARCHAR(20),
  attempts INTEGER DEFAULT 0,
  best_accuracy DECIMAL(5,2),
  last_practiced TIMESTAMP,
  mastered BOOLEAN DEFAULT false,
  PRIMARY KEY (child_id, value, type)
);
```

---

## Out of Scope (Future Phases)
- Real-time collaborative drawing
- AI-powered handwriting analysis
- Custom guide creation by parents
- Export to PDF workbook
- Animation export (GIF/MP4)

---

## Questions for Clarification

1. **Should free-draw mode be a separate tab or integrated?** (Recommended: separate "Free Draw" tab)
2. **Do we need parental approval for sharing?** (Recommended: yes, via existing parent portal)
3. **Should stroke order follow Ghanaian curriculum standards?** (Need curriculum review)
4. **What's the target age range?** (Affects tool complexity - recommend 4-8 years)
5. **Should we support left-handed mode?** (Recommended: flip guide horizontally option)

---

## Validation Criteria

- [ ] All 8 tools render distinct strokes
- [ ] 5 color palettes switch correctly
- [ ] 8 paper textures render without performance hit
- [ ] Undo/redo works up to 50 strokes
- [ ] Guided animation plays for all digits 0-9
- [ ] Auto-speak triggers on all key events
- [ ] Gestures work on mobile (swipe, pinch, tap)
- [ ] Artwork saves and loads correctly
- [ ] Progress tracks per number/word
- [ ] Works offline (cached guides + audio)
- [ ] Accessibility audit passes (WCAG AA)