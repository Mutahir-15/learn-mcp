import { env } from "cloudflare:workers";
import { beforeEach, expect, it } from "vite-plus/test";
import { z } from "zod";
import { mcpRequest } from "./helpers.ts";

const toolSchema = z.object({
	name: z.string(),
	title: z.string().optional(),
	description: z.string(),
	inputSchema: z.object({
		required: z.array(z.string()).optional(),
		properties: z.record(z.string(), z.unknown()).optional(),
	}),
	outputSchema: z
		.object({
			type: z.string(),
			properties: z.record(z.string(), z.unknown()).optional(),
		})
		.optional(),
	annotations: z
		.object({
			readOnlyHint: z.boolean().optional(),
			destructiveHint: z.boolean().optional(),
			idempotentHint: z.boolean().optional(),
			openWorldHint: z.boolean().optional(),
		})
		.optional(),
});
const listSchema = z.object({ tools: z.array(toolSchema) });
const noteSchema = z.object({
	id: z.string(),
	title: z.string(),
	body: z.string(),
	tags: z.array(z.string()),
	kind: z.enum(["call", "meeting", "task", "general"]),
	createdAt: z.string(),
});
const noteSummarySchema = noteSchema.omit({ body: true });
const notesPageSchema = z.object({
	notes: z.array(noteSummarySchema),
	nextCursor: z.string().nullable(),
});
const deleteSchema = z.object({ id: z.string(), deleted: z.boolean() });
const callSchema = z.object({
	content: z.array(z.object({ type: z.string(), text: z.string() })),
	structuredContent: z.unknown().optional(),
	isError: z.boolean().optional(),
});
const errorSchema = z.object({ error: z.object({ message: z.string() }) });
const replySchema = z.union([errorSchema, z.object({ result: callSchema })]);

async function listTools() {
	const message = await mcpRequest(z.object({ result: listSchema }), "tools/list");
	return message.result.tools;
}

// Returns the tool result, or null when the server rejected the call itself
// (a JSON-RPC error, for example for arguments that fail the input schema).
async function callTool(name: string, args: object = {}) {
	const message = await mcpRequest(replySchema, "tools/call", { name, arguments: args });
	return "error" in message ? null : message.result;
}

// Each test starts with an empty notes namespace, so one test's notes never
// appear in another's list.
async function clearNotes(): Promise<void> {
	let cursor: string | undefined;
	do {
		const page = await env.NOTES.list({ prefix: "note:", cursor });
		await Promise.all(page.keys.map((key) => env.NOTES.delete(key.name)));
		cursor = page.list_complete ? undefined : page.cursor;
	} while (cursor !== undefined);
}

beforeEach(clearNotes);

async function create(title: string, body = "Body text.", extra: object = {}) {
	const result = await callTool("create_note", { title, body, ...extra });
	expect(result?.isError).toBeUndefined();
	return noteSchema.parse(result?.structuredContent);
}

it("lists the four notes tools with required inputs and safety annotations", async () => {
	const tools = await listTools();
	expect(tools.map((tool) => tool.name).toSorted()).toEqual([
		"create_note",
		"delete_note",
		"get_note",
		"list_notes",
	]);

	for (const tool of tools) {
		expect(tool.title).toBeTruthy();
		expect(tool.description.length).toBeGreaterThan(20);
		// Every tool advertises the shape of its structuredContent.
		expect(tool.outputSchema).toMatchObject({ type: "object" });
	}

	const byName = new Map(tools.map((tool) => [tool.name, tool]));
	expect(byName.get("create_note")?.inputSchema.required?.toSorted()).toEqual(["body", "title"]);
	expect(byName.get("get_note")?.inputSchema.required).toEqual(["id"]);
	expect(byName.get("delete_note")?.inputSchema.required).toEqual(["id"]);
	expect(byName.get("list_notes")?.inputSchema.required ?? []).toEqual([]);

	expect(byName.get("list_notes")?.annotations).toEqual({
		readOnlyHint: true,
		destructiveHint: false,
		idempotentHint: true,
		openWorldHint: false,
	});
	expect(byName.get("get_note")?.annotations).toEqual({
		readOnlyHint: true,
		destructiveHint: false,
		idempotentHint: true,
		openWorldHint: false,
	});
	expect(byName.get("create_note")?.annotations).toEqual({
		readOnlyHint: false,
		destructiveHint: false,
		idempotentHint: false,
		openWorldHint: false,
	});
	expect(byName.get("delete_note")?.annotations).toEqual({
		readOnlyHint: false,
		destructiveHint: true,
		idempotentHint: true,
		openWorldHint: false,
	});
});

it("returns a short text summary alongside structured content for every tool", async () => {
	const note = await create("Karachi Foods", "Wants a price list on Friday.");

	const calls: Array<[string, object]> = [
		["create_note", { title: "Second note", body: "Another body." }],
		["list_notes", {}],
		["get_note", { id: note.id }],
		["delete_note", { id: note.id }],
	];
	for (const [name, args] of calls) {
		const result = await callTool(name, args);
		expect(result?.isError).toBeUndefined();
		expect(result?.structuredContent).toBeTypeOf("object");
		expect(result?.content).toHaveLength(1);
		expect(result?.content[0]?.type).toBe("text");
		expect(result?.content[0]?.text.length).toBeGreaterThan(0);
	}

	const created = await callTool("create_note", { title: "Text check", body: "Body." });
	expect(created?.content[0]?.text).toMatch(/^Created note \S+: Text check$/);
	const deleted = await callTool("delete_note", {
		id: noteSchema.parse(created?.structuredContent).id,
	});
	expect(deleted?.content[0]?.text).toMatch(/^Deleted note \S+: Text check$/);
});

