# Makenna AI offline deterministic tutor

Phase 5.1 adds a tutor that works with **no network and no model**. It answers only
from approved lessons the child already saved on the device, so it is reliable,
predictable, safe and free to run.

- Standalone page: `/offline/tutor`
- Automatic fallback: `/student/ai-tutor` when the browser goes offline or the
  connection drops mid-request
- Pure engine: `src/lib/ai/offline-tutor.ts`
- Local pack reader: `src/lib/pwa/offline-tutor-pack.ts`

## How a reply is built

1. The child's question is classified with the same intent rules as the online
   tutor: `lesson`, `simpler`, `example`, `hint`, `practice`, `summary`, `feedback`.
2. A lexical retriever ranks the sections of every saved lesson by keyword,
   preferring the lesson the child is currently reading when the question is vague.
3. An age-banded template builds the answer from the saved section content,
   objectives, examples or practice prompts.
4. The same immutable safety screen used by the server checks the question and
   the generated answer.
5. The Phase 6 evaluator scores the reply before it is shown.

No part of this path calls a provider, reads a database, or needs a CSRF token.

## What it does well

| Request | Offline behaviour |
| --- | --- |
| "Give me a hint" | Returns a short `Hint:` built from the saved section, before any full answer. |
| "Explain it simply" | Uses the saved explanation with shorter sentences for younger bands. |
| "Give me an example" | Surfaces the saved worked example. |
| "More practice" | Reuses the saved practice questions. |
| "Summarise" | Combines saved objectives and section ideas. |
| "Check my mistake" | Says plainly that the answer key is not saved, then points to the right section. |

Answers are capped by age band: 5–7 uses the fewest sentences and shortest
sentences, 8–11 adds a little detail, and 12–15 allows the most detail.

## What it cannot do

- It cannot answer about a lesson that was not saved on the device.
- It cannot mark answers, because exercise answer keys are deliberately not cached.
- It is less conversational than the online model and can miss unusual synonyms.
- It does not sync conversations. Offline chats stay in page memory and disappear
  when the page is closed.

## Safety and privacy

- Only sanitized, approved lesson payloads from `/api/offline/lessons/[id]` are used.
- There is no free-form generation, so the tutor cannot invent curriculum facts.
- Unsafe questions get a short refusal that never repeats the child's words.
- The local preference record stores only an age band, the last opened lesson id
  and whether the parent enabled the tutor. It never stores a name, PIN, password,
  conversation or parent/developer field.
- Offline conversations are not queued or replayed to the server.
- The offline page respects the **last known** parent setting. If a parent turns
  the tutor off while the device is offline, the change applies the next time the
  child opens Makenna AI online. Clearing site data or the service-worker cache
  removes the saved preference and saved lesson packs.

## Preparing a device

1. Open Makenna AI once while connected. This stores the reading level and the
   parent's current tutor setting.
2. Open a lesson and tap **Save for offline**. Saving also remembers that lesson
   so a vague "give me a hint" uses the right content.
3. Visit `/offline/tutor` once while connected so its page assets are cached.
4. After that, the page opens from the home-screen app while offline.

The service worker precaches the `/offline/tutor` page shell and caches the
static chunks on first visit. If the browser evicts storage, re-open the page
while connected.

## Tests

`tests/offline-tutor.test.ts` pins:

- hint-first behaviour and lesson grounding;
- examples, practice and summaries;
- honest feedback when answer keys are unavailable;
- no-lesson and no-match fallbacks;
- unsafe question blocking without echoing the child's words;
- age-band length differences and active-lesson preference.

The engine is also covered indirectly by the Phase 6 evaluator tests in
`tests/tutor-evaluation.test.ts`.
