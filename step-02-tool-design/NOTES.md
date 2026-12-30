# Step 02 notes: Designing good tools

Live server: https://learn-mcp-step-02.mutahir-dev.workers.dev/mcp
Route: FDE Hackathon
Hours: in class 0 · at home 3 · total 3

## What I built and how to run it

In this step, I replaced the demo tools with a notes toolset (`list_notes`, `get_note`, `create_note`, and `delete_note`) backed by a Workers KV namespace bound as `NOTES`. Each tool uses strict Zod schemas for inputs and outputs, returns both human-readable text and structured content, includes clear error handling, and sets MCP annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`).

To run locally:

```bash
npm install
npm run dev          # cf dev, serves http://localhost:5173/mcp
```

## My decisions

- Added precise ZOD validation and tool annotations and clear error messages for missing notes and any kind of invalid input.
- Created a bad designed tool in `src/tools/bad-tool.ts` and wrote a markdown file for the comparison in `src/tools/tool-comparison.md` to understand why the naming of tool and its description and good quality schemas improve the seletcion of tool.

## Practice

Practice: 1 C, 2 C, 3 A, 4 D, 5 C, 6 D, 7 B, 8 B, 9 A, 10 B, 11 D, 12 A, 13 D, 14 A, 15 B

## Reflection

- What I learned: In this step I lwearned how to design tools with ZOD schemas, dual text and structred content. In this tool annotation  like: readOnlyHint, destructiveHint and idempotentHint was used.
- What was hard, and how I got past it: Understanding that how LLMs search and select the tools based on namihg and description. And that was resolved after studying the tool designing principles and comparing good and bad tool. A file tool-comparison helped a lot in this case.  
- What I will learn next on my own: Aiming to learn how to implement MCP resources and prompts in step-3. 
