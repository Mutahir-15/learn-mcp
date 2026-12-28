import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { createNote, noteKindSchema, noteSchema } from "../notes.ts";

const inputSchema = z.object({
	title: z
		.string()
		.trim()
		.min(1)
		.max(120)
		.describe(
			"A short title for the note, 1 to 120 characters, for example 'Karachi Foods price list'.",
		),
	body: z
		.string()
		.trim()
		.min(1)
		.max(10_000)
		.describe("The note's full text, 1 to 10,000 characters."),
	tags: z
		.array(z.string().trim().min(1).max(32))
		.max(10)
		.default([])
		.describe(
			"Up to 10 short tags that group related notes, such as 'karachi-foods' or 'pricing'. Stored lowercased. Optional; defaults to none.",
		),
	kind: noteKindSchema
		.default("general")
		.describe(
			"The kind of note: 'call', 'meeting', 'task' or 'general'. Optional; defaults to 'general'.",
		),
});

export function registerCreateNote(server: McpServer): void {
	server.registerTool(
		"create_note",
		{
			title: "Create a note",
			description:
				"Creates a new note and stores it under a new ID. Use it when the user asks to write down, save, add or record a note, " +
				"for example what a customer said on a call. It adds a note; to change an existing one, create a new note instead. " +
				"It returns the created note, including the ID needed for get_note and delete_note.",
			inputSchema,
			outputSchema: noteSchema,
			annotations: {
				readOnlyHint: false,
				destructiveHint: false,
				idempotentHint: false,
				openWorldHint: false,
			},
		},
		async ({ title, body, tags, kind }) => {
			const note = await createNote({ title, body, tags, kind });
			return {
				content: [{ type: "text", text: `Created note ${note.id}: ${note.title}` }],
				structuredContent: note,
			};
		},
	);
}
