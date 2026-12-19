"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, RotateCcw, Send, X } from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { runLocalMunshiFallback } from "@/lib/localVoiceFallback";
import { formatPkr } from "@/lib/money";
import {
  confirmPendingVoiceAction,
  executeMunshiToolCall,
  undoExecutedVoiceAction,
  type ExecutedVoiceUndoHandle,
  type PendingVoiceAction,
} from "@/lib/munshiTools";

interface ChatTurn {
  id: string;
  sender: "user" | "munshi";
  text: string;
}

interface OpenAIChatMessage {
  role: "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: {
    id: string;
    type: "function";
    function: {
      name: string;
      arguments: string;
    };
  }[];
  tool_call_id?: string;
  name?: string;
}

interface VoiceAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_THRESHOLD_PAISA = 1_000_000; // Rs 10,000

export function VoiceAssistantDrawer({
  open,
  onClose,
}: VoiceAssistantDrawerProps) {
  const {
    dict,
    shop,
    userId,
    actorName,
    activeRole,
    isOnline,
    triggerSync,
  } = useMunshi();

  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [chatHistory, setChatHistory] = useState<OpenAIChatMessage[]>([]);
  const [lastCustomerId, setLastCustomerId] = useState<string | null>(null);

  const [inputText, setInputText] = useState("");
  const [isThinking, setIsThinking] = useState(false);

  const [pendingAction, setPendingAction] = useState<PendingVoiceAction | null>(null);
  const [needsExtraConfirm, setNeedsExtraConfirm] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [undoHandle, setUndoHandle] = useState<ExecutedVoiceUndoHandle | null>(null);
  const [undoDone, setUndoDone] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, pendingAction, undoHandle]);

  if (!open || !shop) return null;

  const highThresholdPaisa =
    shop.voice_confirm_threshold_paisa ?? DEFAULT_THRESHOLD_PAISA;

  const appendTurn = (sender: "user" | "munshi", text: string) => {
    setTurns((prev) => [
      ...prev.slice(-19),
      { id: `${Date.now()}-${Math.random()}`, sender, text },
    ]);
  };

  const processUserUtterance = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isThinking) return;

    appendTurn("user", text);
    setInputText("");
    setPendingAction(null);
    setNeedsExtraConfirm(false);
    setUndoHandle(null);
    setUndoDone(false);
    setIsThinking(true);

    const toolCtx = {
      shopId: shop.id,
      role: activeRole,
      highAmountThresholdPaisa: highThresholdPaisa,
    };

    try {
      const userMessage: OpenAIChatMessage = {
        role: "user",
        content: text,
      };

      // Keep last ~10 turns (20 messages)
      let workingMessages: OpenAIChatMessage[] = [
        ...chatHistory.slice(-18),
        userMessage,
      ];

      if (!isOnline) {
        const localRes = await runLocalMunshiFallback(text, toolCtx, lastCustomerId);
        if (localRes.pendingAction) {
          setPendingAction(localRes.pendingAction);
        }
        if (localRes.resolvedCustomerId) {
          setLastCustomerId(localRes.resolvedCustomerId);
        }
        setChatHistory([
          ...workingMessages,
          { role: "assistant", content: localRes.reply },
        ]);
        appendTurn("munshi", localRes.reply);
        return;
      }

      // Multi-round Groq (OpenAI-compatible) function calling loop
      for (let round = 0; round < 4; round++) {
        const res = await fetch("/api/munshi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: workingMessages,
            shopName: shop.name,
            role: activeRole,
            userKey: userId ?? shop.id,
          }),
        });

        const data = (await res.json()) as {
          status: string;
          reply?: string;
          assistantMessage?: OpenAIChatMessage;
          calls?: { id: string; name: string; args?: Record<string, unknown> }[];
        };

        if (data.status === "no_key") {
          const localRes = await runLocalMunshiFallback(text, toolCtx, lastCustomerId);
          if (localRes.pendingAction) {
            setPendingAction(localRes.pendingAction);
          }
          if (localRes.resolvedCustomerId) {
            setLastCustomerId(localRes.resolvedCustomerId);
          }
          setChatHistory([
            ...workingMessages,
            { role: "assistant", content: localRes.reply },
          ]);
          appendTurn("munshi", localRes.reply);
          return;
        }

        if (data.status === "tool_calls" && data.calls && data.assistantMessage) {
          const toolMessages: OpenAIChatMessage[] = [];

          for (const call of data.calls) {
            const toolResult = await executeMunshiToolCall(
              call.name,
              call.args ?? {},
              toolCtx
            );
            if (toolResult.pendingAction) {
              setPendingAction(toolResult.pendingAction);
            }
            if (
              call.name === "find_customer" &&
              Array.isArray(toolResult.toolResponse.matches) &&
              toolResult.toolResponse.matches.length === 1
            ) {
              setLastCustomerId(
                String((toolResult.toolResponse.matches[0] as { id: string }).id)
              );
            }
            toolMessages.push({
              role: "tool",
              tool_call_id: call.id,
              name: call.name,
              content: JSON.stringify(toolResult.toolResponse),
            });
          }

          workingMessages = [
            ...workingMessages,
            data.assistantMessage,
            ...toolMessages,
          ];
          continue;
        }

        const finalReply =
          data.reply || "منشی ابھی تھوڑا مصروف ہے، ذرا دوبارہ کوشش کریں۔";
        setChatHistory([
          ...workingMessages,
          data.assistantMessage ?? { role: "assistant", content: finalReply },
        ]);
        appendTurn("munshi", finalReply);
        return;
      }

      appendTurn("munshi", "منشی ابھی تھوڑا مصروف ہے، ذرا دوبارہ کوشش کریں۔");
    } catch {
      const localRes = await runLocalMunshiFallback(text, toolCtx, lastCustomerId);
      if (localRes.pendingAction) setPendingAction(localRes.pendingAction);
      appendTurn("munshi", localRes.reply);
    } finally {
      setIsThinking(false);
    }
  };

  const handleConfirmYes = async () => {
    if (!pendingAction) return;
    if (pendingAction.exceedsThreshold && !needsExtraConfirm) {
      setNeedsExtraConfirm(true);
      return;
    }

    setConfirming(true);
    try {
      const handle = await confirmPendingVoiceAction({
        action: pendingAction,
        shopId: shop.id,
        userId,
        actorName,
      });
      setPendingAction(null);
      setNeedsExtraConfirm(false);
      setUndoHandle(handle);
      setUndoDone(false);
      appendTurn("munshi", "جی ٹھیک ہے، کھاتہ محفوظ کر دیا گیا ہے۔");
      void triggerSync();
    } finally {
      setConfirming(false);
    }
  };

  const handleConfirmNo = () => {
    setPendingAction(null);
    setNeedsExtraConfirm(false);
    appendTurn("munshi", "ٹھیک ہے، یہ اندراج منسوخ کر دیا گیا۔");
  };

  const handleUndo = async () => {
    if (!undoHandle || undoDone) return;
    await undoExecutedVoiceAction({
      handle: undoHandle,
      userId,
      actorName,
    });
    setUndoDone(true);
    appendTurn("munshi", "جی، ابھی والا اندراج واپس (Undo) کر دیا گیا ہے۔");
    void triggerSync();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#FAF9F6] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-gray-200">
        {/* Header */}
        <div className="bg-blue-900 text-white px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-lg leading-tight">
              {dict.voice.title}
            </h2>
            <p className="text-xs text-blue-100">{dict.voice.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conversation Feed */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[220px]"
        >
          {turns.length === 0 && !pendingAction && (
            <div className="bg-white rounded-2xl border border-gray-200 p-4 text-center space-y-2">
              <p className="text-sm font-bold text-gray-800" dir="rtl">
                &ldquo;السلام علیکم! حاجی رحمٰن کا بیلنس بتاؤں یا نیا ادھار لکھوں؟&rdquo;
              </p>
              <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                {[
                  "Haji Rehman 500 udhaar",
                  "Bilal 1000 jama",
                  "Cheeni stock",
                  "Aaj ka hisaab",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void processUserUtterance(sample)}
                    className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-900 text-xs font-bold border border-blue-200"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex ${
                turn.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                dir="auto"
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                  turn.sender === "user"
                    ? "bg-blue-900 text-white font-medium"
                    : "bg-white text-gray-900 border border-gray-200 font-semibold"
                }`}
              >
                {turn.text}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="text-xs font-bold text-blue-900 px-1">
              {dict.voice.thinking}
            </div>
          )}

          {/* PENDING ACTION Confirmation Screen */}
          {pendingAction && (
            <div className="bg-white rounded-3xl border-2 border-amber-400 p-4 shadow-md space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                  {pendingAction.kind === "udhaar"
                    ? dict.voice.udhaarAction
                    : pendingAction.kind === "payment"
                      ? dict.voice.paymentAction
                      : dict.voice.stockAction}
                </span>
                <span className="text-xs font-bold text-gray-500">
                  PENDING ACTION
                </span>
              </div>

              <div className="text-center space-y-1 py-1">
                <div className="text-base font-extrabold text-gray-900">
                  {pendingAction.kind === "stock_change"
                    ? pendingAction.itemName
                    : pendingAction.customerName}
                </div>
                <div className="text-3xl font-extrabold text-red-600">
                  {pendingAction.kind === "stock_change"
                    ? `${pendingAction.mode === "add" ? "+" : ""}${pendingAction.qty} ${pendingAction.unit}`
                    : formatPkr(pendingAction.amountPaisa)}
                </div>
              </div>

              {/* Before & After Comparison */}
              <div className="grid grid-cols-2 gap-2 bg-gray-50 rounded-2xl p-3 text-center text-xs">
                <div>
                  <div className="text-gray-500 font-semibold">
                    {dict.voice.beforeLabel}
                  </div>
                  <div className="font-extrabold text-gray-900 text-sm">
                    {pendingAction.kind === "stock_change"
                      ? `${pendingAction.stockBefore} ${pendingAction.unit}`
                      : formatPkr(pendingAction.balanceBeforePaisa)}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500 font-semibold">
                    {dict.voice.afterLabel}
                  </div>
                  <div className="font-extrabold text-blue-900 text-sm">
                    {pendingAction.kind === "stock_change"
                      ? `${pendingAction.stockAfter} ${pendingAction.unit}`
                      : formatPkr(pendingAction.balanceAfterPaisa)}
                  </div>
                </div>
              </div>

              {/* Extra confirmation warning for amounts above shop threshold */}
              {needsExtraConfirm && (
                <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs space-y-1">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                    <span>{dict.voice.extraConfirmTitle}</span>
                  </div>
                  <p>{dict.voice.extraConfirmPrompt}</p>
                </div>
              )}

              {/* Big Confirmation Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => void handleConfirmYes()}
                  className="py-3.5 px-3 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {needsExtraConfirm
                      ? dict.voice.extraConfirmBtn
                      : dict.voice.confirmYes}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmNo}
                  className="py-3.5 px-3 rounded-2xl bg-red-100 hover:bg-red-200 text-red-900 font-extrabold text-sm"
                >
                  {dict.voice.confirmNo}
                </button>
              </div>
            </div>
          )}

          {/* Immediate Undo Card After Execution */}
          {undoHandle && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-amber-950">
                {undoDone ? dict.voice.undoneDone : undoHandle.summaryText}
              </div>
              {!undoDone && (
                <button
                  type="button"
                  onClick={() => void handleUndo()}
                  className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-red-700 font-extrabold text-xs flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{dict.voice.undoBtn}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Text Chat Input */}
        <div className="bg-white border-t border-gray-200 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void processUserUtterance(inputText);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              autoFocus
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={dict.voice.inputPlaceholder}
              className="flex-1 rounded-xl border border-gray-300 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isThinking}
              className="px-4 py-3 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{dict.voice.sendBtn}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
