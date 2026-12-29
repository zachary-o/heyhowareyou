import { describe, expect, it, vi } from "vitest";
import { improveOpenerWithAI, rateOpenerWithAI } from "@/services/ai";
import type { ScreenshotPayload } from "@/types";

const BASE_ENV = {
  groqApiKey: "groq-test-key",
  openRouterApiKey: "openrouter-test-key",
  openRouterModel: "google/gemini-2.0-flash-001",
  appUrl: "https://heyhowareyou.app",
};

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function getRequestJsonBody(fetchMock: ReturnType<typeof vi.fn>): Record<string, unknown> {
  const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

describe("rateOpenerWithAI", () => {
  describe('mode: "basic"', () => {
    it("calls Groq with default qwen/qwen3.8-27b model, json_object format, and parses JSON result", async () => {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
        createJsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  score: 8,
                  verdict: "Strong Hook",
                  feedback: "Playful and specific without trying too hard.",
                }),
              },
            },
          ],
        })
      );

      const result = await rateOpenerWithAI({
        opener: "Do you actually like pineapple on pizza or are you just chaotic?",
        mode: "basic",
        app: "Hinge",
        env: BASE_ENV,
        fetchImpl: fetchMock,
      });

      expect(result).toEqual({
        score: 8,
        verdict: "Strong Hook",
        feedback: "Playful and specific without trying too hard.",
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
      expect(init?.method).toBe("POST");

      const headers = new Headers(init?.headers);
      expect(headers.get("authorization")).toBe("Bearer groq-test-key");
      expect(headers.get("content-type")).toContain("application/json");

      const body = getRequestJsonBody(fetchMock);
      expect(body.model).toBe("qwen/qwen3.8-27b");
      expect(body.response_format).toEqual({ type: "json_object" });

      const messages = body.messages as Array<{ role: string; content: unknown }>;
      expect(messages[0]?.role).toBe("system");
      expect(String(messages[0]?.content)).toContain("APP CONTEXT");
      expect(messages[1]?.role).toBe("user");
      expect(String(messages[1]?.content)).toContain(
        "Do you actually like pineapple on pizza or are you just chaotic?"
      );
    });
  });

  describe('mode: "full"', () => {
    it("calls OpenRouter with HTTP-Referer, preserves exact screenshot mimeTypes, and parses ```json fenced output", async () => {
      const screenshots: ScreenshotPayload[] = [
        { data: "AAAA", mimeType: "image/png" },
        { data: "BBBB", mimeType: "image/webp" },
        { data: "CCCC", mimeType: "image/jpeg" },
      ];

      const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
        createJsonResponse({
          choices: [
            {
              message: {
                content:
                  'Here is the rating:\n```json\n{"score": 9, "verdict": "Profile Sniper", "feedback": "Great callback to the hiking photo."}\n```',
              },
            },
          ],
        })
      );

      const result = await rateOpenerWithAI({
        opener: "That summit view looks unreal — which trail was that?",
        mode: "full",
        app: "Bumble",
        screenshots,
        env: BASE_ENV,
        fetchImpl: fetchMock,
      });

      expect(result).toEqual({
        score: 9,
        verdict: "Profile Sniper",
        feedback: "Great callback to the hiking photo.",
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
      expect(init?.method).toBe("POST");

      const headers = new Headers(init?.headers);
      expect(headers.get("authorization")).toBe("Bearer openrouter-test-key");
      expect(headers.get("http-referer")).toBe("https://heyhowareyou.app");

      const body = getRequestJsonBody(fetchMock);
      expect(body.model).toBe("google/gemini-2.0-flash-001");

      const messages = body.messages as Array<{
        role: string;
        content: unknown;
      }>;
      expect(messages[0]?.role).toBe("system");
      expect(String(messages[0]?.content)).toContain("APP CONTEXT");
      expect(String(messages[0]?.content)).toContain("PROFILE CONTEXT");

      expect(messages[1]?.role).toBe("user");
      expect(Array.isArray(messages[1]?.content)).toBe(true);
      const parts = messages[1]?.content as Array<{
        type: string;
        text?: string;
        image_url?: { url: string };
      }>;

      const textPart = parts.find((p) => p.type === "text");
      expect(textPart?.text).toContain(
        "That summit view looks unreal — which trail was that?"
      );

      const imageUrls = parts
        .filter((p) => p.type === "image_url")
        .map((p) => p.image_url?.url);

      expect(imageUrls).toEqual([
        "data:image/png;base64,AAAA",
        "data:image/webp;base64,BBBB",
        "data:image/jpeg;base64,CCCC",
      ]);
    });
  });

  describe("error handling", () => {
    it("throws a descriptive Error on non-OK HTTP status", async () => {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(
          createJsonResponse({ error: { message: "Rate limit exceeded" } }, 429)
        );

      await expect(
        rateOpenerWithAI({
          opener: "Hey there",
          mode: "basic",
          env: BASE_ENV,
          fetchImpl: fetchMock,
        })
      ).rejects.toThrow(/429|groq|rate limit/i);
    });

    it("throws a descriptive Error when response payload contains data.error", async () => {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
        createJsonResponse({
          error: { message: "Upstream model overloaded" },
        })
      );

      await expect(
        rateOpenerWithAI({
          opener: "Hey there",
          mode: "full",
          env: BASE_ENV,
          fetchImpl: fetchMock,
        })
      ).rejects.toThrow(/Upstream model overloaded|error/i);
    });

    it("throws a descriptive Error when choices are missing or empty", async () => {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(createJsonResponse({ choices: [] }));

      await expect(
        rateOpenerWithAI({
          opener: "Hey there",
          mode: "basic",
          env: BASE_ENV,
          fetchImpl: fetchMock,
        })
      ).rejects.toThrow(/choice|empty|response/i);
    });

    it("throws a descriptive Error on invalid JSON or invalid schema", async () => {
      const invalidJsonFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
        createJsonResponse({
          choices: [{ message: { content: "not valid json at all" } }],
        })
      );

      await expect(
        rateOpenerWithAI({
          opener: "Hey there",
          mode: "basic",
          env: BASE_ENV,
          fetchImpl: invalidJsonFetch,
        })
      ).rejects.toThrow(Error);

      const invalidSchemaFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
        createJsonResponse({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  score: 15,
                  verdict: "Broken",
                  feedback: "Out of bounds",
                }),
              },
            },
          ],
        })
      );

      await expect(
        rateOpenerWithAI({
          opener: "Hey there",
          mode: "basic",
          env: BASE_ENV,
          fetchImpl: invalidSchemaFetch,
        })
      ).rejects.toThrow(/score/i);
    });

    it("throws a descriptive Error when the required provider API key is missing", async () => {
      const fetchMock = vi.fn<typeof fetch>();

      await expect(
        rateOpenerWithAI({
          opener: "Hey there",
          mode: "basic",
          env: { groqApiKey: "" },
          fetchImpl: fetchMock,
        })
      ).rejects.toThrow(/groq|key/i);

      await expect(
        rateOpenerWithAI({
          opener: "Hey there",
          mode: "full",
          env: { openRouterApiKey: "" },
          fetchImpl: fetchMock,
        })
      ).rejects.toThrow(/openrouter|key/i);

      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});

