import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// Created once, when the Worker starts. It holds no request data: for every
// request it calls createServer() to build a fresh McpServer (stateless).
const handler = createMcpHandler(createServer, { route: "/mcp" });

// The Worker's entry point: an object with a fetch() method that hands every
// request to the handler.
export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler;
