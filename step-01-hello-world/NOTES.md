**Live MCP URL:** `https://learn-mcp-step-01.mutahir-dev.workers.dev/mcp`

# Step 01: Hello World MCP server

A minimal remote MCP server on Cloudflare Workers, over Streamable HTTP, with no auth. It has two read-only tools:

- `greet`: takes a required `name` and returns a friendly greeting.
- `get_time`: takes an optional IANA `timezone` (default `UTC`) and returns the current time there. An unknown zone returns a tool error that says how to fix the call.

## How it works

- `What is in step-01:` In this step-01 I built a simple MCP server (with no auth right now) using Cloudflare workers, which has 2 read-only tools `greet` which greets the persons by name and `get_time` which returns the current time in IANA timezone. Clients can reach it through Streamable-HTTP at /mcp, any other path will return 404 error.

## Choices made:
- The handler is created once but a new server is created for each request, because it hold no request data. It calls `createServer()` on every request which then holds a new MCP server. If a single MCP Server was created in module level, two requests coming in the same time could share it, and one of them would fail.
- To prove this: I tested it with 20 calls at the same time with different names and each reply has its own name.
- I used today's date in UTC because Cloudflare reads in UTC and any local date ahead of UTC is rejected (that I learned in question 6 of practice MCQs).
- `auth`: This doesn't have auth yet so anyone with the URL can use the tools, as it wasn't part of this step so I'll add it later.

## Run it locally

Needs Node `^22.19`, `^24.11` or `>=26`.

```bash
npm install
npm run dev          # cf dev, serves http://localhost:5173/mcp
```

Inspect it in a second terminal:

```bash
npx @modelcontextprotocol/inspector
```

In the Inspector choose **Streamable HTTP** and the URL `http://localhost:5173/mcp` (http, not https), connect, then list and call the tools. Or use the command line:

```bash
npx @modelcontextprotocol/inspector --cli http://localhost:5173/mcp --transport http --method tools/list
npx @modelcontextprotocol/inspector --cli http://localhost:5173/mcp --transport http --method tools/call --tool-name greet --tool-arg name=Mutahir
```

## Test it

```bash
npm test -- run      # Vitest in the Workers runtime (one run, no watch mode)
npm run typecheck    # cf workers types && tsc
npm run check        # types, lint and format
```

The tests call `/mcp` through the Worker. They cover the tool list, both tools, bad input, a 404 outside `/mcp`, and 20 concurrent `greet` calls that must each get their own name back.

## Deploy

```bash
npx cf auth login    # approve in the browser
npm run deploy       # cf deploy: builds, uploads, prints the URL
```

Use the printed address plus `/mcp` as the server URL. Check it with the Inspector command above, then add it as a custom connector in Claude (Customize, then Connectors) and in ChatGPT.

There is no auth yet, so anyone with the URL can call the tools. They are read-only and harmless, but don't add sensitive tools before the auth step.

## Practice questions

Practice: 1 B, 2 D, 3 A, 4 C, 5 A, 6 B, 7 B, 8 D, 9 B, 10 C, 11 D, 12 C, 13 B, 14 A, 15 D

## Reflection

- What I learned: I learned the initial step of creating a custom MCP server using Cloudflare and it's cli, that was a new technology to work on.
- What was hard, and how I got past it: I think when inspecting the MCP server was a bit difficult not in a technical way, but as a new interface to work on and that I handled successfully. 
- What I will learn next on my own: I'll definitely see this entire process again, I will create another MCP server for the best hands-on experience.