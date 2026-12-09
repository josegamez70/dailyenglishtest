# Real Life Situations — audit

The playable section is `/situations` in the menu (Real Life Situations / Situaciones reales). v1 plays At the Bank B1, B2, and C1, At the Restaurant B1, and At the Airport B1. The other cards say Coming soon. The new Bank C1, Restaurant B1, and Airport B1 recordings listed in `docs/situations-audio-manifest.json` are committed in `public/situations/audio/`, next to the Bank B1 and B2 files.

This note is only a map. It does not change generation, Stripe, Gemini settings, or environment variables. v1 adds `supabase/migrations/20261218_situation_completions.sql` as a file only. It is not applied.

The prototype at `/situations-prototype` is a static, hand-written Bank conversation. It is not linked from the menu.

## How the app works today

### Exercise generation

`api/generate.ts` calls Gemini (`gemini-3-flash-preview`, then lighter flash models) once per lesson or grammar set, not once per question. A grammar set is one JSON object of 4–6 items. A listening or reading lesson is one story plus its quiz. Custom topics for reading and listening are limited to one per Madrid day. An empty grammar topic is served from the bank; a typed grammar topic is generated live and does not use that daily custom-topic counter.

Retries happen inside that one request when the JSON fails the checks. The learner never triggers a model call per click.

### Shared exercise bank

`public.exercise_bank` stores one pre-generated payload per row (`kind` is only `grammar`, `listening`, or `reading`). `content_hash` stops duplicates. `exercise_bank_serves` records which user already received which row, so the same person is not handed the same set again. Listening audio is not in the row: the row keeps a path into the private Storage bucket `listening-audio`. Grammar rows must match the existing blanks / phrasal / order shape, so a branching conversation cannot be inserted there without a new check or a new table.

Monday refill (`exercise-bank-refill-background`) fills the bank in batch. That is the right rhythm for situations later: generate many, store once, serve many.

### Natural voices

Azure neural voices already in use:

- Woman: `en-US-AvaMultilingualNeural`
- Man: `en-US-AndrewMultilingualNeural`
- Format: `audio-24khz-48kbitrate-mono-mp3`
- Billed unit: spoken characters, not SSML tags (`spokenCharacterCount`)

`savedListeningCachePath` hashes the SSML. The same line is one object in `listening-audio`. Playback uses a short-lived signed URL (`/api/listening-audio` for a bank row the user was already served, or the saved-lesson audio routes). Those routes can synthesize and **write** a new object. The prototype does not call them.

Browser `speechSynthesis` is the fallback already used for single-word pronunciation, not for lesson audio.

### Activity log

`saveTestResult` writes `test_results` with `mode` of `reading`, `listening`, or `grammar` only. Score, total, level, topic, title, and wrong answers are stored. `exercise_bank_serves` is the “already seen this variant” log for banked lessons. Neither table knows about a situation id or a branch.

### Dictionary popup

`DefinedText` splits a line into words. A tap calls `defineInContext`: a few local glosses, then a free dictionary lookup (`dictionary.ts`), and a Gemini sense only when the learner is signed in (`/api/generate`). The popup can also save the headword into Vocabulary Builder when a session exists. The prototype mounts the same popup. No schema change.

### Key vocabulary and Vocabulary Builder

`KeyVocabularyList` is a checkbox list. `saveVocabularyWord` upserts `saved_vocabulary` (term, meaning, example, source, lesson title, topic, level) for the signed-in user. Logged-out taps ask for sign-in. The prototype calls that function only when a session exists. Otherwise the tick stays on the page and says so.

### Achievements

Retro Legends (`legends.ts`) count finished lessons in four modalities: reading, listening, grammar, vocabulary (10 / 50 / 100 / 500, plus global shelves). `recordScoredLesson` is the writer. A situation would need a new modality or a decision to count it as listening. This step does neither.

### Daily tasks

Task packs are a reading, a listening, and a grammar exercise (blanks, phrasal, or order), plus an optional vocabulary quiz. Email reminders use that shape. A situation is not a task step yet.

### Scoreboard

The board sums `test_results` (and challenge attempts) into reading, listening, and grammar. Display names come from the profile `@`. A situation score would not appear until `mode` grows or a new column exists.

### My Progress

Progress charts and the PDF read the same result rows: streak, average, best, and mode labels for Audio, Reading, and Grammar. Same gap as the scoreboard.

### WhatsApp and email sharing

`ShareMenu` builds `https://wa.me/?text=` and a `mailto:` link. The URL is a short `/s/<code>` (`share_codes`) or a hash. The card is one finished exercise, not a branching script. Sharing a situation result can reuse that menu later; the payload would be a result card, not the whole tree.

## What can be reused

- Gemini batch pattern: one call returns the whole tree.
- Bank + serves pattern: one stored scenario, many learners, no repeat of the same variant.
- Azure SSML, voice choice by gender, and hash-based mp3 cache.
- `DefinedText` / `DictionaryPopup`.
- `saveVocabularyWord` for signed-in learners.
- `playEffect` if the learner has already turned sounds on. The prototype also has its own optional square-wave tick so the page is not silent when that profile switch is off.
- Win95 frame (title bar, bevel). The prototype draws its own frame so it does not force Retro 95 on the rest of the app.
- Level labels B1, B2, C1.

## Proposed JSON schema

