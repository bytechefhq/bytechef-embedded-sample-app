const globalStore = globalThis as typeof globalThis & { __workflowBuilderAgentReplies?: Map<string, string> };

function getReplies(): Map<string, string> {
  if (!globalStore.__workflowBuilderAgentReplies) {
    globalStore.__workflowBuilderAgentReplies = new Map();
  }

  return globalStore.__workflowBuilderAgentReplies;
}

export function recordReply(requestId: string, reply: string): void {
  getReplies().set(requestId, reply);
}

export function takeReply(requestId: string): string | null {
  const replies = getReplies();
  const reply = replies.get(requestId);

  if (reply === undefined) {
    return null;
  }

  replies.delete(requestId);

  return reply;
}

export function resetReplyStoreForTests(): void {
  globalStore.__workflowBuilderAgentReplies = undefined;
}
