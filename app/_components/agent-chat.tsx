"use client";

import type { UserContent } from "ai";
import { useEveAgent } from "eve/react";
import {
  AlertCircleIcon,
  BrainIcon,
  FileIcon,
  MicIcon,
  PaperclipIcon,
  PlusIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
  ConversationTopFade,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputButton,
  PromptInputHeader,
  type PromptInputMessage,
  PromptInputProvider,
  PromptInputSubmit,
  PromptInputTextarea,
  usePromptInputAttachments,
  usePromptInputController,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AgentMessage } from "./agent-message";

const AGENT_NAME = "jrrealestate";
const MAX_RECONNECT_ATTEMPTS = 5;

export function AgentChat({
  sessionId,
  sessionless = false,
}: {
  readonly sessionId?: string;
  readonly sessionless?: boolean;
}) {
  const [cancellationError, setCancellationError] = useState<string>();
  const agent = useEveAgent({
    initialSession:
      sessionId === undefined
        ? undefined
        : {
            sessionId,
            streamIndex: 0,
          },
    resume: sessionId !== undefined,
    onSessionChange(session) {
      if (sessionId === undefined && session !== undefined) {
        // Next patches window.history to navigate, which would detach the active stream.
        History.prototype.replaceState.call(
          window.history,
          window.history.state,
          "",
          `/s/${encodeURIComponent(session.sessionId)}`,
        );
      }
    },
  });

  const isBusy = agent.status === "submitted" || agent.status === "streaming";
  const isResuming = agent.status === "resuming";
  const isEmpty = agent.data.messages.length === 0;
  const lastMessage = agent.data.messages.at(-1);
  const isPendingAssistantShell =
    lastMessage?.role === "assistant" &&
    lastMessage.parts.every((part) => part.type === "step-start");
  const showPendingThinking =
    isBusy &&
    (agent.status === "submitted" || lastMessage?.role !== "assistant" || isPendingAssistantShell);
  const turnFailure = isBusy || isResuming ? undefined : getLatestTurnFailure(agent.events);

  // 연결이 끊기면(휴대폰 통신·앱 전환 등) 서버의 답은 그대로 남아 있으므로 조용히 다시 이어 붙입니다.
  const connectionError =
    agent.status === "error" && turnFailure === undefined ? agent.error : undefined;
  const hasSession = agent.session !== undefined;
  const reconnectAttempts = useRef(0);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const resumeRef = useRef(agent.resume);
  resumeRef.current = agent.resume;

  useEffect(() => {
    if (agent.status === "ready" || agent.status === "streaming") {
      reconnectAttempts.current = 0;
      setIsReconnecting(false);
    }
  }, [agent.status]);

  useEffect(() => {
    if (connectionError === undefined || !hasSession) return;
    if (reconnectAttempts.current >= MAX_RECONNECT_ATTEMPTS) {
      setIsReconnecting(false);
      return;
    }
    setIsReconnecting(true);
    const delay = 1000 * 2 ** reconnectAttempts.current;
    reconnectAttempts.current += 1;
    const timer = window.setTimeout(() => {
      void resumeRef.current().catch(() => undefined);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [connectionError, hasSession]);

  const reconnectNow = () => {
    reconnectAttempts.current = 0;
    setIsReconnecting(true);
    void agent.resume().catch(() => undefined);
  };

  const rawError = cancellationError ?? agent.error?.message ?? turnFailure;
  const errorMessage = isReconnecting ? undefined : rawError && toKoreanError(rawError);
  const canReconnect = !isReconnecting && connectionError !== undefined && hasSession;
  const hasConversationContent = sessionless || !isEmpty || errorMessage !== undefined;
  const showConversationLayout = isResuming || hasConversationContent;
  const activeSessionId = sessionId ?? agent.session?.sessionId;

  const requestCancellation = () => {
    setCancellationError(undefined);
    void agent.cancel().catch((error: unknown) => {
      setCancellationError(toErrorMessage(error));
    });
  };

  // 보내자마자 입력창이 비워지도록, 답이 끝날 때까지 기다리지 않습니다.
  const handleSubmit = (message: PromptInputMessage) => {
    const text = message.text.trim();
    if ((text.length === 0 && message.files.length === 0) || isResuming) return;

    setCancellationError(undefined);
    const options = isBusy ? { turnPolicy: "steer" as const } : undefined;

    if (message.files.length === 0) {
      void agent.send(text, options).catch(() => undefined);
      return;
    }

    const parts: UserContent = [];
    if (text.length > 0) {
      parts.push({ text, type: "text" });
    }
    for (const file of message.files) {
      parts.push({
        data: file.url,
        filename: file.filename,
        mediaType: file.mediaType,
        type: "file",
      });
    }

    void agent.send(parts, options).catch(() => undefined);
  };

  const composer = (
    <PromptInputProvider>
      <PromptInput multiple onSubmit={handleSubmit}>
        <ComposerAttachments />
        <PromptInputTextarea
          className="pb-12"
          disabled={isResuming}
          placeholder="부탁할 내용을 적거나, 사진·파일을 올리거나, 마이크로 말해 주세요"
        />
        <ComposerTools disabled={isResuming} />
        <ComposerAction isBusy={isBusy} isResuming={isResuming} onCancel={requestCancellation} />
      </PromptInput>
    </PromptInputProvider>
  );

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {showConversationLayout ? (
        <ChatHeader canStartNewChat={activeSessionId !== undefined} />
      ) : null}

      {showConversationLayout ? (
        <Conversation
          className="min-h-0 flex-1"
          initial={sessionId === undefined ? undefined : false}
          resize={activeSessionId === undefined ? "smooth" : "instant"}
          scrollRestorationKey={
            isEmpty || activeSessionId === undefined
              ? undefined
              : `eve:web-chat-scroll:${activeSessionId}`
          }
        >
          <ConversationTopFade className="top-14" />
          <ConversationContent className="mx-auto w-full max-w-3xl gap-6 px-4 pt-20 pb-36 sm:px-6">
            {agent.data.messages.map((message, index) =>
              showPendingThinking &&
              isPendingAssistantShell &&
              message.id === lastMessage.id ? null : (
                <AgentMessage
                  canRespond={!isBusy && !isResuming}
                  isStreaming={
                    agent.status === "streaming" && index === agent.data.messages.length - 1
                  }
                  key={message.id}
                  message={message}
                  onInputResponses={(inputResponses) => {
                    setCancellationError(undefined);
                    return agent.respond(inputResponses);
                  }}
                />
              ),
            )}
            {showPendingThinking ? <PendingThinking /> : null}
            {isReconnecting ? <ReconnectingNotice /> : null}
            {errorMessage ? (
              <ErrorMessage
                message={errorMessage}
                onRetry={canReconnect ? reconnectNow : undefined}
              />
            ) : null}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
      ) : null}

      <div
        className={cn(
          "mx-auto w-full px-4 sm:px-6",
          showConversationLayout
            ? "fixed bottom-0 left-1/2 z-20 max-w-3xl -translate-x-1/2 bg-gradient-to-t from-background via-background to-transparent pt-4 pb-6"
            : "flex max-w-xl flex-1 flex-col items-center justify-center gap-8 pb-[10vh]",
        )}
      >
        {showConversationLayout ? null : (
          <div className="flex flex-col items-center gap-3 text-center">
            <h1 className="font-medium text-5xl tracking-tighter">{AGENT_NAME}</h1>
          </div>
        )}
        <div className="w-full">{composer}</div>
      </div>
    </main>
  );
}

function ComposerAction({
  isBusy,
  isResuming,
  onCancel,
}: {
  readonly isBusy: boolean;
  readonly isResuming: boolean;
  readonly onCancel: () => void;
}) {
  const attachments = usePromptInputAttachments();
  const controller = usePromptInputController();
  const canSubmit = controller.textInput.value.trim().length > 0 || attachments.files.length > 0;

  if (!isBusy || canSubmit) {
    return <PromptInputSubmit disabled={isResuming} />;
  }

  return (
    <PromptInputButton
      aria-label="Stop"
      className="absolute right-2.5 bottom-2.5"
      onClick={onCancel}
      variant="outline"
    >
      <SquareIcon className="size-3 fill-current" />
    </PromptInputButton>
  );
}

// Images above this size are not shown to the model, so shrink them in the browser first.
const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024;
const MAX_IMAGE_EDGE = 2000;

async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= MAX_IMAGE_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | undefined {
  const scope = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

function ComposerTools({ disabled }: { readonly disabled: boolean }) {
  const attachments = usePromptInputAttachments();
  const controller = usePromptInputController();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [notice, setNotice] = useState<string>();

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const addFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    attachments.add(await Promise.all([...list].map(shrinkImage)));
  };

  const toggleDictation = () => {
    setNotice(undefined);
    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setNotice("이 브라우저는 음성 입력을 지원하지 않습니다. 키보드의 마이크 버튼을 써 주세요.");
      return;
    }
    const base = controller.textInput.value.trimEnd();
    const recognition = new Recognition();
    recognition.lang = "ko-KR";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let spoken = "";
      for (let index = 0; index < event.results.length; index += 1) {
        spoken += event.results[index][0].transcript;
      }
      controller.textInput.setInput(base ? `${base} ${spoken.trim()}` : spoken.trim());
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setNotice("마이크 사용이 차단되어 있습니다. 브라우저에서 마이크 권한을 허용해 주세요.");
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        setNotice("음성을 알아듣지 못했습니다. 다시 눌러 말해 주세요.");
      }
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setNotice("음성 입력을 시작하지 못했습니다. 다시 눌러 주세요.");
    }
  };

  return (
    <>
      <input
        className="hidden"
        multiple
        onChange={(event) => {
          void addFiles(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
        ref={fileInputRef}
        type="file"
      />
      <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1">
        <PromptInputButton
          aria-label="사진·파일 올리기"
          disabled={disabled}
          onClick={() => fileInputRef.current?.click()}
          variant="outline"
        >
          <PaperclipIcon className="size-4" />
        </PromptInputButton>
        <PromptInputButton
          aria-label={isListening ? "음성 입력 끝내기" : "말로 입력하기"}
          aria-pressed={isListening}
          className={cn(isListening && "bg-destructive text-white hover:bg-destructive")}
          disabled={disabled}
          onClick={toggleDictation}
          variant="outline"
        >
          <MicIcon className="size-4" />
        </PromptInputButton>
        {isListening ? (
          <span aria-live="polite" className="pl-1 text-muted-foreground text-xs">
            듣는 중… 다 말하면 다시 누르세요
          </span>
        ) : null}
        {notice ? (
          <span className="pl-1 text-destructive text-xs" role="alert">
            {notice}
          </span>
        ) : null}
      </div>
    </>
  );
}

function ComposerAttachments() {
  const attachments = usePromptInputAttachments();
  if (attachments.files.length === 0) return null;

  return (
    <PromptInputHeader className="px-2.5 pt-2.5">
      {attachments.files.map((file) => (
        <span
          className="flex max-w-48 items-center gap-2 rounded-md border bg-background/60 py-1 pr-1 pl-1.5 text-xs"
          key={file.id}
        >
          {file.mediaType.startsWith("image/") ? (
            <img alt="" className="size-8 shrink-0 rounded-sm object-cover" src={file.url} />
          ) : (
            <FileIcon className="size-4 shrink-0 text-muted-foreground" />
          )}
          <span className="min-w-0 flex-1 truncate">{file.filename ?? "첨부 파일"}</span>
          <button
            aria-label={`${file.filename ?? "첨부 파일"} 빼기`}
            className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            onClick={() => attachments.remove(file.id)}
            type="button"
          >
            <XIcon className="size-3.5" />
          </button>
        </span>
      ))}
    </PromptInputHeader>
  );
}

function ErrorMessage({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry?: () => void;
}) {
  return (
    <Message className="max-w-full" from="assistant">
      <MessageContent>
        <div
          className="flex w-full items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm"
          role="alert"
        >
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div>
            <p className="font-medium">오류가 났습니다</p>
            <p className="mt-0.5 text-muted-foreground">{message}</p>
            {onRetry ? (
              <Button className="mt-2" onClick={onRetry} size="sm" type="button" variant="outline">
                다시 연결
              </Button>
            ) : null}
          </div>
        </div>
      </MessageContent>
    </Message>
  );
}

function ChatHeader({ canStartNewChat }: { readonly canStartNewChat: boolean }) {
  return (
    <header className="pointer-events-none fixed top-0 right-0 left-0 z-20 h-14">
      <div className="relative mx-auto flex h-full w-full max-w-3xl items-center justify-center bg-background px-24">
        <span className="truncate text-muted-foreground text-sm">{AGENT_NAME}</span>
        {canStartNewChat ? (
          <Button
            aria-label="Start a new chat"
            className="pointer-events-auto fixed top-3 right-6 pr-4"
            onClick={() => window.location.assign("/s")}
            size="sm"
            type="button"
            variant="ghost"
          >
            <PlusIcon className="size-4" />
            <span className="hidden font-normal text-sm sm:inline">New chat</span>
          </Button>
        ) : null}
      </div>
    </header>
  );
}

function PendingThinking() {
  return (
    <Message aria-live="polite" from="assistant">
      <MessageContent>
        <div className="mb-4 flex w-full items-center gap-2 text-muted-foreground text-sm">
          <BrainIcon className="size-4" />
          <Shimmer duration={1}>생각하는 중</Shimmer>
        </div>
      </MessageContent>
    </Message>
  );
}

function toKoreanError(message: string): string {
  if (/network error|failed to fetch|load failed|networkerror/i.test(message)) {
    return "연결이 끊겼습니다. 답은 서버에 남아 있으니 아래 '다시 연결'을 눌러 주세요.";
  }
  if (/413|too large|payload/i.test(message)) {
    return "파일이 너무 큽니다. 더 작은 파일로 올리거나, 필요한 쪽만 사진으로 찍어 올려 주세요.";
  }
  return message;
}

function ReconnectingNotice() {
  return (
    <p className="text-muted-foreground text-sm" role="status">
      연결이 끊겨 다시 연결하는 중입니다…
    </p>
  );
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unable to cancel the response.";
}

function getLatestTurnFailure(
  events: ReturnType<typeof useEveAgent>["events"],
): string | undefined {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];

    if (event.type === "turn.failed") {
      return event.data.code === "MODEL_CALL_FAILED"
        ? "AI가 지금 답하지 못했습니다. 잠시 뒤 같은 내용을 다시 보내 주세요."
        : event.data.message;
    }

    if (event.type === "turn.completed" || event.type === "turn.cancelled") {
      return undefined;
    }

    if (event.type === "message.received") {
      return undefined;
    }
  }

  return undefined;
}
