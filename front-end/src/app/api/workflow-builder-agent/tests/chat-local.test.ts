import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ getToken: vi.fn(async () => "jwt-token") }));

import { buildWorkflowTools } from "@/lib/workflow-builder-agent/build-workflow-tools";
import { WORKFLOW_BUILDER_FINAL_STEP_TYPE, WORKFLOW_BUILDER_GROUP } from "@/lib/workflow-builder-agent/constants";

const TOOL_NAMES = [
  "CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW",
  "CONNECTEDUSERWORKFLOW_DELETE_WORKFLOW",
  "CONNECTEDUSERWORKFLOW_DISABLE_WORKFLOW",
  "CONNECTEDUSERWORKFLOW_ENABLE_WORKFLOW",
  "CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS",
  "CONNECTEDUSERWORKFLOW_RUN_WORKFLOW_NOW",
  "CONNECTEDUSERWORKFLOW_UPDATE_WORKFLOW",
];

function toolDefinition(name: string) {
  return {
    function: {
      description: `${name} description`,
      name,
      parameters: JSON.stringify({
        properties: {
          finalStepType: { type: "string" },
          group: { type: "string" },
          prompt: { type: "string" },
        },
        required: ["finalStepType", "group", "prompt"],
        type: "object",
      }),
    },
    type: "function",
  };
}

function listingResponse(): Response {
  return new Response(JSON.stringify({ connectedUserWorkflow: TOOL_NAMES.map(toolDefinition) }), { status: 200 });
}

async function executeTool(
  tools: Awaited<ReturnType<typeof buildWorkflowTools>>,
  name: string,
  input: Record<string, unknown>
) {
  const execute = tools[name].execute as (input: unknown, options: unknown) => Promise<unknown>;

  return execute(input, { messages: [], toolCallId: "call-1" });
}

describe("buildWorkflowTools", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === "POST" ? new Response(JSON.stringify({ ok: true }), { status: 200 }) : listingResponse()
    );
  });

  it("buildsTheWorkflowToolsWithoutFixedParameters", async () => {
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);

    expect(Object.keys(tools).sort()).toEqual(TOOL_NAMES);

    const listingUrl = String(fetchMock.mock.calls[0][0]);

    expect(listingUrl).toContain("/tools?components=connectedUserWorkflow");

    for (const tool of Object.values(tools)) {
      const schema = (tool.inputSchema as { jsonSchema: { properties: object; required: string[] } }).jsonSchema;

      expect(Object.keys(schema.properties)).toEqual(["prompt"]);
      expect(schema.required).toEqual(["prompt"]);
      expect(JSON.stringify(schema)).not.toContain("group");
      expect(JSON.stringify(schema)).not.toContain("finalStepType");
    }
  });

  it("executeSendsTheFixedParameters", async () => {
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);

    await executeTool(tools, "CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", { group: "x", prompt: "p" });

    const postInit: RequestInit | undefined = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")?.[1];

    expect(postInit).toBeDefined();

    const postBody = JSON.parse(String(postInit?.body));

    expect(postBody.name).toBe("CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW");
    expect(postBody.parameters).toEqual({
      finalStepType: WORKFLOW_BUILDER_FINAL_STEP_TYPE,
      group: WORKFLOW_BUILDER_GROUP,
      prompt: "p",
    });
    expect(postInit?.signal).toBeInstanceOf(AbortSignal);
  });

  it("executeTurnsATimeoutIntoAToolError", async () => {
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);

    fetchMock.mockImplementation(async () => {
      throw new DOMException("The operation was aborted.", "AbortError");
    });

    await expect(executeTool(tools, "CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", { prompt: "p" })).resolves.toEqual({
      error: "The request to ByteChef timed out.",
    });
  });

  it("executeTurnsAnAbortSignalTimeoutIntoAToolError", async () => {
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);

    fetchMock.mockImplementation(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });

    await expect(executeTool(tools, "CONNECTEDUSERWORKFLOW_RUN_WORKFLOW_NOW", { prompt: "p" })).resolves.toEqual({
      error: "The request to ByteChef timed out.",
    });
  });

  it("executeTurnsATimeoutDuringTheBodyReadIntoAToolError", async () => {
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);

    fetchMock.mockImplementation(async () => {
      const response = new Response("{}", { status: 200 });

      vi.spyOn(response, "text").mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));

      return response;
    });

    await expect(executeTool(tools, "CONNECTEDUSERWORKFLOW_RUN_WORKFLOW_NOW", { prompt: "p" })).resolves.toEqual({
      error: "The request to ByteChef timed out.",
    });
  });

  it("executeNamesTheStatusWhenAnErrorBodyIsNotJson", async () => {
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);

    fetchMock.mockImplementation(async () => new Response("<html>Bad gateway</html>", { status: 502 }));

    await expect(executeTool(tools, "CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", { prompt: "p" })).rejects.toThrow(
      "ByteChef answered 502"
    );
  });

  it("executeRethrowsOtherFailures", async () => {
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);

    fetchMock.mockImplementation(async () => {
      throw new TypeError("fetch failed");
    });

    await expect(executeTool(tools, "CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", { prompt: "p" })).rejects.toThrow("fetch failed");
  });

  it("abortsAToolCallWhenTheRequestIsAborted", async () => {
    const requestAbortController = new AbortController();
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch, requestAbortController.signal);
    let postSignal: AbortSignal | null | undefined;

    fetchMock.mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          postSignal = init?.signal;

          postSignal?.addEventListener("abort", () => reject(postSignal?.reason));
        })
    );

    const execution = executeTool(tools, "CONNECTEDUSERWORKFLOW_CREATE_WORKFLOW", { prompt: "p" });

    await vi.waitFor(() => {
      expect(postSignal).toBeInstanceOf(AbortSignal);
    });

    expect(postSignal?.aborted).toBe(false);

    requestAbortController.abort();

    await expect(execution).rejects.toMatchObject({ name: "AbortError" });
    expect(postSignal?.aborted).toBe(true);
  });

  it("passesTheRequestSignalToTheListing", async () => {
    const requestAbortController = new AbortController();

    requestAbortController.abort();

    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      init?.signal?.throwIfAborted();

      return listingResponse();
    });

    await expect(
      buildWorkflowTools(fetchMock as unknown as typeof fetch, requestAbortController.signal)
    ).resolves.toEqual({});
  });

  it("returnsNoToolsWhenTheListingFails", async () => {
    fetchMock.mockImplementation(async () => new Response("nope", { status: 500 }));

    await expect(buildWorkflowTools(fetchMock as unknown as typeof fetch)).resolves.toEqual({});
  });
});
