import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { deleteNote, noteIdSchema } from "../notes.ts";

const inputSchema = z.object({
	id: noteIdSchema.describe(
		"The ID of the note to delete, as returned by list_notes or create_note.",
	),
});

const outputSchema = z.object({
	id: z.string().describe("The ID of the note that was deleted."),
	deleted: z.boolean().describe("True when the note was deleted."),
});

export function registerDeleteNote(server: McpServer): void {
	server.registerTool(
		"delete_note",
		{
			title: "Delete a note",
			description:
				"Permanently deletes one note by its ID. Use it only when the user clearly asks to delete or remove a note. " +
				"If you do not know the ID, call list_notes first. This cannot be undone.",
			inputSchema,
			outputSchema,
			annotations: {
				readOnlyHint: false,
				destructiveHint: true,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ id }) => {
			const note = await deleteNote(id);
			if (note === null) {
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `No note has the ID '${id}', so nothing was deleted. Call list_notes to find the right ID.`,
						},
					],
				};
			}
			return {
				content: [{ type: "text", text: `Deleted note ${note.id}: ${note.title}` }],
				structuredContent: { id: note.id, deleted: true },
			};
		},
	);
}
