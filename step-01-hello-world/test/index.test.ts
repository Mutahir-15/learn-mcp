import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";

it("serves nothing outside /mcp", async () => {
	const response = await exports.default.fetch("https://example.com/other");
	expect(response.status).toBe(404);
});
