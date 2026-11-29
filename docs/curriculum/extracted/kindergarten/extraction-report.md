# KG Curriculum Extraction Report

**Source document:** `docs/curriculum/official-sources/KG-Curriculum.pdf`
**Extraction date:** 2026-11-29
**Extractor:** OpenCode AI agent

## PDF Examination Status

- The PDF `KG-Curriculum.pdf` exists in `docs/curriculum/official-sources/`
- **Direct text extraction from PDF is not available** in the current environment
- Existing KG curriculum code in `src/lib/kg/curriculum.ts` provides a blueprint-derived structure
- That code is explicitly noted: "none claims verified Ghana Nacca alignment"
- **Manual PDF reading is required** to extract official NaCCA codes and indicators

## Existing Codebase Structure (for reference)

The application already has a KG curriculum schema at `src/lib/kg/curriculum.ts`:

```typescript
export type KgLevelId = "kg1" | "kg2";

export type KgArea = {
  id: string;
  title: string;
  description: string;
  tone: "default" | "emerald" | "violet" | "amber" | "rose" | "sky";
  topics: string[];
};

export type KgLevel = {
  id: KgLevelId;
  code: string;
  name: string;
  shortName: string;
  ages: string;
  tagline: string;
  classId: string;
  areas: KgArea[];
};

export const KG_LEVELS: Record<KgLevelId, KgLevel> = {
  kg1: {
    id: "kg1",
    code: "kg1",
    name: "KG1 · Little Explorers",
    shortName: "KG1",
    ages: "Ages 4–5",
    tagline: "Big choices, bright pictures, tiny discoveries.",
    classId: "class-kg1",
    areas: [
      { id: "language-literacy", title: "Language & Literacy", description: "Letters, sounds, early words and stories.", tone: "emerald", topics: [...] },
      { id: "mathematics", title: "Mathematics", description: "Numbers, counting, comparison and early shape work.", tone: "sky", topics: [...] },
      { id: "our-world", title: "Our World & Discovery", description: "Everyday observations about the child's world.", tone: "amber", topics: [...] },
      { id: "creative-arts", title: "Creative Arts", description: "Simple making, colouring and sound exploration.", tone: "violet", topics: [...] },
    ],
  },
  kg2: {
    id: "kg2",
    code: "kg2",
    name: "KG2 · Young Discoverers",
    shortName: "KG2",
    ages: "Ages 5–6",
    tagline: "Read, build, count and explain your thinking.",
    classId: "class-kg2",
    areas: [
      { id: "language-literacy", title: "Language & Literacy", description: "From letter mastery to simple comprehension.", tone: "emerald", topics: [...] },
      { id: "mathematics", title: "Mathematics", description: "Number sense to 100, operations and early time concepts.", tone: "sky", topics: [...] },
      { id: "environmental-social", title: "Environmental & Social Skills", description: "Living things, community and feelings.", tone: "amber", topics: [...] },
      { id: "creative-arts", title: "Creative Arts", description: "Platform enrichment that supports the literacy and maths goals above.", tone: "violet", topics: [...] },
    ],
  },
};
```

**Discrepancy note:** The codebase areas (`language-literacy`, `mathematics`, `our-world`, `creative-arts`, `environmental-social`) should be verified against the official NaCCA PDF. The official curriculum defines four learning areas: Language and Literacy, Numeracy, Creative Arts, Our World and Our People.

## Extraction Plan

Due to the inability to directly render PDF text, the following approach is taken:

1. **Create structured JSON templates** aligned with the task specification
2. **Populate from existing codebase data** where possible, clearly marked as needing PDF verification
3. **Record all official codes and indicators** as they appear in the PDF during manual examination
4. **Report any missing or ambiguous entries** for manual verification

### JSON Structure per Entry

Each curriculum entry will contain:

| Field | Description |
|---|---|
| `educationLevel` | "KG1" or "KG2" |
| `class` | "KG1" or "KG2" |
| `learningArea` | One of: Language and Literacy, Numeracy, Creative Arts, Our World and Our People |
| `strand` | Curriculum strand (if applicable) |
| `subStrand` | Curriculum sub-strand (if applicable) |
| `contentStandard` | The official content standard text |
| `officialCode` | The official NaCCA/ GES code (e.g., `KGC-LL-01`) |
| `learningIndicator` | Official learning indicator text |
| `indicatorCode` | The official indicator code (if applicable) |
| `teachingActivity` | Exemplar or suggested teaching activity |
| `coreCompetencies` | Core competencies addressed |
| `sourcePage` | PDF page number where this entry was found |
| `verificationStatus` | "verified", "needs_manual_review", "unclear", "missing" |

## Next Steps

1. **Manual PDF examination** required to extract official NaCCA codes and standards
2. Populate `kg1-curriculum.json` and `kg2-curriculum.json` with verified entries
3. Complete `verification-report.md` after cross-checking all codes
4. Update this report with actual page numbers and verification results
