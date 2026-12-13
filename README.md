# Story Site

A story website where users enter an idea and the site turns it into a complete book with chapters, characters, and a summary.

## What it does

- Write a story idea in Arabic
- Choose the genre (adventure, fantasy, children, and more), audience, and length (3, 5, or 7 chapters)
- Optionally set the hero's name and the setting
- The site creates a full book with a title, summary, characters, and connected chapters
- Books are saved to a library, where they can be read, extended with a new chapter, downloaded as text, or deleted

## Tech

- React + TypeScript client in `client/`
- Server actions in `server/src/actions.ts`
- Drizzle SQL migrations in `drizzle/`
- Built as a Muse web artifact (see `space.json` and `AGENTS.md`)

## Note

This project was built inside Muse as a hosted web artifact. The code here is the artifact's source; running it outside Muse needs the Muse space runtime and its `@hatch/space-sdk`.
