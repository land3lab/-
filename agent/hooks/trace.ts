import { defineHook } from "eve/hooks";

// 운영 기록: 대화 내용은 남기지 않고, 어느 단계에서 무슨 일이 있었는지만 남깁니다.
// (오류가 났을 때 서버 기록에서 원인을 찾기 위한 용도)
const QUIET = new Set([
  "action.input.appended",
  "action.partial",
  "message.appended",
  "reasoning.appended",
  "reasoning.completed",
]);

function summarize(event: { readonly type: string; readonly data?: unknown }): unknown {
  const data = (event.data ?? {}) as Record<string, unknown>;
  switch (event.type) {
    case "actions.requested": {
      const actions = Array.isArray(data.actions) ? data.actions : [];
      return actions.map((action) => {
        const a = action as Record<string, unknown>;
        return a.toolName ?? a.name ?? a.kind ?? a.type;
      });
    }
    case "action.result":
      return { tool: data.toolName ?? data.name, isError: data.isError ?? data.error !== undefined };
    case "message.completed":
      return { length: typeof data.message === "string" ? data.message.length : 0 };
    case "step.completed":
      return { finishReason: data.finishReason };
    case "step.failed":
    case "turn.failed":
    case "session.failed":
      return { code: data.code, message: data.message };
    case "subagent.called":
    case "subagent.completed":
      return { agent: data.agentName ?? data.name ?? data.subagent };
    default:
      return undefined;
  }
}

export default defineHook({
  events: {
    async "*"(event, ctx) {
      if (QUIET.has(event.type)) return;
      console.warn("[trace]", event.type, JSON.stringify({ s: ctx.session.id, d: summarize(event) }));
    },
  },
});
