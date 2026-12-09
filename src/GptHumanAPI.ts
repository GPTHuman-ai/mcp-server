import { HttpsClient } from "./HttpsClient";
import { AiDetectorRequest, AiDetectorResponse, HumanizerRequest, HumanizerResponse } from "./type";

const AI_DETECTOR_SCORE_INTERPRETATION = [
  `### How to interpret the score`,
  ``,
  `The score measures the likelihood of the text being written by a human.`,
  `A score of 100 means we are strongly confident that the text is written by a human.`,
  `A score of 0 means we are strongly confident that the text is written by an AI.`,
  ``,
  `- **76-100:** Very likely written by a human.`,
  `- **61-75:** Likely written by a human.`,
  `- **40-60:** Mixed signals, probably written by a human and modified by an AI, or vice versa.`,
  `- **21-39:** Moderate AI content detected.`,
  `- **11-20:** Probably written by an AI.`,
  `- **0-10:** Very likely written by an AI.`,
].join("\n");

export class GptHumanAPI {
  private readonly httpsClient: HttpsClient;

  private readonly routes: Record<string, string> = {
    humanize: "/v1/humanize",
    ai_detector: "/v1/ai-detection",
  };

  private readonly methods: Record<string, string> = {
    humanize: "POST",
    ai_detector: "POST",
  };

  constructor(client: HttpsClient) {
    this.httpsClient = client;
  }

  public async humanize(
    text: string,
    tone: string = "College",
    mode: string = "Balanced",
  ): Promise<{ data: HumanizerResponse; statusCode: number }> {
    const request: HumanizerRequest = {
      text,
      tone,
      mode,
    };

    return await this.httpsClient.request<HumanizerResponse>(
      this.routes.humanize,
      this.methods.humanize,
      JSON.stringify(request),
    );
  }

  public async aiDetector(
    text: string,
  ): Promise<{ data: AiDetectorResponse; statusCode: number }> {
    const request: AiDetectorRequest = {
      text,
    };

    return await this.httpsClient.request<AiDetectorResponse>(
      this.routes.ai_detector,
      this.methods.ai_detector,
      JSON.stringify(request),
    );
  }

  public assembleAiDetectorOutput(data: AiDetectorResponse): {
    content: { type: "text"; text: string }[];
  } {
    const metadata = [
      `### AI detection result`,
      ``,
      `- **Human score:** ${data.score}`,
      `- **Language detected:** ${data.language}`,
      `- **Model version:** ${data.version}`,
      `- **Credits used:** ${data.creditUsage} (balance: ${data.balance})`,
      `- **Request ID:** ${data.id}`,
    ].join("\n");

    return {
      content: [
        {
          type: "text" as const,
          text: AI_DETECTOR_SCORE_INTERPRETATION,
        },
        {
          type: "text" as const,
          text: metadata,
        },
        {
          type: "text" as const,
          text: `### Raw data from the API response\n\n${JSON.stringify(data, null, 2)}`,
        },
      ],
    };
  }

  public assembleHumanizeOutput(data: HumanizerResponse): {
    content: { type: "text"; text: string }[];
  } {
    const humanScoreText =
      data.humanScore !== null
        ? `Human Score: ${data.humanScore}`
        : "N/A (language not supported by AI detector)";

    const metadata = [
      `### Humanize result`,
      ``,
      `- **Human score:** ${humanScoreText}`,
      `- **Similarity to original:** ${data.similarity}%`,
      `- **Readability:** ${data.readability}`,
      `- **Language detected:** ${data.language}`,
      `- **Tone used:** ${data.tone}`,
      `- **Mode used:** ${data.mode}`,
      `- **Input:** ${data.wordCount} words / ${data.charCount} chars`,
      `- **Output:** ${data.outputWordCount} words / ${data.outputCharCount} chars`,
      `- **Credits used:** ${data.creditUsage} (balance: ${data.creditBalance})`,
      `- **Request ID:** ${data.id}`,
    ].join("\n");

    return {
      content: [
        {
          type: "text",
          text: data.output,
        },
        {
          type: "text",
          text: metadata,
        },
      ],
    };
  }
}
