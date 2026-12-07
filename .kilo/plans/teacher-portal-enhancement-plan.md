# Teacher Portal Enhancement Plan

## Current State Analysis

### Existing Pages
| Page | Route | Features |
|------|-------|----------|
| Dashboard | `/teacher/dashboard` | Class rosters, lesson/quiz assignments, learner progress table |
| Analytics | `/teacher/analytics` | Mastery by subject, per-learner progress, at-risk detection, subject mastery |
| Login | `/teacher/login` | Auth |

### Existing Components
- `TeacherShell` - Layout with navbar, user info, sign out
- `TeacherClassPanel` - Assign/remove lessons & quizzes, due dates, notes, submission tracking
- `TeacherLoginForm` - Auth form

### Data Layer (`src/services/teacher.ts`)
- `listTeacherClasses`, `getTeacherClassroom`, `getTeacherClassAnalytics`
- `assignLessonToClass`, `removeClassAssignment`, `assignQuizToClass`, `removeQuizAssignment`
- `listAssignableLessons`, `listAssignableQuizzes` (age-filtered)
- `listClassQuizAssignments` with per-learner submission status
- `getTeacherClassAnalytics` - learners, subjects, summary stats, at-risk detection

### Schema Tables (school + related)
- `teacherClassLinks`, `classAssignments`, `classQuizAssignments`
- `classes`, `children`, `lessonProgress`, `quizAttempts`
- `lessons`, `quizzes`, `subjects`, `curriculumSubjects`, `educationLevels`

---

## Priority 1: Core Workflow Enhancements

### 1.1 Bulk Assignment Operations
**Problem:** Teachers must assign lessons/quizzes one at a time per class.

**Solution:** Add bulk assignment modal
- Select multiple lessons/quizzes → assign to multiple classes
- Shared due date & note
- Progress indicator for bulk operation

**API:** `POST /api/teacher/bulk-assignments` 
```typescript
{ classIds: string[], lessonIds?: string[], quizIds?: string[], note?, dueAt? }
```

### 1.2 Assignment Scheduling & Recurrence
**Problem:** No way to schedule future assignments or recurring assignments.

**Solution:**
- **Schedule for later**: `dueAt` + `availableAt` (release date)
- **Recurring**: Weekly/monthly pattern with end date
- **Timezone handling**: Store UTC, display in teacher's TZ

**Schema additions:**
```sql
ALTER TABLE class_assignments ADD COLUMN available_at TIMESTAMPTZ;
ALTER TABLE class_assignments ADD COLUMN recurrence_rule TEXT; -- RRULE format
ALTER TABLE class_assignments ADD COLUMN recurrence_end TIMESTAMPTZ;
```

### 1.3 Assignment Differentiation
**Problem:** Same assignment for all learners in class.

**Solution:** Per-learner or per-group overrides
- **Groups**: Create reading groups within class
- **Individual overrides**: Different due date, note, or lesson version per learner
- **Adaptive**: Auto-suggest easier/harder version based on mastery

---

## Priority 2: Analytics & Reporting Enhancements

### 2.1 Progress Heatmap Calendar
**Current:** "Active this week" count only.

**Enhancement:** GitHub-style contribution calendar
- Daily activity intensity (lessons, quizzes, logins)
- Hover for detail: "3 lessons, 1 quiz"
- Filter by learner, subject, date range
- Export as image for parent conferences

### 2.2 Skill Mastery Matrix
**Current:** Subject mastery bar chart only.

**Enhancement:** 2D grid - Learners × Skills
- Rows: Learners, Columns: Curriculum indicators/standards
- Cell color: Not started / In progress / Mastered
- Click cell → see lessons/quizzes for that skill
- Filter by curriculum strand/sub-strand
- NaCCA standard alignment badges

### 2.3 Comparative Analytics
**Current:** Single class view.

**Enhancements:**
- **Multi-class comparison**: Side-by-side class metrics
- **Cohort trends**: Week-over-week, term-over-term
- **Benchmarking**: Compare to school/district averages (anonymized)
- **Growth trajectories**: Project end-of-term mastery

### 2.4 At-Risk Early Warning System
**Current:** Binary "at risk" (7 days inactive).

**Enhancements:**
- **Multi-factor risk score**: Activity + quiz scores + lesson completion rate + streak
- **Trend detection**: Sudden drop in engagement
- **Intervention suggestions**: "Assign review lesson X", "Contact parent"
- **Alert notifications**: Email/push to teacher when learner crosses threshold
- **Parent visibility toggle**: Share risk status with linked parents

