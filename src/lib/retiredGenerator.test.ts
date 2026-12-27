import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { POST as generate } from "../app/api/generate/route";
import { POST as regenerateImage } from "../app/api/regenerate-image/route";
import { POST as regenerateText } from "../app/api/regenerate-text/route";
import { POST as revise } from "../app/api/revise/route";
import { GET as getRoutines, POST as publishRoutine } from "../app/api/routines/route";
import { POST as publishRoutineImage } from "../app/api/routines/image/route";
import {
  DELETE as deleteBlob,
  POST as writeBlob,
} from "../app/api/blob/route";
import { RETIRED_GENERATOR_ERROR } from "./retiredGenerator";

const originalFetch = globalThis.fetch;
const originalOpenAiKey = process.env.OPENAI_API_KEY;
const originalBlobToken = process.env.BLOB_READ_WRITE_TOKEN;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalOpenAiKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalOpenAiKey;
  if (originalBlobToken === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
  else process.env.BLOB_READ_WRITE_TOKEN = originalBlobToken;
});

function trapNetwork() {
  let called = false;
  globalThis.fetch = (async () => {
    called = true;
    throw new Error("Retired generator routes must not call OpenAI or Blob.");
  }) as typeof fetch;
  process.env.OPENAI_API_KEY = "sk-test-must-not-be-used";
  process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_must_not_be_used";
  return () => called;
}

async function assertGone(
  handler: (req: Request) => Promise<Response> | Response,
  url: string,
  method: string,
) {
  const networkCalled = trapNetwork();
  const res = await handler(
    new Request(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: method === "GET" || method === "HEAD" ? undefined : JSON.stringify({
        prompt: "press de banca",
        coachName: "Diego",
        routine: { id: "abc", exercises: [] },
        changePrompt: "más series",
        exerciseName: "Sentadilla",
      }),
    }),
  );
  assert.equal(res.status, 410);
  assert.deepEqual(await res.json(), { error: RETIRED_GENERATOR_ERROR });
  assert.equal(networkCalled(), false);
}

describe("retired standalone session generator", () => {
  it("returns 410 from /api/generate without calling OpenAI", async () => {
    await assertGone(generate, "https://www.armatus.space/api/generate", "POST");
  });

  it("returns 410 from /api/regenerate-image without calling OpenAI", async () => {
    await assertGone(
      regenerateImage,
      "https://www.armatus.space/api/regenerate-image",
      "POST",
    );
  });

  it("returns 410 from /api/regenerate-text without calling OpenAI", async () => {
    await assertGone(
      regenerateText,
      "https://www.armatus.space/api/regenerate-text",
      "POST",
    );
  });

  it("returns 410 from /api/revise without calling OpenAI", async () => {
    await assertGone(revise, "https://www.armatus.space/api/revise", "POST");
  });

  it("returns 410 from /api/routines POST and GET without writing Blob", async () => {
    await assertGone(
      publishRoutine,
      "https://www.armatus.space/api/routines",
      "POST",
    );
    await assertGone(
      getRoutines,
      "https://www.armatus.space/api/routines",
      "GET",
    );
  });

  it("returns 410 from Blob write handlers", async () => {
    await assertGone(
      publishRoutineImage,
      "https://www.armatus.space/api/routines/image",
      "POST",
    );
    await assertGone(writeBlob, "https://www.armatus.space/api/blob", "POST");
    await assertGone(deleteBlob, "https://www.armatus.space/api/blob", "DELETE");
  });
});
