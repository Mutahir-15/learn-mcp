import { expect, it } from "vite-plus/test";
import { z } from "zod";
import { mcpRequest } from "./helpers.ts";

const toolSchema = z.object({
	name: z.string(),
	inputSchema: z.object({ required: z.array(z.string()).optional() }),
	annotations: z.object({ readOnlyHint: z.boolean().optional() }).optional(),
});
const listSchema = z.object({ tools: z.array(toolSchema) });
const callSchema = z.object({
	content: z.array(z.object({ type: z.string(), text: z.string() })),
	structuredContent: z.record(z.string(), z.string()).optional(),
	isError: z.boolean().optional(),
});
const errorSchema = z.object({ error: z.object({ message: z.string() }) });

async function listTools() {
	const message = await mcpRequest(z.object({ result: listSchema }), "tools/list");
	return message.result.tools;
}

// Returns the tool result, or null when the server rejected the call itself
// (a JSON-RPC error, for example for arguments that fail the input schema).
async function callTool(name: string, args: Record<string, string>) {
	const message = await mcpRequest(
		z.union([errorSchema, z.object({ result: callSchema })]),
		"tools/call",
		{ name, arguments: args },
	);
	return "error" in message ? null : message.result;
}

it("lists greet and get_time as read-only tools with required and optional inputs", async () => {
	const tools = await listTools();
	expect(tools.map((tool) => tool.name).toSorted()).toEqual(["get_time", "greet"]);
	const greet = tools.find((tool) => tool.name === "greet");
	const getTime = tools.find((tool) => tool.name === "get_time");
	expect(greet?.inputSchema.required).toEqual(["name"]);
	expect(getTime?.inputSchema.required ?? []).toEqual([]);
	expect(greet?.annotations?.readOnlyHint).toBe(true);
	expect(getTime?.annotations?.readOnlyHint).toBe(true);
});

it("greet greets by name", async () => {
	const result = await callTool("greet", { name: "Ayesha" });
	expect(result?.structuredContent).toEqual({ greeting: "Hello, Ayesha! Great to meet you." });
	expect(result?.content[0]?.text).toBe("Hello, Ayesha! Great to meet you.");
});

it("greet rejects a missing or empty name", async () => {
	const badArguments: Array<Record<string, string>> = [{}, { name: "   " }];
	for (const args of badArguments) {
		const result = await callTool("greet", args);
		// Either a JSON-RPC error or a tool error is fine; a greeting is not.
		expect(result === null || result.isError === true).toBe(true);
	}
});

it("get_time returns the time in the requested zone", async () => {
	const result = await callTool("get_time", { timezone: "Asia/Karachi" });
	const time = result?.structuredContent;
	expect(time?.timezone).toBe("Asia/Karachi");
	expect(time?.utcOffset).toBe("GMT+05:00");
	expect(time?.local).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
	expect(Math.abs(Date.parse(time?.iso ?? "") - Date.now())).toBeLessThan(60_000);
});

it("get_time defaults to UTC", async () => {
	const result = await callTool("get_time", {});
	expect(result?.structuredContent?.timezone).toBe("UTC");
	expect(result?.structuredContent?.utcOffset).toBe("GMT+00:00");
});

it("get_time explains an unknown zone so the model can retry", async () => {
	const result = await callTool("get_time", { timezone: "Mars/Olympus" });
	expect(result?.isError).toBe(true);
	expect(result?.content[0]?.text).toContain("not a valid IANA time zone");
});
