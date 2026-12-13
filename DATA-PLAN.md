# Data Plan

## Context provenance
- `طيب ابغا اسوي موقع قصص يخلي المستخدم يصنع قصصه من خلال انه يطرح فكره للموقع و يصنع كتاب من فكرة المستخدم` (verbatim user request; the whole artifact is built around it: user submits an idea, the site generates a full book from it)
- User communicates in Arabic (Saudi dialect) per standing context; the entire UI and generated stories are in Arabic, RTL layout.
- User follows Reedsy fiction-writing lessons (standing memory) — a story-crafting tool fits their interests; genre/tone controls are included in the create form.

## Tested sources
### ctx.inference.complete (server-side model inference)
**Used by**: `generateBook` and `extendBook` actions
**Test command**: `bun /opt/muse/assets/spaces/ts-runtime/dist/probe-ctx.js < /tmp/probe4.ts` — snippet calls `ctx.inference.complete(prompt, { schema: StorySchema, system: '...' })` where StorySchema is a Zod object `{title, genre, summary, chapters: [{title, content}]}`. Note: the probe runner passes `(ctx, z)` and the signature is `complete(promptString, {schema, system})`, not a messages array.
**Sample output**: For the idea «قط صغير يبحث عن القمر المفقود» it returned a complete Arabic book: title «لولو والقمر المفقود», genre «قصة أطفال / مغامرة خيالية», a summary, and 3 full chapters («الليلة التي اختفى فيها القمر», «رحلة عبر الغيوم», «عودة النور») each ~150 words of coherent Arabic prose continuing the same plot and characters.
**Processing**: The action builds the prompt from the user's idea + chosen genre + audience + length (3/5/7 chapters) + optional hero name and setting; the returned structured object is validated by the Zod schema, then saved verbatim into `books` + `chapters` tables. `extendBook` re-sends the book's idea, summary and last chapter text and asks for one continuing chapter, appended at the next position.

## Long-term data behavior
- **Refresh policy**: None — books are user-created records, generated once on demand; no external feed to refresh.
- **Growth**: One `books` row + N `chapters` rows per creation; `extendBook` appends one chapter row. Users can delete books (chapters cascade by explicit delete in the action).
- **Ordering**: Library lists newest first; chapters read in position order.
- **Time semantics**: `created_at` is a creation instant rendered viewer-local.

## Rejected approaches
- **Tried**: `ctx.inference.complete` with a `{messages}` argument
  **Why rejected**: Probe returned `ctx.inference.complete requires a schema (a Zod schema) in options`; the real signature is `complete(prompt, {schema, system})`, verified working in probe4.
- **Tried**: Seeding example books so the library isn't empty
  **Why rejected**: No user-supplied stories exist; invented books would be fake user records. The library starts empty with an honest empty state, and tappable idea-suggestion chips (clearly just prompts the user can edit) help the first creation.
- **Tried**: AI-generated cover images per book
  **Why rejected**: Adds a slow, failure-prone generation step per book; instead each book gets a typographic CSS cover whose palette and ornament derive from its genre — instant, always available, and looks like a designed book cover.