One document per situation and level. Guided mode is the only one played now. `writing` and `speaking` are flags plus empty slots so later modes do not need a new shape.

```json
{
  "id": "bank-b1",
  "situationId": "bank",
  "title": "At the Bank",
  "level": "B1",
  "mission": "Exchange 200 euros and leave with a receipt.",
  "character": { "name": "Helen Ward", "role": "Bank teller", "gender": "female" },
  "scene": { "image": "/situations/bank-teller.jpg", "alt": "", "credit": "" },
  "modes": { "guided": true, "writing": false, "speaking": false },
  "start": "welcome",
  "nodes": [
    {
      "id": "welcome",
      "speaker": "character",
      "text": "Good morning. How can I help you today?",
      "audioKey": "bank-b1-welcome",
      "writingPrompt": null,
      "speakingPrompt": null,
      "options": [
        {
          "id": "welcome-exchange",
          "text": "I'd like to exchange two hundred euros for US dollars, please.",
          "quality": "correct",
          "explanation": "Polite, with amount and both currencies.",
          "next": "rate"
        }
      ]
    }
  ],
  "endings": [
    { "id": "success", "title": "Exchange complete", "missionAchieved": true, "summary": "" }
  ],
  "vocabulary": [{ "word": "fee", "meaning": "", "example": "" }],
  "expressions": ["Could I have a receipt?"]
}
```

Rules for guided nodes:

- Exactly three options.
- `quality` is `correct`, `partial`, or `wrong`. Partial is half a point.
- Wrong replies are real learner problems (register, politeness, a Spanish false friend, tense, or a misunderstanding), not jokes.
- `next` is another node or an ending.
- `audioKey` is the cache key for that spoken line only. The learner’s reply is not synthesized.
- `writingPrompt` / `speakingPrompt` stay null until those modes exist. A later writing turn can store a model rubric on the node. A speaking turn can store the line the learner should approximate. The branch still uses `next`.

## Storage (later, not in this step)

Do not overload `exercise_bank`: its check constraint rejects unknown kinds.

Proposed, when a migration is allowed:

- `situation_bank`: `situation_id`, `level`, `payload` (the JSON above), `content_hash`, `created_at`.
- `situation_serves`: `user_id`, `situation_id`, `level`, `variant_id`, `served_at`, so the same user is not given the same variant twice.
- `situation_attempts`: `user_id`, `variant_id`, `ending_id`, `percent`, `mission_achieved`, `turns` (jsonb). This is the activity log.
- Audio: one mp3 per `audioKey` in `listening-audio` (or a sibling bucket), path stored next to the key. Never synthesize on each visit.

Generation: one Gemini call per situation × level, in the Monday-style batch or on the first request that finds the cell empty. Never one call per turn.

## Integration phases

1. **Now.** Static JSON, isolated route, browser voice, no scoreboard write.
2. **Bank.** Migration for `situation_bank` + serves. Batch-generate the 12 × 3 cells. Cache TTS once.
3. **Progress.** `situation_attempts` and a line on My Progress. Still not a Retro Legend unless we add a modality.
4. **Tasks.** Optional fourth step in a pack, after grammar.
5. **Scoreboard.** Only after a product decision: own column, or fold into listening. Do not silently add listening points.
6. **Share.** A result card (percent, mission, `@`) through the existing WhatsApp and email menu. Do not put the answer tree in the link.
7. **Writing and speaking.** Fill `writingPrompt` / `speakingPrompt`. Speaking evaluation is a separate model call **after** the learner records, still not once per option.

## Cost sketch (assumptions)

Catalog: 12 situations × 3 levels = 36 scenarios.

Per scenario, one Gemini call:

- Input roughly 1,500–2,500 tokens (instructions, level, mission, schema, “no absurd distractors”).
- Output roughly 2,500–4,000 tokens (about 8–14 nodes × 3 options).
- Budget two calls when the first JSON fails validation.
- **About 36–72 Gemini calls for the whole catalog**, then zero per learner.

Per scenario, TTS of the interlocutor only:

- About 8–14 lines × 120–160 spoken characters ≈ **1,000–2,200 characters**.
- 36 scenarios × ~1,600 characters ≈ **60,000 characters** once.
- A second pace (the app’s 75% slow file) doubles that to ~120,000 if we cache both.
- Azure neural list price is on the order of **$16 per million characters**, so the full catalog is well under **$2** even with a slow copy. Replays cost nothing if the mp3 is reused.
- Learner replies are spoken after Helen, from a committed Andrew recording named `<audioKey>-opt<N>.mp3`.

The Bank prototype in this PR is hand-written. It spends **no Gemini calls and no TTS characters**.

## Voice on the prototype

`/situations-prototype` plays `/situations/audio/<audioKey>.mp3`. The Bank lines are Ava (`en-US-AvaMultilingualNeural`, `audio-24khz-48kbitrate-mono-mp3`), committed in the repo, with no Storage write. After the learner picks a reply, the page plays `/situations/audio/<audioKey>-opt<N>.mp3` (N is 1–3 in JSON order) before the feedback appears. Those files are Andrew (`en-US-AndrewMultilingualNeural`), committed next to Helen's Ava files. If a file fails to load, the page falls back to `speechSynthesis` (a male English voice for the reply, when the browser has one) with no on-screen note. Replay still repeats Helen. "Your reply" repeats the chosen line. It does not call `/api/listening-audio` or the saved-audio routes.