it("create_note stores a note and returns its full shape with defaults", async () => {
	const result = await callTool("create_note", {
		title: "  Karachi Foods price list  ",
		body: "  Called Ali.  ",
	});
	expect(result?.isError).toBeUndefined();
	const note = noteSchema.parse(result?.structuredContent);
	expect(note).toMatchObject({
		title: "Karachi Foods price list",
		body: "Called Ali.",
		tags: [],
		kind: "general",
	});
	expect(note.id).toMatch(/^[0-9a-z]{11}-[0-9a-f]{8}$/);
	expect(Number.isNaN(Date.parse(note.createdAt))).toBe(false);
	expect(result?.content[0]?.text).toBe(`Created note ${note.id}: Karachi Foods price list`);

	const withOptions = await create("Karachi Foods call", "Wants a price list on Friday.", {
		tags: [" Pricing ", "pricing", "Karachi-Foods"],
		kind: "call",
	});
	expect(withOptions.tags).toEqual(["pricing", "karachi-foods"]);
	expect(withOptions.kind).toBe("call");
});

it("get_note returns one note, and a missing ID explains what to do next", async () => {
	const created = await create("Karachi Foods", "Wants a price list on Friday.", { kind: "call" });

	const found = await callTool("get_note", { id: created.id });
	expect(found?.isError).toBeUndefined();
	expect(noteSchema.parse(found?.structuredContent)).toEqual(created);
	expect(found?.content[0]?.text).toContain("Wants a price list on Friday.");

	const missing = await callTool("get_note", { id: "00000000000-00000000" });
	expect(missing?.isError).toBe(true);
	expect(missing?.content[0]?.text).toContain("No note has the ID");
	expect(missing?.content[0]?.text).toContain("list_notes");
});

it("list_notes returns newest-first summaries and pages with a cursor", async () => {
	expect(notesPageSchema.parse((await callTool("list_notes"))?.structuredContent)).toEqual({
		notes: [],
		nextCursor: null,
	});

	const first = await create("First note");
	// A few milliseconds between notes keeps their creation order clear.
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 5);
	});
	const second = await create("Second note");
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 5);
	});
	const third = await create("Third note");

	const page1 = await callTool("list_notes", { limit: 2 });
	const parsed1 = notesPageSchema.parse(page1?.structuredContent);
	expect(parsed1.notes.map((note) => note.id)).toEqual([third.id, second.id]);
	expect(parsed1.notes.map((note) => note.title)).toEqual(["Third note", "Second note"]);
	expect(parsed1.notes[0]).not.toHaveProperty("body");
	expect(parsed1.nextCursor).toBeTypeOf("string");
	expect(page1?.content[0]?.text).toContain("next page");

	const page2 = await callTool("list_notes", { limit: 2, cursor: parsed1.nextCursor });
	const parsed2 = notesPageSchema.parse(page2?.structuredContent);
	expect(parsed2.notes.map((note) => note.id)).toEqual([first.id]);
	expect(parsed2.nextCursor).toBeNull();
});

it("delete_note removes a note, and deleting a missing note is an error", async () => {
	const note = await create("Temporary note");

	const deleted = await callTool("delete_note", { id: note.id });
	expect(deleted?.isError).toBeUndefined();
	expect(deleteSchema.parse(deleted?.structuredContent)).toEqual({ id: note.id, deleted: true });
	expect(deleted?.content[0]?.text).toBe(`Deleted note ${note.id}: Temporary note`);

	const gone = await callTool("get_note", { id: note.id });
	expect(gone?.isError).toBe(true);

	const again = await callTool("delete_note", { id: note.id });
	expect(again?.isError).toBe(true);
	expect(again?.content[0]?.text).toContain("list_notes");
});

it("rejects invalid inputs before a handler runs", async () => {
	const badCalls: Array<[string, object]> = [
		["create_note", {}],
		["create_note", { title: "   ", body: "Body" }],
		["create_note", { title: "Title", body: "   " }],
		["create_note", { title: "x".repeat(121), body: "Body" }],
		["create_note", { title: "Title", body: "x".repeat(10_001) }],
		["create_note", { title: "Title", body: "Body", kind: "reminder" }],
		[
			"create_note",
			{
				title: "Title",
				body: "Body",
				tags: Array.from({ length: 11 }, (_, index) => `tag-${index}`),
			},
		],
		["create_note", { title: "Title", body: "Body", tags: ["x".repeat(33)] }],
		["get_note", { id: "not-a-note-id" }],
		["delete_note", {}],
		["delete_note", { id: "../../other-key" }],
		["list_notes", { limit: 0 }],
		["list_notes", { limit: 51 }],
		["list_notes", { limit: 2.5 }],
	];

	for (const [name, args] of badCalls) {
		const result = await callTool(name, args);
		// Either a JSON-RPC error or a tool error is fine; success is not.
		expect(result === null || result.isError === true).toBe(true);
	}

	const after = notesPageSchema.parse((await callTool("list_notes"))?.structuredContent);
	expect(after.notes).toEqual([]);
});
