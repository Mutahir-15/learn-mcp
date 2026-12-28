import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { listNotes, noteSummarySchema } from "../notes.ts";

const inputSchema = z.object({
	limit: z
		.number()
		.int()
		.min(1)
		.max(50)
		.default(20)
		.describe("How many notes to return, from 1 to 50. Defaults to 20."),
	cursor: z
		.string()
		.trim()
		.min(1)
		.max(512)
		.optional()
		.describe(
			"The nextCursor value from an earlier list_notes result, to fetch the next page. Leave it out for the first page.",
		),
});

const outputSchema = z.object({
	notes: z
		.array(noteSummarySchema)
		.describe(
			"A page of note summaries, newest first. Use get_note with an ID to read a note's full text.",
		),
	nextCursor: z
		.string()
		.nullable()
		.describe(
			"Pass this back as cursor to get the next page, or null when there are no more notes.",
		),
});

export function registerListNotes(server: McpServer): void {
	server.registerTool(
		"list_notes",
		{
			title: "List notes",
			description:
				"Lists account notes as short summaries (ID, title, kind, tags and creation time), newest first. " +
				"Use it when the user asks which notes exist, what they have written down, or needs a note's ID. " +
				"It returns a page of up to `limit` summaries plus a `nextCursor`; pass that cursor back to see more. " +
				"It does not return note text (use get_note with an ID) and it does not search inside notes.",
			inputSchema,
			outputSchema,
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ limit, cursor }) => {
			const result = await listNotes({ limit, cursor });
			const lines = result.notes.map(
				(note) => `- ${note.id}: ${note.title} (${note.kind}, ${note.createdAt})`,
			);
			const summary =
				result.notes.length === 0
					? "No notes on this page."
					: `Found ${result.notes.length} note${result.notes.length === 1 ? "" : "s"}:\n${lines.join("\n")}`;
			const text = result.nextCursor
				? `${summary}\nMore notes exist. Call list_notes again with cursor "${result.nextCursor}" to see the next page.`
				: summary;
			return {
				content: [{ type: "text", text }],
				structuredContent: result,
			};
		},
	);
}
