import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getNote, noteIdSchema, noteSchema } from "../notes.ts";

const inputSchema = z.object({
	id: noteIdSchema.describe(
		"The ID of the note to read, as returned by list_notes or create_note.",
	),
});

export function registerGetNote(server: McpServer): void {
	server.registerTool(
		"get_note",
		{
			title: "Get a note",
			description:
				"Returns one note's full text, title, tags, kind and creation time by its ID. " +
				"Use it after list_notes when the user asks what a specific note says, or when you already have a note's ID. " +
				"If you do not know the ID, call list_notes first.",
			inputSchema,
			outputSchema: noteSchema,
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ id }) => {
			const note = await getNote(id);
			if (note === null) {
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `No note has the ID '${id}'. Call list_notes to find the right ID.`,
						},
					],
				};
			}
			const tags = note.tags.length > 0 ? note.tags.join(", ") : "none";
			return {
				content: [
					{
						type: "text",
						text: `${note.title} (${note.kind}, created ${note.createdAt})\nTags: ${tags}\n\n${note.body}`,
					},
				],
				structuredContent: note,
			};
		},
	);
}
