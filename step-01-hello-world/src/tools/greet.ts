import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const inputSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1)
		.max(100)
		.describe("The name of the person to greet, for example 'Ayesha'."),
});

const outputSchema = z.object({
	greeting: z.string().describe("The greeting text."),
});

export function registerGreet(server: McpServer): void {
	server.registerTool(
		"greet",
		{
			title: "Greet someone",
			description:
				"Returns a friendly greeting for one person by name. Use it when the user asks to greet, " +
				"welcome or say hello to someone. It does not tell the time: use get_time for that.",
			inputSchema,
			outputSchema,
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		({ name }) => {
			const output = { greeting: `Hello, ${name}! Great to meet you.` };
			return {
				content: [{ type: "text", text: output.greeting }],
				structuredContent: output,
			};
		},
	);
}
