import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  DEFAULT_OPENAI_IMAGE_MODEL,
  DEFAULT_OPENAI_MODEL,
  openaiChatCompat,
  openaiChatModel,
  openaiImageModel,
} from "./openaiModel";

const ORIGINAL_MODEL = process.env.OPENAI_MODEL;
const ORIGINAL_IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL;

afterEach(() => {
  if (ORIGINAL_MODEL === undefined) delete process.env.OPENAI_MODEL;
  else process.env.OPENAI_MODEL = ORIGINAL_MODEL;
  if (ORIGINAL_IMAGE_MODEL === undefined) delete process.env.OPENAI_IMAGE_MODEL;
  else process.env.OPENAI_IMAGE_MODEL = ORIGINAL_IMAGE_MODEL;
});

describe("openaiChatModel", () => {
  it("defaults to gpt-6-luna", () => {
    delete process.env.OPENAI_MODEL;
    assert.equal(openaiChatModel(), DEFAULT_OPENAI_MODEL);
    assert.equal(openaiChatModel(), "gpt-6-luna");
  });

  it("reads OPENAI_MODEL and trims whitespace", () => {
    process.env.OPENAI_MODEL = "  gpt-6.1-terra  ";
    assert.equal(openaiChatModel(), "gpt-6.1-terra");
  });

  it("falls back when OPENAI_MODEL is blank", () => {
    process.env.OPENAI_MODEL = "   ";
    assert.equal(openaiChatModel(), "gpt-6-luna");
  });
});

describe("openaiChatCompat", () => {
  it("keeps temperature and turns reasoning off for gpt-6-luna", () => {
    delete process.env.OPENAI_MODEL;
    assert.deepEqual(openaiChatCompat({ temperature: 0.55 }), {
      model: "gpt-6-luna",
      temperature: 0.55,
      reasoning_effort: "none",
    });
  });

  it("uses max_completion_tokens for vision QA on gpt-6.1-terra", () => {
    process.env.OPENAI_MODEL = "gpt-6.1-terra";
    assert.deepEqual(
      openaiChatCompat({ temperature: 0, maxCompletionTokens: 180 }),
      {
        model: "gpt-6.1-terra",
        temperature: 0,
        max_completion_tokens: 180,
        reasoning_effort: "none",
      },
    );
  });

  it("omits temperature on GPT-6 models that reject reasoning none", () => {
    process.env.OPENAI_MODEL = "gpt-6-astra";
    assert.deepEqual(openaiChatCompat({ temperature: 0.4 }), {
      model: "gpt-6-astra",
    });
  });
});

describe("openaiImageModel", () => {
  it("defaults to gpt-image-2.6-sunburst", () => {
    delete process.env.OPENAI_IMAGE_MODEL;
    assert.equal(openaiImageModel(), DEFAULT_OPENAI_IMAGE_MODEL);
    assert.equal(openaiImageModel(), "gpt-image-2.6-sunburst");
  });

  it("reads OPENAI_IMAGE_MODEL and trims whitespace", () => {
    process.env.OPENAI_IMAGE_MODEL = "  gpt-image-2.6-flare  ";
    assert.equal(openaiImageModel(), "gpt-image-2.6-flare");
  });

  it("falls back when OPENAI_IMAGE_MODEL is blank", () => {
    process.env.OPENAI_IMAGE_MODEL = "   ";
    assert.equal(openaiImageModel(), "gpt-image-2.6-sunburst");
  });
});
