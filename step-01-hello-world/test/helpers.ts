import { exports } from "cloudflare:workers";
import { expect } from "vite-plus/test";
import type { z } from "zod";

let nextId = 1;

// Sends one JSON-RPC request to /mcp and returns the reply parsed with `schema`.
// The handler answers in the SSE format, so the message is on the "data:" line.
export async function mcpRequest<Schema extends z.ZodType>(
	schema: Schema,
	method: string,
	params: { name?: string; arguments?: Record<string, string> } = {},
): Promise<z.infer<Schema>> {
	const response = await exports.default.fetch("https://example.com/mcp", {
		method: "POST",
		headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
		body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
	});
	expect(response.status).toBe(200);
	const text = await response.text();
	const data = text.split("\n").find((line) => line.startsWith("data: "));
	return schema.parse(JSON.parse(data ? data.slice("data: ".length) : text));
}
