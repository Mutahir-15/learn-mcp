import { expect, it } from "vite-plus/test";
import { z } from "zod";
import { createServer } from "../src/server.ts";
import { mcpRequest } from "./helpers.ts";

it("builds a new McpServer on every call to the factory", () => {
	expect(createServer()).not.toBe(createServer());
});

const createdSchema = z.object({
	result: z.object({
		structuredContent: z.object({ id: z.string(), title: z.string() }),
	}),
});
const readSchema = z.object({
	result: z.object({
		structuredContent: z.object({ id: z.string(), title: z.string() }),
	}),
});

it("keeps 20 concurrently created notes in KV, readable by later requests", async () => {
	const titles = Array.from({ length: 20 }, (_, index) => `Concurrent note ${index}`);

	// All 20 calls are in flight together; each request gets its own McpServer.
	const created = await Promise.all(
		titles.map((title) =>
			mcpRequest(createdSchema, "tools/call", {
				name: "create_note",
				arguments: { title, body: "Written during a concurrent test." },
			}),
		),
	);
	const ids = created.map((message) => message.result.structuredContent.id);
	expect(new Set(ids).size).toBe(20);

	// New requests, each with a fresh server, read every note back from KV.
	const read = await Promise.all(
		ids.map((id) => mcpRequest(readSchema, "tools/call", { name: "get_note", arguments: { id } })),
	);
	expect(read.map((message) => message.result.structuredContent.title).toSorted()).toEqual(
		titles.toSorted(),
	);
}, 20_000);
