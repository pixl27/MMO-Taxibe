# @taxibe/tool-gdd

Generates the Word game design document, `docs/MMO-Taxibe-GDD.docx`, with the `docx` library.

## How it fits

- `docs/design-notes.md` is the source of truth for the design.
- `generate-gdd.js` holds the same content laid out as a document. When the design changes: update the notes first, mirror the change here, then rebuild.

## Inputs and outputs

- **Input:** the content written in `generate-gdd.js`.
- **Output:** `docs/MMO-Taxibe-GDD.docx`, or the path given as the first argument.

## Commands

Run from the repo root:

```
corepack pnpm gdd
```

Close the document in Word first: Windows locks open files, and the build fails with `EBUSY`.

## Testing

Open the generated `.docx`, accept Word's prompt to update fields (fills the table of contents), and check the version on the title page and the changed sections.
