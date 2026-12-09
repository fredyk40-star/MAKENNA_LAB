# Deep Audit: Subjects & Curriculums

## Executive Summary

The curriculum system has a well-designed hierarchical schema (curricula → subjects → curriculumSubjects → strands → subStrands → contentStandards → curriculumIndicators → learningObjectives) and a functional CSV import pipeline. However, the **core seed data** in `student-catalog.ts` has several mismatches, duplications, and gaps that will cause runtime errors and data inconsistencies.

---

## Current Architecture

### Schema Hierarchy (from `curriculum.ts`)
```
curricula (1)
  └── subjects (N) ← unique(curriculumId, code)
        └── curriculumSubjects (N) ← unique(curriculumId, subjectId)
              └── strands (N) ← unique(curriculumSubjectId, code)
                    └── subStrands (N) ← unique(strandId, code)
                          └── contentStandards (N) ← unique(subStrandId, indicatorCode)
                                └── curriculumIndicators (N) ← unique(contentStandardId, code)
                                      └── learningObjectives (N) ← unique(curriculumIndicatorId, code)
```

### Supporting Tables
- `educationLevels` - KG/Primary/JHS
- `classes` - KG1, KG2, Basic 1-6, JHS 1-3
- `subjectEducationLevels` - per-subject per-level config (displayName, availability)
- `ageGroups` - Little Explorers (5-7), Young Discoverers (8-11), Future Innovators (12-15)

---

## Critical Issues Found

### 1. **Missing `subjectEducationLevels` Seed** (High)
**Location:** `student-catalog.ts` lines 108-142 (`SUBJECT_LEVEL_PROFILES`)
**Problem:** Profiles are defined in memory but **never inserted** into `subjectEducationLevels` table.
**Impact:** 
- `listSubjectEducationLevels()` returns empty `configured: false` for all subjects
- Student portal subject cards show fallback names instead of level-specific displayNames
- Teacher panel "Subject Education Levels" page shows no available levels

**Fix Required:** Add seed logic after subjects are created:
```typescript
for (const subject of SUBJECTS) {
  for (const level of educationLevels) {
    const profile = SUBJECT_LEVEL_PROFILES[subject.code]?.[level.code];
    if (profile?.available) {
      await tx.insert(subjectEducationLevels).values({
        id: `sel-${subject.code}-${level.code}`,
        subjectId: `subject-${subject.code}`,
        educationLevelId: level.id,
        isAvailable: true,
        displayName: profile.displayName,
        description: profile.description,
      }).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    }
  }
}
```

### 2. **KG Subject Area Mismatch** (High)
**Location:** `student-catalog.ts` lines 601-607 (`kgSubjectByArea`)
**Problem:** Mapping uses codes that **don't exist** in `SUBJECTS`:
```typescript
const kgSubjectByArea: Record<string, string> = {
  "language-literacy": "language-literacy",  // ✓ exists
  mathematics: "mathematics",                 // ✓ exists
  "our-world": "science-stem",                // ✗ "our-world" not in SUBJECTS
  "environmental-social": "science-stem",     // ✗ "environmental-social" not in SUBJECTS
  "creative-arts": "creative-arts",           // ✓ exists
};
```
**Impact:** KG quizzes (listen-tap, match-sort, build-spell, mini-quiz) get wrong `curriculumSubjectId` → broken foreign keys or wrong subject display.

**Fix:** Either add "our-world" and "environmental-social" to SUBJECTS, or fix the mapping to use existing codes.

### 3. **Duplicate Curriculum Creation Paths** (Medium)
**Paths:**
1. **Core seed** (`student-catalog.ts` line 521-538): Creates `curriculum-makenna-core` with code `makenna-core`
2. **CSV import** (`curriculum.ts` line 600-628): Creates curriculum from CSV with code `${framework}-${version}`

**Risk:** If someone imports CSV with `framework=makenna_core, version=1.0`, it generates code `makenna-core-1-0` → **different curriculum** from core seed.

**Fix:** CSV import should detect and reuse existing `makenna-core` curriculum when framework/version match.

### 4. **Alphabet System Disconnected from Curriculum** (Medium)
**Location:** `src/lib/db/alphabet-seed.ts` + `src/services/alphabet.ts`
**Problem:** Alphabet letters/examples exist in separate tables (`letters`, `letterExamples`) with **no foreign key** to `subjects` or `curriculumSubjects`.
**Impact:** 
- Cannot filter alphabet content by subject/level
- No curriculum alignment for literacy content
- Teacher analytics can't track alphabet mastery by curriculum standard

**Fix:** Add `curriculumSubjectId` to `letters` table, or create `alphabetCurriculumMap` junction table.

### 5. **Subject Code Inconsistency in Expanded Lessons** (Medium)
**Location:** `src/lib/db/expanded-lessons.ts` (not fully read)
**Risk:** If expanded lessons use different subject codes than `SUBJECTS` array, they'll create orphan lessons.

### 6. **Missing Curriculum Subject for "Our World" / "Environmental Social"** (Low)
If KG mapping needs these as distinct subjects, they should be added to `SUBJECTS` with proper curriculumSubjects entries.

---

## Validation Checklist

Run these queries to verify current state:

```sql
-- 1. Check subjectEducationLevels is empty
SELECT * FROM subjectEducationLevels;

-- 2. Verify curriculum-subject links
SELECT c.code, s.code, cs.id 
FROM curricula c 
JOIN curriculumSubjects cs ON cs.curriculumId = c.id
JOIN subjects s ON s.id = cs.subjectId
WHERE c.code = 'makenna-core';

-- 3. Check for orphan lessons (no curriculumSubject)
SELECT l.title, l.subjectId 
FROM lessons l 
LEFT JOIN curriculumSubjects cs ON cs.subjectId = l.subjectId
WHERE cs.id IS NULL;

-- 4. Verify kgSubjectByArea codes exist in subjects
SELECT * FROM subjects WHERE code IN ('our-world', 'environmental-social');

-- 5. Check for duplicate curricula
SELECT code, COUNT(*) FROM curricula GROUP BY code HAVING COUNT(*) > 1;
```

---

## Recommended Fix Order

| Priority | Task | Files to Modify |
|----------|------|-----------------|
| 1 | Seed `subjectEducationLevels` | `student-catalog.ts` |
| 2 | Fix `kgSubjectByArea` mapping | `student-catalog.ts` |
| 3 | Deduplicate curriculum creation | `curriculum.ts` (importCurriculumCsv) |
| 4 | Connect alphabet to curriculum | `alphabet-seed.ts`, `alphabet.ts`, schema |
| 5 | Verify expanded lessons subject codes | `expanded-lessons.ts` |
| 6 | Add missing KG subjects if needed | `student-catalog.ts` (SUBJECTS) |

---

## Out of Scope

- NaCCA/GES official curriculum import (requires verified CSV source)
- Multi-curriculum support (currently single `makenna-core`)
- Curriculum versioning/migration strategy
- Internationalization of subject names

---

## Next Steps

1. **Confirm scope** - Should I create a plan file with detailed implementation steps for each fix?
2. **Prioritize** - Are there other curriculum-related issues you've encountered in testing?
3. **Data source** - Do you have official NaCCA/GES curriculum CSV files ready for import, or should we focus on fixing the core seed first?