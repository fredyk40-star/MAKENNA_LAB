import "dotenv/config";

import fs from "node:fs";
import readline from "node:readline";
import zlib from "node:zlib";
import mysql from "mysql2/promise";

type AnyObj = Record<string, unknown>;

function asString(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function pickFirst(...vals: unknown[]): string | null {
  for (const v of vals) {
    const s = asString(v);
    if (s) return s;
  }
  return null;
}

function normalizeWord(word: string): string {
  return word.trim().toLowerCase().slice(0, 120);
}

function mapKaikki(entry: AnyObj): Array<{
  word: string;
  normalizedWord: string;
  partOfSpeech: string | null;
  definition: string;
  exampleSentence: string | null;
  pronunciation: string | null;
  usageTip: string | null;
  synonyms: string[];
  category: string | null;
  difficultyLevel: number;
  source: string;
}> {
  const word = asString(entry.word) ?? asString(entry.title);
  if (!word) return [];
  if (!/^[A-Za-z]/.test(word.trim()) || word.trim().length < 2) return [];
  const pos = asString(entry.pos) ?? asString(entry.part_of_speech) ?? asString(entry.partOfSpeech);
  const sounds = Array.isArray(entry.sounds) ? (entry.sounds as AnyObj[]) : [];
  const ipa = pickFirst(...sounds.map((s) => s.ipa), entry.pronunciation, entry.ipa);
  const senses = Array.isArray(entry.senses) ? (entry.senses as AnyObj[]) : [];
  const source = asString(entry.source) ?? "import";

  // Generic simple format support
  if (senses.length === 0 && asString(entry.definition)) {
    return [{
      word: word.slice(0, 120),
      normalizedWord: normalizeWord(word),
      partOfSpeech: pos?.slice(0, 40) ?? null,
      definition: String(entry.definition).slice(0, 5000),
      exampleSentence: asString(entry.exampleSentence) ?? asString(entry.example_sentence) ?? asString(entry.example),
      pronunciation: ipa?.slice(0, 120) ?? null,
      usageTip: asString(entry.usageTip) ?? asString(entry.usage_tip),
      synonyms: Array.isArray(entry.synonyms) ? (entry.synonyms.filter((x): x is string => typeof x === "string").slice(0, 20)) : [],
      category: asString(entry.category)?.slice(0, 60) ?? null,
      difficultyLevel: Number(entry.difficultyLevel ?? entry.difficulty_level ?? 1) || 1,
      source: source.slice(0, 80),
    }];
  }

  const out: Array<ReturnType<typeof mapKaikki>[number]> = [];
  for (const sense of senses.slice(0, 3)) { // limit senses per entry to avoid explosion
    const glosses = Array.isArray(sense.glosses) ? (sense.glosses as unknown[]) : [];
    const rawGlosses = Array.isArray(sense.raw_glosses) ? (sense.raw_glosses as unknown[]) : [];
    const definition = pickFirst(glosses[0], rawGlosses[0], sense.definition, sense.gloss);
    if (!definition) continue;

    const examples = Array.isArray(sense.examples) ? (sense.examples as AnyObj[]) : [];
    const example = pickFirst(...examples.map((e) => e.text), ...examples.map((e) => e.example));
    const syns = Array.isArray(sense.synonyms) ? (sense.synonyms as AnyObj[]) : [];
    const synonyms = syns.map((s) => asString(s.word) ?? asString(s.alt)).filter((v): v is string => Boolean(v)).slice(0, 20);
    const categories = Array.isArray(sense.categories) ? (sense.categories as AnyObj[]) : [];
    const category = pickFirst(categories[0]?.name, entry.category);

    out.push({
      word: word.slice(0, 120),
      normalizedWord: normalizeWord(word),
      partOfSpeech: pos?.slice(0, 40) ?? null,
      definition: definition.slice(0, 5000),
      exampleSentence: example?.slice(0, 2000) ?? null,
      pronunciation: ipa?.slice(0, 120) ?? null,
      usageTip: null,
      synonyms,
      category: category?.slice(0, 60) ?? null,
      difficultyLevel: 1,
      source: source.slice(0, 80),
    });
  }
  return out;
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: npm run db:import:vocabulary -- <path-to-jsonl> [--source=kaikki] [--limit=100000] [--batch=500]");
    process.exit(1);
  }
  const args = new Map(process.argv.slice(3).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  }));
  const sourceOverride = args.get("source") ?? null;
  const limit = Number(args.get("limit") ?? "0") || Infinity;
  const batchSize = Math.min(Math.max(Number(args.get("batch") ?? "500") || 500, 50), 2000);
  const dryRun = args.get("dry-run") === "true";
  const skipLines = Number(args.get("skipLines") ?? "0") || 0;

  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) throw new Error("DATABASE_URL is missing");

  let conn = await mysql.createConnection({ uri: dbUrl, ssl: { rejectUnauthorized: true } });
  async function reconnect() {
    try { await conn.end(); } catch {}
    for (let attempt = 1; attempt <= 8; attempt++) {
      try {
        conn = await mysql.createConnection({ uri: dbUrl, ssl: { rejectUnauthorized: true } });
        return;
      } catch (err) {
        const code = String((err as { code?: string })?.code ?? "");
        const waitMs = Math.min(30000, attempt * 3000);
        console.warn(`db connect retry ${attempt} after ${code}; waiting ${waitMs}ms`);
        if (attempt === 8) throw err;
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  let read = 0;
  let mapped = 0;
  let inserted = 0;
  let skipped = 0;
  let batch: ReturnType<typeof mapKaikki> = [];

  async function flush() {
    if (batch.length === 0) return;
    const rows = batch;
    batch = [];
    if (dryRun) { inserted += rows.length; return; }
    const placeholders = rows.map(() => "(UUID(),?,?,?,?,?,?,?,?,?,?,?,?,?,1)").join(",");
    const values: unknown[] = [];
    for (const r of rows) {
      values.push(
        r.word, r.normalizedWord, r.partOfSpeech, r.definition, r.exampleSentence, r.pronunciation,
        r.usageTip, JSON.stringify(r.synonyms), r.category, r.difficultyLevel, null, null, r.source,
      );
    }
    const sql = `INSERT INTO vocabulary_words
      (id, word, normalized_word, part_of_speech, definition, example_sentence, pronunciation, usage_tip, synonyms, category, difficulty_level, emoji, image_url, source, is_active)
      VALUES ${placeholders}
      ON DUPLICATE KEY UPDATE
        definition=VALUES(definition),
        example_sentence=COALESCE(VALUES(example_sentence), example_sentence),
        pronunciation=COALESCE(VALUES(pronunciation), pronunciation),
        synonyms=VALUES(synonyms),
        category=COALESCE(VALUES(category), category),
        source=VALUES(source),
        is_active=1,
        updated_at=CURRENT_TIMESTAMP`;
    for (let attempt = 1; attempt <= 8; attempt++) {
      try {
        const [res] = await conn.execute(sql, values as unknown[] as never);
        inserted += (res as { affectedRows?: number }).affectedRows ?? rows.length;
        return;
      } catch (err) {
        const code = String((err as { code?: string })?.code ?? "");
        const retryable = ["ECONNRESET", "PROTOCOL_CONNECTION_LOST", "ETIMEDOUT", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ECONNABORTED"].includes(code);
        if (attempt === 8 || !retryable) throw err;
        const waitMs = Math.min(30000, attempt * 3000);
        console.warn(`db reconnect attempt ${attempt} after ${code}; waiting ${waitMs}ms`);
        await new Promise((r) => setTimeout(r, waitMs));
        await reconnect();
      }
    }
  }

  async function handleObject(obj: AnyObj) {
    if (sourceOverride && !obj.source) obj.source = sourceOverride;
    const rows = mapKaikki(obj);
    if (rows.length === 0) { skipped += 1; return; }
    for (const row of rows) {
      mapped += 1;
      batch.push(row);
      if (batch.length >= batchSize) await flush();
    }
  }

  const isJsonMap = file.endsWith(".json") && !file.endsWith(".jsonl");
  if (isJsonMap) {
    const rawText = fs.readFileSync(file, "utf8");
    const parsed = JSON.parse(rawText) as unknown;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        read += 1; if (read > limit) break;
        if (item && typeof item === "object") await handleObject(item as AnyObj);
        else skipped += 1;
        if (read % 10000 === 0) console.log(`read=${read} mapped=${mapped} inserted=${inserted} skipped=${skipped}`);
      }
    } else if (parsed && typeof parsed === "object") {
      for (const [word, def] of Object.entries(parsed as Record<string, unknown>)) {
        read += 1; if (read > limit) break;
        if (typeof def === "string") {
          await handleObject({ word, definition: def, source: sourceOverride ?? "webster", part_of_speech: "general" });
        } else if (def && typeof def === "object") {
          await handleObject({ word, ...(def as AnyObj), source: sourceOverride ?? (def as AnyObj).source ?? "import" });
        } else {
          skipped += 1;
        }
        if (read % 10000 === 0) console.log(`read=${read} mapped=${mapped} inserted=${inserted} skipped=${skipped}`);
      }
    }
    await flush();
  } else {
    const raw = fs.createReadStream(file);
    const input = file.endsWith(".gz") ? raw.pipe(zlib.createGunzip()) : raw;
    const rl = readline.createInterface({ input: input as NodeJS.ReadableStream, crlfDelay: Infinity });
    for await (const line of rl) {
      if (!line.trim()) continue;
      read += 1;
      if (read <= skipLines) continue;
      if (read > limit) break;
      let obj: AnyObj;
      try { obj = JSON.parse(line) as AnyObj; } catch { skipped += 1; continue; }
      await handleObject(obj);
      if (read % 10000 === 0) console.log(`read=${read} mapped=${mapped} inserted=${inserted} skipped=${skipped}`);
    }
    await flush();
  }

  const [countRows] = await conn.execute("SELECT COUNT(*) as c FROM vocabulary_words");
  const total = (countRows as Array<{ c: number }>)[0]?.c ?? 0;
  await conn.end();
  console.log(JSON.stringify({ read, mapped, inserted, skipped, total, dryRun }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
