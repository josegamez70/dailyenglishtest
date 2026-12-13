# Situations as a conversation

This note is the audit and the design for the Hospital and Airport prototype. It does not change Gemini, Stripe, or the daily one-attempt rule.

## What exists today

`/situations` is Real Life Situations. Twelve catalog cards are in a dropdown. Bank, Restaurant, and Airport (B1, B2, C1) play a fixed script: one interlocutor line, three shuffled choices, a Continue button, then a mission evaluation. Hospital and the other eight cards say Coming soon. The daily situation is a separate generated visit, one attempt per Madrid day, stored in `daily_situation_attempts`. Example completions can land in `situation_completions`. Neither table is required for this prototype.

Audio for the catalog examples is a file per line under `public/situations/audio/`. Daily audio is Azure neural speech in the `daily-situations` bucket: Ava (`en-US-AvaMultilingualNeural`) for the interlocutor when she is a woman, Andrew (`en-US-AndrewMultilingualNeural`) for the learner. A missing file is the only reason the older player uses the browser voice. Generation of a daily visit is one Gemini call for the whole script, then a background job records clips. It is not a model call per turn.

Vocabulary Builder already accepts `saveVocabularyWord` into `saved_vocabulary`. The dictionary popup is `DefinedText`. Sharing elsewhere uses `https://wa.me/?text=` and `mailto:`. No mail is sent by the app.

PR #206 replaced the end quiz with a mission evaluation: clearest replies out of turns, a clearer line, a short why, and whether the mission was achieved. That screen still waits for Continue between turns and scores choices as correct, partial, or wrong.

## What this prototype changes

Hospital and Airport use a new player. Bank, Restaurant, the other Coming soon cards, and the daily visit stay on the old player. Airport's old scripts remain in the catalog for reference; the example buttons open the adventure instead.

The prototype is pre-written. Nothing calls Gemini when the learner taps a line.

## JSON shape

One document per place and level. `quality` describes the line, not a quiz grade. `next` is another node or an outcome. The same `audioKey` is one recording, so a repeated sentence is not recorded twice.

```json
{
  "id": "hospital-b1",
  "situationId": "hospital",
  "level": "B1",
  "title": "At the Hospital",
  "briefing": "Short. It does not reveal the best lines.",
  "character": { "name": "Maya Chen", "role": "Receptionist", "gender": "female" },
  "scene": { "image": "/situations/hospital.jpg", "alt": "", "credit": "" },
  "objectives": [
    { "id": "clinic", "text": "Say which clinic the appointment is for.", "main": true },
    { "id": "name", "text": "Give the name on the appointment." },
    { "id": "seat", "text": "Go to the waiting place she names." }
  ],
  "start": "open",
  "nodes": [
    {
      "id": "open",
      "text": "Good morning. Do you have an appointment today?",
      "audioKey": "hospital-b1-open",
      "timeoutOption": "open-1",
      "complication": "",
      "listening": {
        "prompt": "Where did she tell you to sit?",
        "choices": ["The blue chairs by the window", "By the main door", "In the cafe"],
        "answer": "The blue chairs by the window"
      },
      "options": [
        {
          "id": "open-0",
          "text": "Yes. Oncology at ten, please.",
          "audioKey": "hospital-b1-open-0",
          "quality": "optimal",
          "next": "name",
          "sets": ["clinic"],
          "review": "Shown only on the results screen."
        }
      ]
    }
  ],
  "outcomes": [
    {
      "id": "done",
      "kind": "accomplished",
      "title": "MISSION ACCOMPLISHED",
      "summary": "In-character. Not a generic failure banner."
    }
  ],
  "vocabulary": [{ "word": "clinic", "meaning": "", "example": "" }],
  "expressions": ["Where should I wait?"]
}
```

`quality` is `optimal`, `acceptable`, `ineffective`, or `needs-clarification`. Each node has two or three options. `sets` marks objectives completed by that line. `complication` is a short scene change, empty on an ordinary turn. `timeoutOption` is the line Expert mode plays if the twenty seconds run out. `listening` is optional and is scored only on the results screen, and only if that node was heard. `review` is pedagogical and is not shown during the conversation.

Outcomes are `accomplished` (MISSION ACCOMPLISHED), `partial` (PARTIALLY COMPLETED), or `failed` (FAILED). In the hospital, a failed visit means the desk does not have the learner on the call list yet. It is never a refusal of care.

`scripts/check-adventures.ts` walks every branch. It fails if a node is unreachable, a path cycles, a path does not end, a path is shorter than 6 turns or longer than 10, or an outcome cannot be reached.

## How a turn plays

The briefing names the goals and does not show the best sentences. The learner picks TRAINING, CHALLENGE, or EXPERT. Those modes are not levels.

The interlocutor line plays on its own. Two or three options are visible. A tap plays the learner's line (Andrew), then the interlocutor's reaction (Ava), with no Continue button. Pause and Replay sit with the line. TRAINING shows the transcript, the dictionary, and a hint that names an open goal rather than the answer, and replay is unlimited. CHALLENGE hides the transcript until the learner asks. EXPERT has no hint, two replays, and a twenty-second timer. The history is a collapsible chat. The scene image stays short so the line and the options fit on a phone.

The results screen lists objectives, the outcome, how many replies were the most natural, the lines that can be more natural, the aids used, vocabulary with a save into Vocabulary Builder, a separate listening check, a replay of both voices, and share via the Web Share API, WhatsApp, or a mailto link. The app does not send email.

## Custom situations later

Not built. A future screen would take a theme, a level, and a goal, the same idea as one custom reading or listening topic per Madrid day. One model call would return this JSON. `checkAdventure` would accept or reject it. A background job would record any audio key that is not already stored. The player would be the one on this page.

## Daily visit

From 13 December 2026 the midnight job writes two versions of the same place. The guided script is the six-line visit. The adventure is a tree whose turn order depends on the level, with objective ids from the place. Both sit on the same `daily_situations` row: `scenario` and `adventure`. If one fails, the other is still saved. The learner chooses Guiado or Aventura before starting. The first format they finish is the daily attempt. The other stays playable and does not score. Older rows have only `scenario` and show Guiado. A preview may rehearse a `2099` date only. The preview schedule does not write the real day. Each level draws a random place the other levels have not used that day, and skips that level's recent places while another place is free. The next day, those adventure rows show under Examples as From previous days. Playing one does not count as the daily attempt. Straight-line rows stay out of that list.

Staff lines are recorded with Ava and the learner's lines with Andrew. One level is about 39 clips. At roughly 2,500 spoken characters a level, a month of three levels is about 230,000 characters, inside the 500,000 free allowance.

## Audio and data

Clips for this prototype are files under `public/situations/audio/adv/`, one file per audio key, Ava then Andrew. They are not written into the production `daily-situations` bucket. No migration. The daily attempt table is untouched. A saved vocabulary word uses the existing `saved_vocabulary` table.
