import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const inputSchema = z.object({
	timezone: z
		.string()
		.trim()
		.min(1)
		.max(64)
		.optional()
		.describe(
			"An IANA time zone name such as 'Asia/Karachi' or 'America/New_York'. Defaults to 'UTC' when omitted.",
		),
});

const outputSchema = z.object({
	timezone: z.string().describe("The IANA time zone used."),
	local: z.string().describe("Local date and time in that zone, as 'YYYY-MM-DD HH:mm:ss'."),
	utcOffset: z.string().describe("The zone's offset from UTC at this moment, such as 'GMT+05:00'."),
	iso: z.string().describe("The same instant in UTC, as an ISO 8601 string."),
});

// Formats one instant in a zone. Intl throws a RangeError for an unknown zone.
function timeIn(timezone: string, now: Date) {
	// "sv-SE" prints dates as "YYYY-MM-DD HH:mm:ss", which is easy to read and to parse.
	const local = new Intl.DateTimeFormat("sv-SE", {
		timeZone: timezone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hourCycle: "h23",
	}).format(now);
	// "longOffset" gives "GMT+05:00", or just "GMT" for UTC, so UTC is spelled out.
	const offsetText = new Intl.DateTimeFormat("en-GB", {
		timeZone: timezone,
		timeZoneName: "longOffset",
	}).format(now);
	const offset = offsetText.slice(offsetText.indexOf("GMT"));
	return {
		timezone,
		local,
		utcOffset: offset === "GMT" ? "GMT+00:00" : offset,
		iso: now.toISOString(),
	};
}

export function registerGetTime(server: McpServer): void {
	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Returns the current date and time in one IANA time zone (for example 'Asia/Karachi'). " +
				"Use it when the user asks what time or date it is. Pass `timezone` when they name a place " +
				"or zone; leave it out for UTC. It does not greet anyone: use greet for that.",
			inputSchema,
			outputSchema,
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: false,
				openWorldHint: false,
			},
		},
		({ timezone }) => {
			const zone = timezone ?? "UTC";
			try {
				const output = timeIn(zone, new Date());
				return {
					content: [
						{
							type: "text",
							text: `It is ${output.local} in ${output.timezone} (${output.utcOffset}).`,
						},
					],
					structuredContent: output,
				};
			} catch (error) {
				// Only an unknown zone makes Intl throw here; say how to fix the call.
				if (error instanceof RangeError) {
					return {
						isError: true,
						content: [
							{
								type: "text",
								text: `'${zone}' is not a valid IANA time zone. Use a name like 'Asia/Karachi', 'Europe/London' or 'UTC'.`,
							},
						],
					};
				}
				throw error;
			}
		},
	);
}
