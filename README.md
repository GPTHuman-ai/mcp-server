# GPTHuman MCP Server

[![npm version](https://img.shields.io/npm/v/@gpthuman/mcp-server.svg)](https://www.npmjs.com/package/@gpthuman/mcp-server)
[![License](https://img.shields.io/npm/l/@gpthuman/mcp-server.svg)](./LICENSE)
[![Node version](https://img.shields.io/node/v/@gpthuman/mcp-server.svg)](https://nodejs.org)
[![MCP Compatible](https://img.shields.io/badge/MCP-Compatible-blue)](https://modelcontextprotocol.io)

A [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server providing access to GPTHuman's API, the leading platform for rewriting AI-generated text into more natural, human-sounding prose and for detecting AI-generated content. This allows any MCP-compatible client (Cursor, Claude Desktop, etc.) to call GPTHuman's tools natively.

The server ships two tools:

- **`humanize_text`** rewrites AI-generated text into a more natural, human-sounding variant, while preserving the requested tone and rewrite mode.
- **`ai_detector`** scores how likely a text is to have been written by a human, for the whole text and for each sentence.

## Quick Start

You can run the server directly and test it in 60 seconds:

```bash
export GPTHUMAN_API_KEY=...
npx -y @gpthuman/mcp-server
```

To test the server interactively with the MCP Inspector before wiring it up to Cursor or Claude:

```bash
npx @modelcontextprotocol/inspector npx -y @gpthuman/mcp-server
```

## Requirements

- Node.js `>= 22.0.0`
- A GPTHuman API key — get one at [GPTHuman.ai](https://app.gpthuman.ai/api)

## Configuration

The server reads a single environment variable:

| Variable           | Required | Description                  |
| ------------------ | -------- | ---------------------------- |
| `GPTHUMAN_API_KEY` | Yes      | Your GPTHuman API key.       |

## Installation

### Cursor

Add the server to `~/.cursor/mcp.json` (or your workspace `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "gpthuman": {
      "command": "npx",
      "args": ["-y", "@gpthuman/mcp-server"],
      "env": {
        "GPTHUMAN_API_KEY": "your-api-key-here"
      }
    }
  }
}
```

> **Security Note:** While the example above places the `GPTHUMAN_API_KEY` directly in JSON, we recommend using environment variables or local secret storage when possible. Never commit `.cursor/mcp.json` with real API keys to version control.

### Claude Desktop

Add it to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "gpthuman": {
      "command": "npx",
      "args": ["-y", "@gpthuman/mcp-server"],
      "env": {
        "GPTHUMAN_API_KEY": "your-api-key-here"
      }
    }
  }
}
```

### Other clients

Any MCP client that supports the stdio transport can run the server with:

```bash
GPTHUMAN_API_KEY=your-api-key-here npx -y @gpthuman/mcp-server
```

## Tools

### `humanize_text`

Transforms AI-generated text into a more natural, human-sounding variant designed to bypass AI detectors, while preserving the requested tone and rewrite mode.

**Input parameters**

| Name   | Type   | Required | Default     | Description                                                                                                                  |
| ------ | ------ | -------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `text` | string | Yes      | —           | The text to humanize. Must be **at least 300 characters** and **at most 2,000 words**.                                       |
| `tone` | enum   | No       | `College`   | Target reading level / tone. One of `Standard`, `HighSchool`, `College`, `PhD`.                                              |
| `mode` | enum   | No       | `Balanced`  | Rewrite strategy. One of `Professional`, `Balanced`, `Enhanced`.                                                             |

**Output**

The tool returns two content blocks:

1. The humanized text (the primary payload).
2. A markdown summary with metadata: AI-detector human score, similarity to original, readability, detected language, applied tone and mode, input/output word and character counts, credit usage, remaining credit balance, and the request ID.

**Example call (from an MCP client)**

```json
{
  "name": "humanize_text",
  "arguments": {
    "text": "Your AI-generated text of at least 300 characters goes here...",
    "tone": "College",
    "mode": "Balanced"
  }
}
```

**Example Output**
```
---
**Metadata Summary:**
- **Human Score:** 98%
- **Similarity:** 85%
- **Readability:** College-level
- **Credit Usage:** 142
- **Remaining Balance:** 4,858
- **Request ID:** req_xyz123
```

### `ai_detector`

Detects AI-generated content in a text and returns a human score, from 0 to 100, for the whole text and for each sentence. It calls the [`POST /v1/ai-detection`](https://docs.gpthuman.ai/api-reference/v1/ai-detection/post) endpoint.

**Input parameters**

| Name   | Type   | Required | Default | Description                                                                                         |
| ------ | ------ | -------- | ------- | --------------------------------------------------------------------------------------------------- |
| `text` | string | Yes      | —       | The text to analyse. Must be **at least 300 characters** and **at most 150,000 characters**.        |

**Output**

The tool returns three content blocks:

1. A guide to interpreting the score (see the table below).
2. A markdown summary with metadata: human score, detected language, detection model version, credit usage, remaining credit balance, and the request ID.
3. The raw API response as JSON, including the `sentences` array with each sentence's `text`, `score` and `length`.

**How to interpret the score**

The score is the likelihood that the text was written by a human: 100 means strongly confident it is human-written, 0 means strongly confident it is AI-generated.

| Score  | Meaning                                                                            |
| ------ | ---------------------------------------------------------------------------------- |
| 76-100 | Very likely written by a human.                                                    |
| 61-75  | Likely written by a human.                                                         |
| 40-60  | Mixed signals: probably written by a human and modified by an AI, or vice versa.  |
| 21-39  | Moderate AI content detected.                                                      |
| 11-20  | Probably written by an AI.                                                         |
| 0-10   | Very likely written by an AI.                                                      |

**Example call (from an MCP client)**

```json
{
  "name": "ai_detector",
  "arguments": {
    "text": "The text you want to analyse, of at least 300 characters, goes here..."
  }
}
```

**Example Output**
```
### AI detection result

- **Human score:** 42
- **Language detected:** en
- **Model version:** 3.1
- **Credits used:** 60 (balance: 940)
- **Request ID:** detect_123
```

## Example Prompts for MCP Clients

Once the server is configured, try giving your AI agent prompts like:
- “Humanize this generated blog intro in College tone using Balanced mode.”
- “Rewrite this product description in Professional mode.”
- “Use Enhanced mode but preserve the original meaning.”
- “Check whether this essay looks AI-generated.”
- “Run AI detection on this text and tell me which sentences score lowest.”
- “Humanize this paragraph, then run AI detection on the result.”

## Use the Remote MCP Endpoint

If you don’t want to run the MCP server locally, you can call GPTHuman’s hosted MCP endpoint directly over HTTP using JSON-RPC 2.0. 
This is useful for custom agents, backend workflows, automation platforms, or internal tools that want to integrate GPTHuman without managing a local MCP process.

### Endpoint

`https://api.gpthuman.ai/mcp`

The remote endpoint uses the MCP Streamable HTTP transport and returns JSON responses (`application/json`). As the transport requires, requests must send `Accept: application/json, text/event-stream`.

### Authentication

Pass your GPTHuman API key as a bearer token in the `Authorization` header on every request:

```
Authorization: Bearer YOUR_GPTHUMAN_API_KEY
```

### List available tools

Use `tools/list` to inspect the tools exposed by the GPTHuman MCP server.

```bash
curl --location 'https://api.gpthuman.ai/mcp' \
  --header 'Content-Type: application/json' \
  --header 'Accept: application/json, text/event-stream' \
  --header 'Authorization: Bearer YOUR_GPTHUMAN_API_KEY' \
  --data '{
    "jsonrpc": "2.0",
    "method": "tools/list",
    "id": 1
  }'
```

### Humanize text

Use `tools/call` with the `humanize_text` tool to transform AI-generated text into more natural, human-sounding writing.

```bash
curl --location 'https://api.gpthuman.ai/mcp' \
  --header 'Content-Type: application/json' \
  --header 'Accept: application/json, text/event-stream' \
  --header 'Authorization: Bearer YOUR_GPTHUMAN_API_KEY' \
  --data '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "humanize_text",
      "arguments": {
        "text": "Your AI-generated text of at least 300 characters goes here...",
        "tone": "DESIRED_TONE",
        "mode": "DESIRED_MODE"
      }
    }
  }'
```

### Parameters

- `text`: The text you want to humanize.
- `tone`: The writing tone to use, such as `College`, `Professional`, or another supported tone.
- `mode`: The humanization mode, such as `Balanced`.

### Detect AI content

Use `tools/call` with the `ai_detector` tool to score how likely a text is to have been written by a human.

```bash
curl --location 'https://api.gpthuman.ai/mcp' \
  --header 'Content-Type: application/json' \
  --header 'Accept: application/json, text/event-stream' \
  --header 'Authorization: Bearer YOUR_GPTHUMAN_API_KEY' \
  --data '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "ai_detector",
      "arguments": {
        "text": "The text you want to analyse, of at least 300 characters, goes here..."
      }
    }
  }'
```

- `text`: The text you want to analyse, between 300 and 150,000 characters.

### When to use this option

Use the remote MCP endpoint if you are building:

- custom AI agents
- backend automations
- workflow integrations
- internal writing tools
- no-code or low-code connectors
- systems where running a local MCP server is not practical

For desktop MCP clients like Claude Desktop, Cursor, or Windsurf, you can still use the local MCP server setup shown above.

## Credit Usage & Privacy

- **Credit Usage:**
  - `humanize_text`: credits are consumed per word of output generated.
  - `ai_detector`: 1 credit per word of the analysed text. Credits are only consumed when detection succeeds.
- **Privacy:** Submitted content is private and is **not used for retraining** AI models.

## Troubleshooting

- **401:** Invalid or missing API key. Verify your `GPTHUMAN_API_KEY` is set correctly.
- **400:** The text is outside the tool's limits: 300 characters to 2,000 words for `humanize_text`, 300 to 150,000 characters for `ai_detector`.
- **402:** Insufficient credit balance (`ai_detector`). No credits are consumed.
- **429:** Rate limit exceeded or insufficient credits.
- **Node version issue:** Ensure you are using Node >=22.
- **`humanScore: null`:** The detector score is unavailable for that specific language or content type.

## Development

```bash
git clone https://github.com/GPTHuman-ai/mcp-server.git
cd mcp-server
npm install

cp .env.example .env
# Edit .env and set GPTHUMAN_API_KEY

npm run build
npm start
```

Available scripts:

| Script           | Description                                    |
| ---------------- | ---------------------------------------------- |
| `npm run build`  | Compile TypeScript to `dist/`.                 |
| `npm start`      | Run the compiled server on the stdio transport.|
| `npm run format` | Format the codebase with Prettier.             |
| `npm test`       | Run the Jest test suite.                       |

### Project structure

```
src/
  stdio.ts            Entry point — wires the server to the stdio transport.
  McpServerFactory.ts Builds the McpServer and registers the humanize_text and ai_detector tools.
  GptHumanAPI.ts      Wrapper around the GPTHuman REST API.
  HttpsClient.ts      Thin axios wrapper with auth and timeout.
  type.d.ts           Shared request/response interfaces.
```

## Links

- [GPTHuman](https://gpthuman.ai)
- [GPTHuman API docs](https://docs.gpthuman.ai)
- [GPTHuman Dashboard](https://app.gpthuman.ai)
- [Model Context Protocol specification](https://modelcontextprotocol.io)

## License

Apache-2.0 — see [LICENSE](./LICENSE).