### 2.5 Custom Report Builder
**Current:** Fixed dashboard sections.

**Enhancement:** Drag-drop report builder
- Select metrics, filters, groupings
- Save as template
- Schedule automated email (weekly/monthly)
- Export: PDF, CSV, Google Sheets

---

## Priority 3: Classroom Management

### 3.1 Seating Chart / Group Manager
**New feature:** Visual classroom organization
- Drag-drop seating arrangement
- Create groups (reading circles, project teams)
- Assign group-specific tasks
- Print seating chart for substitute teachers

### 3.2 Parent Communication Hub
**Current:** No direct teacher-parent messaging.

**Enhancements:**
- **Announcements**: Class-wide posts (email + in-app)
- **Individual messages**: Secure 1:1 with linked parents
- **Progress shares**: One-click "Share this week's progress" link
- **Conference scheduling**: Integrated Cal.com/Calendly booking
- **Translation**: Auto-translate messages to parent's preferred language

### 3.3 Substitute Teacher Mode
**New feature:** Temporary access for substitutes
- Generate time-limited access code (expires in 24h)
- Read-only: roster, assignments, seating chart
- No grading or student data access
- Audit log of substitute actions

### 3.4 Attendance Tracking
**Current:** Not tracked.

**Enhancement:**
- Daily check-in (teacher marks present/absent/late)
- Sync with lesson activity (auto-mark present if lesson started)
- Attendance reports: daily, weekly, term
- Parent notification on absence
- Integration with school SIS (future)

---

## Priority 4: Content & Curriculum Tools

### 4.1 Lesson Plan Builder
**Current:** Assign existing published lessons only.

**Enhancement:** Teacher creates custom lesson plans
- **Template library**: Phonics, guided reading, math workshop, inquiry
- **Standards alignment**: Tag with NaCCA indicators
- **Differentiation notes**: ELL support, extension, scaffolding
- **Materials list**: Links to resources, printables
- **Timing**: Estimated minutes per section
- **Share/clone**: School-wide lesson bank

### 4.2 Curriculum Pacing Guide
**Current:** No pacing visibility.

**Enhancement:**
- Visual timeline: Weeks 1-12/term
- Drag lessons/quizzes onto weeks
- Auto-check: Coverage vs. standards
- Pacing alerts: "Behind by 2 weeks on phonics"
- Export: PDF for admin review

### 4.3 Assessment Authoring
**Current:** Only developer-created quizzes.

**Enhancement:** Teacher creates formative assessments
- **Question types**: Multiple choice, short answer, drawing, voice recording
- **Auto-grade**: MC, matching; manual: short answer, drawing
- **Rubrics**: Attach to open-ended questions
- **Standards tagging**: Link questions to indicators
- **Question bank**: Reuse across quizzes
- **Import**: CSV/Google Forms

### 4.4 Differentiation Profiles
**New feature:** Per-learner learning profiles
- **Reading level**: Lexile/F&P, auto-updated from progress
- **Math level**: Grade equivalency
- **Accommodations**: Extra time, text-to-speech, simplified text
- **Interests**: For personalized recommendations
- **Goals**: IEP-style targets with progress tracking

---

## Priority 5: Technical & UX Improvements

### 5.1 Real-Time Updates
**Current:** Manual refresh (`router.refresh()`) after every action.

**Enhancement:** WebSocket / Server-Sent Events
- Live roster updates (new joiners)
- Live submission notifications
- Live analytics refresh
- Optimistic UI with conflict resolution

### 5.2 Keyboard Shortcuts & Power User Features
- `j/k` navigate learners
- `Enter` open assignment details
- `a` assign lesson, `q` assign quiz
- `/` focus search
- `Escape` close modals
- Command palette (`Cmd+K`): Jump to any class/report

### 5.3 Offline Support for Teachers
**Current:** No offline capability.

**Enhancement:**
- Cache class rosters, assignments, analytics
- Queue mutations (assignments, messages) for sync
- Background sync when online
- Conflict resolution UI

### 5.4 Accessibility Audit
- Screen reader testing (NVDA, VoiceOver)
- Keyboard-only navigation
- Color contrast (WCAG AA)
- Focus indicators
- Reduced motion support
- ARIA live regions for live updates

---

## Priority 6: Integration & Extensibility

### 6.1 LMS/SIS Integration Points
- **Google Classroom**: Sync rosters, push assignments
- **Canvas/Schoology**: LTI 1.3 launch
- **Clever/ClassLink**: SSO + roster sync
- **OneRoster**: Standard CSV/API import

