import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// Deliberately badly designed tool: vague name, no description, loose schema
const badInputSchema = z.object({
	data: z.any().optional(),
});

export function registerBadTool(server: McpServer): void {
	server.registerTool(
		"do_thing",
		{
			title: "Do thing",
			description: "", // No description provided
			inputSchema: badInputSchema,
		},
		async ({ data }) => {
			return {
				content: [{ type: "text", text: `Done: ${JSON.stringify(data)}` }],
			};
		},
	);
}
