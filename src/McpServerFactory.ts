import { HttpsClient } from "./HttpsClient";
import { GptHumanAPI } from "./GptHumanAPI";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";


// -- Constants
const AI_DETECTION_MIN_CHARACTERS = 300;
const AI_DETECTION_MAX_CHARACTERS = 150_000;
const HUMANIZER_MAX_WORDS_COUNT = 2_500;
// -- End of Constants

const MCP_SERVER_NAME = "GPTHuman MCP Server";
const MCP_SERVER_VERSION = "2.0.0";
const MCP_SERVER_WEBSITE_URL = "https://github.com/GPTHuman-ai/mcp-server";
const MCP_SERVER_DESCRIPTION =
  "A Model Context Protocol (MCP) server that exposes GPTHuman's AI humanization and AI detection APIs. It provides tools for transforming AI-generated text into more natural, human-sounding writing that successfully bypasses AI detectors, while preserving the requested tone and rewrite mode, and for detecting how likely a text is to have been written by a human.";

const OFFICIAL_GPTHUMAN_MCP_INFORMATION = {
  name: MCP_SERVER_NAME,
  version: MCP_SERVER_VERSION,
  websiteUrl: MCP_SERVER_WEBSITE_URL,
  description: MCP_SERVER_DESCRIPTION,
}

/**
 * Turns a non-200 API body into a readable message.
 * Handles the documented `{ status, error, description }` shape, `{ message }`, plain strings and Errors.
 */
export function formatApiError(data: unknown): string {
  if (!data) {
    return "Unknown error";
  }
  if (typeof data === "string") {
    return data;
  }
  if (data instanceof Error) {
    return data.message;
  }

  const typedData = data as { error?: unknown; description?: unknown; message?: unknown };
  const error = typeof typedData.error === "string" ? typedData.error : null;
  const description = typeof typedData.description === "string" ? typedData.description : null;

  if (error && description) {
    return `${error}: ${description}`;
  }
  if (description) {
    return description;
  }
  if (error) {
    return error;
  }
  if (typeof typedData.message === "string") {
    return typedData.message;
  }
  return JSON.stringify(data, null, 2);
}

export function createMcpServer(apiKey: string, apiBaseUrl: string): McpServer {
  const server = new McpServer(OFFICIAL_GPTHUMAN_MCP_INFORMATION);

  const httpsClient = new HttpsClient(apiKey, apiBaseUrl);
  const gptHumanAPI = new GptHumanAPI(httpsClient);

  // -- Register Humanizer Tool (v1)
  server.registerTool(
    "humanize_text",
    {
      title: "Humanize Text",
      description:
        "Transforms AI-generated text into a more natural, human-sounding variant while preserving the requested tone and rewrite mode. Input must be at least 300 characters and must not exceed 2,000 words.",
      annotations: {
        title:
          "Humanize AI-Generated Text into a more natural, human-sounding variant while preserving the requested tone and rewrite mode.",
        openWorldHint: true,
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
      inputSchema: {
        text: z
          .string()
          .min(250, "Text must be at least 250 characters long.")
          .refine(
            (value) => value.trim().split(/\s+/).filter(Boolean).length <= HUMANIZER_MAX_WORDS_COUNT,
            { message: `Text must not exceed ${HUMANIZER_MAX_WORDS_COUNT} words.` },
          )
          .describe(
            `The text to humanize. Must be at least 250 characters and must not exceed ${HUMANIZER_MAX_WORDS_COUNT} words.`,
          ),
        tone: z
          .enum(["Standard", "HighSchool", "College", "PhD"])
          .optional()
          .describe(
            "Optional tone for the rewritten text. Defaults to `College` when omitted.",
          ),
        mode: z
          .enum(["Professional", "Balanced", "Enhanced"])
          .optional()
          .describe(
            "Optional rewrite mode. Defaults to `Balanced` when omitted.",
          ),
      },
    },
    async ({ text, tone, mode }) => {
      try {
        const { data, statusCode } = await gptHumanAPI.humanize(
          text,
          tone,
          mode,
        );

        if (statusCode !== 200) {
          const completeError = `An error occurred while humanizing the text (Status ${statusCode}): ${formatApiError(data)}`;
          return {
            content: [
              {
                type: "text",
                text: completeError,
              },
            ],
          };
        }

        return gptHumanAPI.assembleHumanizeOutput(data);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: `An unexpected error occurred while humanizing the text: ${errorMessage}`,
            },
          ],
        };
      }
    },
  );

  // -- Register AI-detector Tool (v1)
  server.registerTool(
    "ai_detector",
    {
      title: "AI Detection",
      description:
          `Detects AI content in a given text and returns the likelihood of the text being written by a human, with a per-sentence breakdown. Input must be at least ${AI_DETECTION_MIN_CHARACTERS} characters and must not exceed ${AI_DETECTION_MAX_CHARACTERS.toLocaleString("en-US")} characters.`,
      annotations: {
          title: "Detect how likely a text is to have been written by an AI.",
          openWorldHint: true,
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
      },
      inputSchema: {
          text: z
              .string()
              .min(AI_DETECTION_MIN_CHARACTERS, `Text must be at least ${AI_DETECTION_MIN_CHARACTERS} characters long.`)
              .max(AI_DETECTION_MAX_CHARACTERS, `Text must not exceed ${AI_DETECTION_MAX_CHARACTERS} characters.`)
              .describe(
                  `The text to detect AI content in. Must be at least ${AI_DETECTION_MIN_CHARACTERS} characters and must not exceed ${AI_DETECTION_MAX_CHARACTERS} characters.`,
              ),
      },
  },
    async ({ text }) => {
      try {
        const { data, statusCode } = await gptHumanAPI.aiDetector(
          text,
        );

        if (statusCode !== 200) {
          return {
            content: [
              {
                type: "text",
                text: `An error occurred while detecting AI content in the text (Status ${statusCode}): ${formatApiError(data)}`,
              },
            ],
          };
        }

        return gptHumanAPI.assembleAiDetectorOutput(data);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: `An unexpected error occurred while detecting AI content in the text: ${errorMessage}`,
            },
          ],
        };

      }
    },
  )

  return server;
}