### 6.2 Parent Portal Deep Links
- `/parent/progress/[childId]?teacherView=1` - Teacher's view of child
- `/parent/conferences?teacherId=X` - Booking
- Shareable report links (time-limited, no auth)

### 6.3 Webhook Events
- `lesson.completed`, `quiz.submitted`, `learner.at_risk`
- Teacher's custom endpoints (Zapier, n8n, custom)

---

## Schema Changes Required

```sql
-- Assignment scheduling
ALTER TABLE class_assignments ADD COLUMN available_at TIMESTAMPTZ;
ALTER TABLE class_assignments ADD COLUMN recurrence_rule TEXT;
ALTER TABLE class_assignments ADD COLUMN recurrence_end TIMESTAMPTZ;
ALTER TABLE class_assignments ADD COLUMN group_id UUID; -- for differentiation groups

-- Learner overrides
CREATE TABLE assignment_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID REFERENCES class_assignments(id),
  child_id UUID REFERENCES children(id),
  due_at TIMESTAMPTZ,
  note TEXT,
  lesson_id UUID REFERENCES lessons(id), -- alternative lesson
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Teacher groups
CREATE TABLE teacher_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID REFERENCES classes(id),
  teacher_id UUID REFERENCES users(id),
  name TEXT NOT NULL,
  color TEXT, -- hex for UI
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE teacher_group_members (
  group_id UUID REFERENCES teacher_groups(id),
  child_id UUID REFERENCES children(id),
  PRIMARY KEY (group_id, child_id)
);

-- Announcements
CREATE TABLE class_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID REFERENCES classes(id),
  teacher_id UUID REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  translation_keys JSONB, -- for i18n
  send_email BOOLEAN DEFAULT true,
  published_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ
);

-- Attendance
CREATE TABLE attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID REFERENCES classes(id),
  child_id UUID REFERENCES children(id),
  date DATE NOT NULL,
  status TEXT CHECK (status IN ('present','absent','late','excused')),
  marked_by UUID REFERENCES users(id),
  marked_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (class_id, child_id, date)
);

-- Substitute access
CREATE TABLE substitute_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID REFERENCES classes(id),
  teacher_id UUID REFERENCES users(id), -- original teacher
  substitute_email TEXT NOT NULL,
  access_code TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Lesson plans
CREATE TABLE teacher_lesson_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID REFERENCES users(id),
  class_id UUID REFERENCES classes(id),
  title TEXT NOT NULL,
  template_id UUID, -- reference to template
  standards TEXT[], -- NaCCA indicator IDs
  sections JSONB, -- [{title, duration, content, materials, differentiation}]
  week_number INTEGER,
  term TEXT, -- 'term1', 'term2', 'term3'
  status TEXT CHECK (status IN ('draft','published','archived')) DEFAULT 'draft',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

---

## Implementation Roadmap

| Phase | Features | Dependencies |
|-------|----------|--------------|
| 1 | Bulk assignment, scheduling, differentiation | API, schema |
| 2 | Analytics: heatmap, mastery matrix, comparative, early warning | Analytics service, charts |
| 3 | Classroom: seating, parent comms, substitute, attendance | Schema, messaging |
| 4 | Content: lesson planner, pacing, assessments, differentiation | Editor components |
| 5 | Real-time, shortcuts, offline, a11y | WebSockets, service worker |
| 6 | Integrations, webhooks, deep links | External APIs |

---

## Open Questions

1. **Real-time**: WebSockets (Socket.io) or SSE? SSE simpler, works with HTTP/2.
2. **Charts**: Keep custom SVG or add Chart.js/Recharts for heatmap/matrix?
3. **Assessment authoring**: Build custom or integrate Form.io/React Hook Form + custom?
4. **Parent messaging**: Build in-app or integrate SendGrid/Twilio for email/SMS?
5. **NaCCA standards**: Do we have the full indicator taxonomy in DB, or need import?
5. **Multi-tenancy**: Single school or multi-school? Affects data isolation.

---

## Validation Checklist

Each feature must:
- [ ] Mobile-responsive (teacher uses tablet in classroom)
- [ ] Works offline (cached data, queued mutations)
- [ ] Keyboard accessible (teacher navigates quickly)
- [ ] Screen reader compatible
- [ ] Loads in <2s on 3G
- [ ] Has error boundary + fallback
- [ ] E2E test for critical path
- [ ] Documented in teacher guide