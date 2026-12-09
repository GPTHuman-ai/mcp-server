import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { GptHumanAPI } from "../src/GptHumanAPI";
import { HttpsClient } from "../src/HttpsClient";
import { formatApiError } from "../src/McpServerFactory";
import { AiDetectorResponse } from "../src/type";

describe("GptHumanAPI AI detection", () => {
    let instance: GptHumanAPI;
    let requestMock: jest.Mock<
        (url: string, method: string, body: string) => Promise<{
            data: AiDetectorResponse;
            statusCode: number;
        }>
    >;

    const aiDetectorResponse: AiDetectorResponse = {
        id: "detect_123",
        status: 200,
        score: 42,
        sentences: [
            { text: "First sentence written by a person.", score: 91, length: 35 },
            { text: "  Second sentence that looks generated.  ", score: 8, length: 37 },
        ],
        language: "en",
        version: "3.1",
        creditUsage: 60,
        balance: 940,
        timestamp: "2026-12-09T15:00:00.000Z",
    };

    beforeEach(() => {
        requestMock = jest.fn(async () => ({
            data: aiDetectorResponse,
            statusCode: 200,
        }));

        instance = new GptHumanAPI({
            request: requestMock,
        } as unknown as HttpsClient);
    });

    describe("aiDetector", () => {
        it("calls the ai-detection endpoint with the text only", async () => {
            const text = "A".repeat(300);

            const response = await instance.aiDetector(text);

            expect(response).toEqual({ data: aiDetectorResponse, statusCode: 200 });
            expect(requestMock).toHaveBeenCalledTimes(1);
            expect(requestMock).toHaveBeenCalledWith(
                "/v1/ai-detection",
                "POST",
                JSON.stringify({ text }),
            );
        });
    });

    describe("assembleAiDetectorOutput", () => {
        it("starts with the score interpretation guide", () => {
            const response = instance.assembleAiDetectorOutput(aiDetectorResponse);

            expect(response.content[0].text).toContain("### How to interpret the score");
        });

        it("includes response metadata", () => {
            const text = instance.assembleAiDetectorOutput(aiDetectorResponse).content[1].text;

            expect(text).toContain("### AI detection result");
            expect(text).toContain("- **Human score:** 42");
            expect(text).toContain("- **Language detected:** en");
            expect(text).toContain("- **Model version:** 3.1");
            expect(text).toContain("- **Credits used:** 60 (balance: 940)");
            expect(text).toContain("- **Request ID:** detect_123");
        });

        it("includes the full raw API response, sentences included", () => {
            const response = instance.assembleAiDetectorOutput(aiDetectorResponse);

            expect(response.content).toHaveLength(3);
            expect(response.content[2].text).toBe(
                `### Raw data from the API response\n\n${JSON.stringify(aiDetectorResponse, null, 2)}`,
            );
        });
    });
});

describe("formatApiError", () => {
    it("combines error and description from the documented error shape", () => {
        expect(
            formatApiError({ status: 402, error: "INSUFFICIENT_BALANCE", description: "Not enough credits." }),
        ).toBe("INSUFFICIENT_BALANCE: Not enough credits.");
    });

    it("uses message when present", () => {
        expect(formatApiError({ message: "Invalid authorization header" })).toBe(
            "Invalid authorization header",
        );
    });

    it("returns plain strings and Error messages as-is", () => {
        expect(formatApiError("timeout of 180000ms exceeded")).toBe("timeout of 180000ms exceeded");
        expect(formatApiError(new Error("boom"))).toBe("boom");
    });

    it("falls back to JSON for unknown shapes and handles empty bodies", () => {
        expect(formatApiError({ foo: "bar" })).toContain("\"foo\": \"bar\"");
        expect(formatApiError(undefined)).toBe("Unknown error");
    });
});
