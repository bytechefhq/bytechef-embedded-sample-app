"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { readHttpError } from "@/lib/trigger-api/http-error";
import { NO_REPLY_MESSAGE, waitForReply } from "@/lib/workflow-builder-agent/wait-for-reply";
import { Loader2Icon, SendIcon, SquareIcon } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";

const RECENT_MESSAGE_COUNT = 10;

const CHAT_STOPPED_MESSAGE = "The chat was closed.";

const STOPPED_WAITING_MESSAGE =
  "Stopped waiting for the agent. It may still finish in ByteChef, but its reply will not show here.";

interface ChatMessageI {
  id: string;
  role: "agent" | "error" | "notice" | "user";
  text: string;
}

interface ByteChefAgentChatPropsI {
  onAgentReply: () => void;
}

const sleep = (millis: number) => new Promise<void>((resolve) => setTimeout(resolve, millis));

export function ByteChefAgentChat({ onAgentReply }: ByteChefAgentChatPropsI) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessageI[]>([]);
  const [thinking, setThinking] = useState(false);

  const chatAbortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const onAgentReplyRef = useRef(onAgentReply);
  const sendingRef = useRef(false);
  const waitAbortControllerRef = useRef<AbortController | null>(null);

  onAgentReplyRef.current = onAgentReply;

  const appendMessage = (role: ChatMessageI["role"], text: string) => {
    setMessages((currentMessages) => [...currentMessages, { id: crypto.randomUUID(), role, text }]);
  };

  const fetchReply = async (requestId: string, signal: AbortSignal | undefined): Promise<string | null> => {
    const response = await fetch(`/api/workflow-builder-agent/replies?requestId=${encodeURIComponent(requestId)}`, {
      cache: "no-store",
      signal,
    });

    if (!response.ok) {
      throw new Error(await readHttpError(response));
    }

    const { reply }: { reply: string | null } = await response.json();

    return reply;
  };

  const sendMessage = async () => {
    const message = draft.trim();

    if (!message || sendingRef.current) {
      return;
    }

    sendingRef.current = true;

    const chatSignal = chatAbortControllerRef.current?.signal;
    const waitAbortController = new AbortController();

    waitAbortControllerRef.current = waitAbortController;

    const sendSignal = chatSignal
      ? AbortSignal.any([chatSignal, waitAbortController.signal])
      : waitAbortController.signal;

    const recentMessages = messages
      .filter((chatMessage) => chatMessage.role === "agent" || chatMessage.role === "user")
      .slice(-RECENT_MESSAGE_COUNT)
      .map((chatMessage) => ({ role: chatMessage.role, text: chatMessage.text }));

    setDraft("");
    setThinking(true);

    appendMessage("user", message);

    try {
      const startResponse = await fetch("/api/workflow-builder-agent/chat-bytechef", {
        body: JSON.stringify({ message, recentMessages }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
        signal: sendSignal,
      });

      if (!startResponse.ok) {
        appendMessage("error", await readHttpError(startResponse));

        return;
      }

      const { requestId }: { requestId: string } = await startResponse.json();

      const reply = await waitForReply(
        requestId,
        (pendingRequestId) => fetchReply(pendingRequestId, sendSignal),
        Date.now,
        sleep,
        sendSignal
      );

      if (sendSignal.aborted) {
        return;
      }

      appendMessage(reply === NO_REPLY_MESSAGE ? "error" : "agent", reply);

      onAgentReplyRef.current();
    } catch (error) {
      if (!sendSignal.aborted) {
        appendMessage("error", error instanceof Error ? error.message : String(error));
      }
    } finally {
      if (waitAbortControllerRef.current === waitAbortController) {
        waitAbortControllerRef.current = null;
        sendingRef.current = false;

        if (!chatSignal?.aborted) {
          setThinking(false);
        }
      }
    }
  };

  const stopWaiting = () => {
    const waitAbortController = waitAbortControllerRef.current;

    if (!waitAbortController) {
      return;
    }

    waitAbortControllerRef.current = null;
    sendingRef.current = false;

    waitAbortController.abort(new Error(STOPPED_WAITING_MESSAGE));

    setThinking(false);

    appendMessage("notice", STOPPED_WAITING_MESSAGE);
  };

  const submitMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    sendMessage();
  };

  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();

      sendMessage();
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  useEffect(() => {
    const chatAbortController = new AbortController();

    chatAbortControllerRef.current = chatAbortController;

    return () => {
      chatAbortController.abort(new Error(CHAT_STOPPED_MESSAGE));
    };
  }, []);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {!messages.length && (
          <p className="text-sm text-muted-foreground">
            Ask the agent to build a workflow, for example: every morning at 8, send me the weather forecast for
            Zagreb. The agent runs in ByteChef and posts its reply back to this app.
          </p>
        )}

        {messages.map((chatMessage) => (
          <div
            className={twMerge(
              "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
              chatMessage.role === "user" && "self-end bg-primary text-primary-foreground",
              chatMessage.role === "agent" && "self-start bg-muted",
              chatMessage.role === "error" && "self-start border border-red-200 bg-red-50 text-red-700",
              chatMessage.role === "notice" && "self-start border bg-background text-muted-foreground"
            )}
            key={chatMessage.id}
          >
            {chatMessage.text}
          </div>
        ))}

        {thinking && (
          <div className="flex items-center gap-2 self-start text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" />
            Thinking...
            <Button onClick={stopWaiting} size="sm" type="button" variant="outline">
              <SquareIcon className="mr-2 size-3" />
              Stop
            </Button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form className="flex items-end gap-2 border-t p-3" onSubmit={submitMessage}>
        <fieldset className="flex flex-1 items-end gap-2 border-0 p-0" disabled={thinking}>
          <Textarea
            aria-label="Message"
            className="min-h-10 flex-1 resize-none"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={sendOnEnter}
            placeholder="Type a message"
            rows={2}
            value={draft}
          />

          <Button disabled={!draft.trim()} type="submit">
            <SendIcon className="mr-2 size-4" />
            Send
          </Button>
        </fieldset>
      </form>
    </div>
  );
}
