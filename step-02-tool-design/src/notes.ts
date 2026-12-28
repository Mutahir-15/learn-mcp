import { env } from "cloudflare:workers";
import { z } from "zod";

// Notes live in Workers KV under `note:<id>`. The namespace is bound as `NOTES`
// in cloudflare.config.ts, so every copy of this Worker reads the same data.
export const NOTE_KEY_PREFIX = "note:";

// The kinds of note a sales rep can record. Shared by the tool schema and stored notes.
export const NOTE_KINDS = ["call", "meeting", "task", "general"] as const;
export const noteKindSchema = z.enum(NOTE_KINDS);

// Input IDs are checked before a handler runs. The pattern matches newNoteId() below.
export const noteIdSchema = z
	.string()
	.trim()
	.regex(/^[0-9a-z]{11}-[0-9a-f]{8}$/, "Expected a note ID from create_note or list_notes.");

export const noteSchema = z.object({
	id: z.string().describe("The note's unique ID. Pass it to get_note or delete_note."),
	title: z.string().describe("Short title of the note."),
	body: z.string().describe("The note's full text."),
	tags: z.array(z.string()).describe("Lowercase tags that group related notes."),
	kind: noteKindSchema.describe("The kind of note: call, meeting, task or general."),
	createdAt: z.string().describe("When the note was created, as an ISO 8601 UTC timestamp."),
});
export type Note = z.infer<typeof noteSchema>;

// The small summary kept in each key's KV metadata, so list_notes never reads full note bodies.
const noteMetadataSchema = z.object({
	title: z.string(),
	kind: noteKindSchema,
	tags: z.array(z.string()),
	createdAt: z.string(),
});
type NoteMetadata = z.infer<typeof noteMetadataSchema>;

export const noteSummarySchema = noteMetadataSchema.extend({
	id: z.string().describe("The note's unique ID. Use get_note to read the full note."),
});
export type NoteSummary = z.infer<typeof noteSummarySchema>;

function keyFor(id: string): string {
	return `${NOTE_KEY_PREFIX}${id}`;
}

// KV returns keys in lexicographic order. Counting the timestamp down makes a
// newer note sort before an older one, so list_notes pages newest-first with
// KV's own cursor instead of sorting in memory.
function newNoteId(now: number): string {
	const reversedTime = (Number.MAX_SAFE_INTEGER - now).toString(36).padStart(11, "0");
	const random = crypto.randomUUID().slice(0, 8);
	return `${reversedTime}-${random}`;
}

export interface CreateNoteInput {
	title: string;
	body: string;
	tags: Array<string>;
	kind: Note["kind"];
}

export async function createNote(input: CreateNoteInput): Promise<Note> {
	const now = Date.now();
	const note: Note = {
		id: newNoteId(now),
		title: input.title,
		body: input.body,
		// Trim, lowercase and deduplicate tags so "Karachi Foods" and "karachi foods" match.
		tags: [...new Set(input.tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))],
		kind: input.kind,
		createdAt: new Date(now).toISOString(),
	};
	const metadata: NoteMetadata = {
		title: note.title,
		kind: note.kind,
		tags: note.tags,
		createdAt: note.createdAt,
	};
	await env.NOTES.put(keyFor(note.id), JSON.stringify(note), { metadata });
	return note;
}

export async function getNote(id: string): Promise<Note | null> {
	const raw = await env.NOTES.get(keyFor(id), "json");
	if (raw === null) {
		return null;
	}
	// Data read from storage is checked against the schema before the tools use it.
	return noteSchema.parse(raw);
}

export async function listNotes(options: {
	limit: number;
	cursor?: string;
}): Promise<{ notes: Array<NoteSummary>; nextCursor: string | null }> {
	const page = await env.NOTES.list<NoteMetadata>({
		prefix: NOTE_KEY_PREFIX,
		limit: options.limit,
		cursor: options.cursor,
	});
	const notes = page.keys.map((key) => {
		const metadata = noteMetadataSchema.parse(key.metadata);
		return { id: key.name.slice(NOTE_KEY_PREFIX.length), ...metadata };
	});
	return {
		notes,
		nextCursor: page.list_complete ? null : page.cursor,
	};
}

// Returns the deleted note, or null when no note has that ID.
export async function deleteNote(id: string): Promise<Note | null> {
	const note = await getNote(id);
	if (note === null) {
		return null;
	}
	await env.NOTES.delete(keyFor(id));
	return note;
}
