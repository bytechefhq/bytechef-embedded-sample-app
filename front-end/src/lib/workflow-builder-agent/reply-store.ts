import { REPLY_RETENTION_MILLIS } from "@/lib/workflow-builder-agent/constants";

interface StoredReplyI {
  recordedAtMillis: number;
  reply: string;
}

const globalStore = globalThis as typeof globalThis & { __workflowBuilderAgentReplies?: Map<string, StoredReplyI> };

function getReplies(): Map<string, StoredReplyI> {
  if (!globalStore.__workflowBuilderAgentReplies) {
    globalStore.__workflowBuilderAgentReplies = new Map();
  }

  return globalStore.__workflowBuilderAgentReplies;
}

function dropExpiredReplies(replies: Map<string, StoredReplyI>, nowMillis: number): void {
  for (const [requestId, storedReply] of replies) {
    if (nowMillis - storedReply.recordedAtMillis > REPLY_RETENTION_MILLIS) {
      replies.delete(requestId);
    }
  }
}

export function recordReply(requestId: string, reply: string, nowMillis: number = Date.now()): void {
  const replies = getReplies();

  dropExpiredReplies(replies, nowMillis);

  replies.set(requestId, { recordedAtMillis: nowMillis, reply });
}

export function takeReply(requestId: string, nowMillis: number = Date.now()): string | null {
  const replies = getReplies();

  dropExpiredReplies(replies, nowMillis);

  const storedReply = replies.get(requestId);

  if (storedReply === undefined) {
    return null;
  }

  replies.delete(requestId);

  return storedReply.reply;
}

export function countRepliesForTests(): number {
  return getReplies().size;
}

export function resetReplyStoreForTests(): void {
  globalStore.__workflowBuilderAgentReplies = undefined;
}
