import { expect, it } from "vite-plus/test";
import { z } from "zod";
import { createServer } from "../src/server.ts";
import { mcpRequest } from "./helpers.ts";

const replySchema = z.object({
	result: z.object({
		structuredContent: z.object({ greeting: z.string() }),
	}),
});

// Calls the greet tool once through /mcp and returns the greeting text.
async function greet(name: string): Promise<string> {
	const message = await mcpRequest(replySchema, "tools/call", {
		name: "greet",
		arguments: { name },
	});
	return message.result.structuredContent.greeting;
}

it("answers 20 concurrent greet calls, each with its own name", async () => {
	const names = Array.from({ length: 20 }, (_, index) => `Person${index}X`);

	// All 20 requests are in flight together; nothing waits for another to finish.
	const greetings = await Promise.all(names.map((name) => greet(name)));

	for (const [index, name] of names.entries()) {
		expect(greetings[index]).toBe(`Hello, ${name}! Great to meet you.`);
		// No reply may mention anyone else's name (the "X" suffix keeps Person1X
		// from matching inside Person11X).
		for (const other of names.filter((candidate) => candidate !== name)) {
			expect(greetings[index]).not.toContain(other);
		}
	}
});

it("builds a new McpServer on every call to the factory", () => {
	expect(createServer()).not.toBe(createServer());
});
