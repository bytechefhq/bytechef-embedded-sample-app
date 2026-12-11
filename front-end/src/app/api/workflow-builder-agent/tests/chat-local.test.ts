import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ getToken: vi.fn(async () => "jwt-token") }));

import {
  buildWorkflowTools,
  UNCONFIRMED_TOKEN_ERROR,
  WorkflowToolsUnavailableError,
} from "@/lib/workflow-builder-agent/build-workflow-tools";
import { collectEarlierTurnConfirmationTokens } from "@/lib/workflow-builder-agent/confirmation-tokens";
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

const LIST_WORKFLOWS_SCHEMA = {
  properties: { group: { type: "string" }, scope: { enum: ["GROUP", "ALL"], type: "string" } },
  required: ["group"],
  type: "object",
};

const TARGET_SCHEMA = {
  properties: {
    finalStepType: { type: "string" },
    group: { type: "string" },
    prompt: { type: "string" },
  },
  required: ["finalStepType", "group", "prompt"],
  type: "object",
};

function toolDefinition(name: string, parameters: object = TARGET_SCHEMA) {
  return {
    function: {
      description: `${name} description`,
      name,
      parameters: JSON.stringify(parameters),
    },
    type: "function",
  };
}

function postedParameters(fetchMock: ReturnType<typeof vi.fn>): Record<string, unknown> {
  const postInit: RequestInit | undefined = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")?.[1];

  return JSON.parse(String(postInit?.body)).parameters;
}

function toolOutputMessage(id: string, confirmationToken: string) {
  return {
    id,
    parts: [
      {
        input: { workflowUuid: "wf-1" },
        output: {
          confirmationToken,
          message: "Ask the user to confirm turning on Daily report.",
          workflowUuid: "wf-1",
        },
        state: "output-available",
        toolCallId: `call-${id}`,
        type: "tool-CONNECTEDUSERWORKFLOW_ENABLE_WORKFLOW",
      },
    ],
    role: "assistant",
  };
}

function userMessage(id: string, text: string) {
  return { id, parts: [{ text, type: "text" }], role: "user" };
}