describe("improveOpenerWithAI", () => {
  it("calls the paid multimodal provider (OpenRouter) and parses { variants } even when screenshots are omitted", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                variants: [
                  "Variant one with playful hook?",
                  "Variant two referencing tacos?",
                  "Variant three short and punchy?",
                ],
              }),
            },
          },
        ],
      })
    );

    const result = await improveOpenerWithAI({
      opener: "Hey how are you",
      feedback: "Too generic, add curiosity or a specific angle.",
      app: "Tinder",
      env: BASE_ENV,
      fetchImpl: fetchMock,
    });

    expect(result.variants).toEqual([
      "Variant one with playful hook?",
      "Variant two referencing tacos?",
      "Variant three short and punchy?",
    ]);
    expect(result.items).toHaveLength(3);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe("Bearer openrouter-test-key");
    expect(headers.get("http-referer")).toBe("https://heyhowareyou.app");
    expect(headers.get("x-title")).toBe("Check My Opener");

    const body = getRequestJsonBody(fetchMock);
    expect(body.model).toBe("google/gemini-2.0-flash-001");

    const messages = body.messages as Array<{ role: string; content: unknown }>;
    expect(String(messages[0]?.content)).toContain("APP CONTEXT");
    expect(String(messages[0]?.content)).not.toContain("PROFILE CONTEXT");
    expect(String(messages[1]?.content)).toContain("Hey how are you");
    expect(String(messages[1]?.content)).toContain(
      "Too generic, add curiosity or a specific angle."
    );
  });

  it("calls OpenRouter multimodal with exact screenshot mimeTypes, app context, opener, and feedback when screenshots are non-empty", async () => {
    const screenshots: ScreenshotPayload[] = [
      { data: "PNGDATA=", mimeType: "image/png" },
      { data: "WEBPDATA", mimeType: "image/webp" },
    ];

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        choices: [
          {
            message: {
              content:
                '```json\n{"variants": ["Your golden retriever looks like the real CEO here.", "Quick question: did the dog pick the cafe?"]}\n```',
            },
          },
        ],
      })
    );

    const result = await improveOpenerWithAI({
      opener: "Cute dog",
      feedback: "Good observation — make it a fun question.",
      app: "Hinge",
      screenshots,
      env: BASE_ENV,
      fetchImpl: fetchMock,
    });

    expect(result.variants).toEqual([
      "Your golden retriever looks like the real CEO here.",
      "Quick question: did the dog pick the cafe?",
    ]);
    expect(result.items).toHaveLength(2);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");

    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe("Bearer openrouter-test-key");
    expect(headers.get("http-referer")).toBe("https://heyhowareyou.app");

    const body = getRequestJsonBody(fetchMock);
    expect(body.model).toBe("google/gemini-2.0-flash-001");

    const messages = body.messages as Array<{ role: string; content: unknown }>;
    expect(String(messages[0]?.content)).toContain("APP CONTEXT");
    expect(String(messages[0]?.content)).toContain("PROFILE CONTEXT");

    const parts = messages[1]?.content as Array<{
      type: string;
      text?: string;
      image_url?: { url: string };
    }>;
    const textPart = parts.find((p) => p.type === "text");
    expect(textPart?.text).toContain("Cute dog");
    expect(textPart?.text).toContain(
      "Good observation, make it a fun question."
    );
    expect(textPart?.text).not.toContain("—");

    const imageUrls = parts
      .filter((p) => p.type === "image_url")
      .map((p) => p.image_url?.url);
    expect(imageUrls).toEqual([
      "data:image/png;base64,PNGDATA=",
      "data:image/webp;base64,WEBPDATA",
    ]);
  });

  it("throws when provider errors or returns empty/invalid variants", async () => {
    const httpErrorFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        createJsonResponse({ error: { message: "Bad gateway" } }, 502)
      );

    await expect(
      improveOpenerWithAI({
        opener: "Hey",
        feedback: "Too short",
        env: BASE_ENV,
        fetchImpl: httpErrorFetch,
      })
    ).rejects.toThrow(/502|Bad gateway|openrouter/i);

    const emptyVariantsFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({ variants: ["   ", ""] }),
            },
          },
        ],
      })
    );

    await expect(
      improveOpenerWithAI({
        opener: "Hey",
        feedback: "Too short",
        env: BASE_ENV,
        fetchImpl: emptyVariantsFetch,
      })
    ).rejects.toThrow(/variant/i);

    const missingVariantsFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({ suggestions: ["Only wrong key"] }),
            },
          },
        ],
      })
    );

    await expect(
      improveOpenerWithAI({
        opener: "Hey",
        feedback: "Too short",
        screenshots: [{ data: "AAAA", mimeType: "image/jpeg" }],
        env: BASE_ENV,
        fetchImpl: missingVariantsFetch,
      })
    ).rejects.toThrow(/variant/i);
  });
});

