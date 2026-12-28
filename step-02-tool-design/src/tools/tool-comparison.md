# Tool Design Comparison: `create_note` vs. `do_thing`

## The Bad Tool (`do_thing`)
- **Name**: `do_thing` (Vague, non-descriptive name; the model has no semantic clue what "thing" it performs).
- **Description**: None (Leaves the model guessing when, why, or how to invoke it).
- **Schema**: `z.object({ data: z.any() })` (Too loose; accepts arbitrary payloads without validation, leading to malformed data, schema drift, and runtime errors).

## The Good Tool (`create_note`)
- **Name**: `create_note` (Precise, verb-noun structure clearly indicating the action and domain entity).
- **Description**: Rich, contextual description instructing the model: *"Creates a new note and stores it under a new ID. Use it when the user asks to write down, save, add or record a note..."*
- **Schema**: Strict Zod validation (`title`, `body`, `tags`, `kind`) with length limits, enums, and helpful field-level descriptions.

## Why the Good Version Gets Called Correctly More Often
1. **Semantic Clarity**: Large language models rely heavily on tool names and docstrings to map user intent to tool capabilities. `create_note` immediately signals its precise purpose, whereas `do_thing` creates ambiguity and competes poorly against other tools.
2. **Contextual Guidance**: The detailed description explicitly tells the model *when* to use it ("when the user asks to write down, save, add or record a note") and what it returns, preventing misfires and unnecessary tool-chain iterations.
3. **Defensive Schemas**: Strict validation prevents the model from passing invalid or unstructured data, ensuring reliable execution and allowing the model to self-correct based on validation error feedback.