function listingResponse(): Response {
  const toolDefinitions = TOOL_NAMES.map((toolName) => toolDefinition(toolName));

  return new Response(JSON.stringify({ connectedUserWorkflow: toolDefinitions }), { status: 200 });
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
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch, {
      requestSignal: requestAbortController.signal,
    });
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
      buildWorkflowTools(fetchMock as unknown as typeof fetch, { requestSignal: requestAbortController.signal })
    ).rejects.toBeInstanceOf(WorkflowToolsUnavailableError);
  });

  it("failsWithTheStatusWhenTheListingFails", async () => {
    fetchMock.mockImplementation(async () => new Response("nope", { status: 500 }));

    await expect(buildWorkflowTools(fetchMock as unknown as typeof fetch)).rejects.toThrow(
      new WorkflowToolsUnavailableError("ByteChef answered 500 when listing the workflow tools.")
    );
  });

  it("failsWhenByteChefCannotBeReached", async () => {
    fetchMock.mockImplementation(async () => {
      throw new TypeError("fetch failed");
    });

    await expect(buildWorkflowTools(fetchMock as unknown as typeof fetch)).rejects.toThrow(
      /Could not reach ByteChef at .* to list the workflow tools: fetch failed/
    );
  });

  it("failsWhenTheListingIsNotJson", async () => {
    fetchMock.mockImplementation(async () => new Response("<html>", { status: 200 }));

    await expect(buildWorkflowTools(fetchMock as unknown as typeof fetch)).rejects.toThrow(
      /^ByteChef's list of workflow tools could not be read/
    );
  });

  it("failsWhenTheListingHasNoTools", async () => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({}), { status: 200 }));

    await expect(buildWorkflowTools(fetchMock as unknown as typeof fetch)).rejects.toThrow(
      /^ByteChef listed no connectedUserWorkflow tools/
    );
  });

  it("failsWhenAToolHasNoParameterSchema", async () => {
    const namelessTool = { function: { name: "X" } };

    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ connectedUserWorkflow: [namelessTool] }), { status: 200 })
    );

    await expect(buildWorkflowTools(fetchMock as unknown as typeof fetch)).rejects.toThrow(
      "ByteChef listed a workflow tool without a name or parameter schema."
    );
  });

  it("failsWhenAParameterSchemaIsNotJson", async () => {
    const brokenTool = { function: { description: "", name: "BROKEN", parameters: "{" }, type: "function" };

    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ connectedUserWorkflow: [brokenTool] }), { status: 200 })
    );

    await expect(buildWorkflowTools(fetchMock as unknown as typeof fetch)).rejects.toThrow(
      /^The parameter schema of the workflow tool BROKEN is not valid JSON/
    );
  });

  it("failsWhenTheTokenCannotBeFetched", async () => {
    const { getToken } = await import("@/lib/api");

    vi.mocked(getToken).mockRejectedValueOnce(new Error("back-end down"));

    await expect(buildWorkflowTools(fetchMock as unknown as typeof fetch)).rejects.toThrow(
      new WorkflowToolsUnavailableError("Could not get a connected-user token: back-end down")
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("pinsTheListScopeAndSendsNoFinalStepTypeToTheListTool", async () => {
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === "POST"
        ? new Response("[]", { status: 200 })
        : new Response(
            JSON.stringify({
              connectedUserWorkflow: [toolDefinition("CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS", LIST_WORKFLOWS_SCHEMA)],
            }),
            { status: 200 }
          )
    );

    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);
    const listSchema = (tools.CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS.inputSchema as { jsonSchema: object }).jsonSchema;

    expect(listSchema).toEqual({ properties: {}, type: "object" });

    await executeTool(tools, "CONNECTEDUSERWORKFLOW_LIST_WORKFLOWS", { finalStepType: "x/v1/y", scope: "ALL" });

    expect(postedParameters(fetchMock)).toEqual({ group: WORKFLOW_BUILDER_GROUP, scope: "GROUP" });
  });

  it("refusesAConfirmationTokenReturnedInTheCurrentTurn", async () => {
    const messages = [userMessage("u1", "Turn on Daily report"), toolOutputMessage("a1", "same-turn-token")];
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch, {
      confirmationTokens: collectEarlierTurnConfirmationTokens(messages),
    });

    await expect(
      executeTool(tools, "CONNECTEDUSERWORKFLOW_ENABLE_WORKFLOW", {
        confirmationToken: "same-turn-token",
        workflowUuid: "wf-1",
      })
    ).resolves.toEqual({ error: UNCONFIRMED_TOKEN_ERROR });
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("acceptsAConfirmationTokenReturnedInAnEarlierTurn", async () => {
    const messages = [
      userMessage("u1", "Turn on Daily report"),
      toolOutputMessage("a1", "earlier-turn-token"),
      userMessage("u2", "Yes"),
    ];
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch, {
      confirmationTokens: collectEarlierTurnConfirmationTokens(messages),
    });

    await expect(
      executeTool(tools, "CONNECTEDUSERWORKFLOW_ENABLE_WORKFLOW", {
        confirmationToken: "earlier-turn-token",
        workflowUuid: "wf-1",
      })
    ).resolves.toEqual({ ok: true });
    expect(postedParameters(fetchMock)).toMatchObject({ confirmationToken: "earlier-turn-token" });
  });

  it("refusesAnInventedConfirmationToken", async () => {
    const messages = [
      userMessage("u1", "Delete Daily report"),
      toolOutputMessage("a1", "earlier-turn-token"),
      userMessage("u2", "Yes"),
    ];
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch, {
      confirmationTokens: collectEarlierTurnConfirmationTokens(messages),
    });

    await expect(
      executeTool(tools, "CONNECTEDUSERWORKFLOW_DELETE_WORKFLOW", {
        confirmationToken: "invented-token",
        workflowUuid: "wf-1",
      })
    ).resolves.toEqual({ error: UNCONFIRMED_TOKEN_ERROR });
    await expect(
      executeTool(tools, "CONNECTEDUSERWORKFLOW_DELETE_WORKFLOW", { confirmationToken: 42, workflowUuid: "wf-1" })
    ).resolves.toEqual({ error: UNCONFIRMED_TOKEN_ERROR });
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });

  it("letsACallWithoutAConfirmationTokenThrough", async () => {
    const tools = await buildWorkflowTools(fetchMock as unknown as typeof fetch);

    await executeTool(tools, "CONNECTEDUSERWORKFLOW_ENABLE_WORKFLOW", { confirmationToken: "", workflowUuid: "wf-1" });

    expect(postedParameters(fetchMock)).toMatchObject({ workflowUuid: "wf-1" });
  });
});