describe("Gemini multimodal provider and AI_MOCK", () => {
  it("uses Gemini generateContent with inlineData screenshots when multimodalProvider is gemini", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    score: 9,
                    verdict: "Great Hook",
                    feedback: "Nice reference to her travel photo.",
                  }),
                },
              ],
            },
          },
        ],
      })
    );

    const result = await rateOpenerWithAI({
      opener: "Is that Kyoto in your third photo?",
      mode: "full",
      app: "Hinge",
      screenshots: [{ data: "IMGDATA", mimeType: "image/png" }],
      env: {
        multimodalProvider: "gemini",
        geminiApiKey: "gemini-test-key",
        geminiModel: "gemini-2.5-flash",
      },
      fetchImpl: fetchMock,
    });

    expect(result).toEqual({
      score: 9,
      verdict: "Great Hook",
      feedback: "Nice reference to her travel photo.",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
    );
    const headers = new Headers(init?.headers);
    expect(headers.get("x-goog-api-key")).toBe("gemini-test-key");

    const body = getRequestJsonBody(fetchMock);
    const contents = body.contents as Array<{
      parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }>;
    }>;
    expect(contents[0]?.parts[1]?.inlineData).toEqual({
      mimeType: "image/png",
      data: "IMGDATA",
    });
  });

  it("uses Gemini for improveOpenerWithAI when screenshots are present and openRouterApiKey is absent", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    variants: ["Option A?", "Option B?"],
                  }),
                },
              ],
            },
          },
        ],
      })
    );

    const result = await improveOpenerWithAI({
      opener: "Hey",
      feedback: "Reference the dog photo",
      screenshots: [{ data: "DOGIMG", mimeType: "image/jpeg" }],
      env: {
        geminiApiKey: "gemini-test-key",
      },
      fetchImpl: fetchMock,
    });

    expect(result.variants).toEqual(["Option A?", "Option B?"]);
    expect(result.items).toHaveLength(2);
    const [url] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("generativelanguage.googleapis.com");
  });

  it("returns mock responses in non-production when AI_MOCK=true without calling fetch, and ignores AI_MOCK in production", async () => {
    const fetchMock = vi.fn<typeof fetch>();

    const mockRate = await rateOpenerWithAI({
      opener: "Hey, how are you?",
      mode: "full",
      app: "Tinder",
      screenshots: [{ data: "AAAA", mimeType: "image/jpeg" }],
      env: { aiMock: "true", nodeEnv: "development" },
      fetchImpl: fetchMock,
    });
    expect(mockRate.score).toBe(2);
    expect(mockRate.feedback).toContain("1 screenshot(s)");

    const mockImprove = await improveOpenerWithAI({
      opener: "Hey, how are you?",
      feedback: "Too generic",
      app: "Tinder",
      env: { aiMock: "true", nodeEnv: "test" },
      fetchImpl: fetchMock,
    });
    expect(mockImprove.variants.length).toBe(3);
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(
      rateOpenerWithAI({
        opener: "Hey",
        mode: "basic",
        env: { aiMock: "true", nodeEnv: "production", groqApiKey: "" },
        fetchImpl: fetchMock,
      })
    ).rejects.toThrow(/Missing Groq API key/);
  });
});
