import { McpServer } from "@modelcontextprotocol/server";
import { registerGetTime } from "./tools/get-time.ts";
import { registerGreet } from "./tools/greet.ts";

// The handler calls this factory on every request, so each request gets its own
// McpServer. Keep it free of module-level state: anything that must last between
// calls belongs in a store (KV, D1, Neon, a Durable Object), never in memory.
export function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-01",
		version: "1.0.0",
	});

	registerGreet(server);
	registerGetTime(server);

	return server;
}
