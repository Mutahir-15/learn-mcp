import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		// Today's date in UTC. No nodejs_compat flag: Node.js compatibility is on by default from 2026-08-04.
		compatibilityDate: "2026-12-24",
		entrypoint,
		env: {
			// Workers KV namespace learn-mcp-step-02-notes. `cf dev` and tests use a local simulation;
			// deploy and `cf dev --remote` use the real namespace.
			NOTES: bindings.kv({ id: "5ed569c677584ef380bdfaa77bcd2e96" }),
		},
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
	},
});
