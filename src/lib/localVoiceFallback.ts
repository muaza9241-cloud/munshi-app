import {
  executeMunshiToolCall,
  type PendingVoiceAction,
  type ToolExecutionContext,
} from "@/lib/munshiTools";

/**
 * Local offline / no-API-key Urdu & Roman-Urdu intent fallback so Demo & Offline modes
 * always respond cleanly through the exact same read & propose_* tools.
 */
export async function runLocalMunshiFallback(
  userText: string,
  ctx: ToolExecutionContext,
  lastCustomerId?: string | null
): Promise<{
  reply: string;
  pendingAction?: PendingVoiceAction;
  resolvedCustomerId?: string | null;
}> {
  const lower = userText.toLowerCase().trim();

  // Check for today's summary
  if (
    lower.includes("aaj") ||
    lower.includes("summary") ||
    lower.includes("آج") ||
    lower.includes("خلاصہ") ||
    lower.includes("closing")
  ) {
    const res = await executeMunshiToolCall("get_today_summary", {}, ctx);
    const d = res.toolResponse;
    return {
      reply: `آج کی نقد سیل ${d.cash_sales_formatted}، نیا ادھار ${d.udhaar_given_formatted} اور وصولی ${d.payments_received_formatted} ہے۔`,
    };
  }

  // Check for listing all customers
  if (
    lower.includes("sab gahak") ||
    lower.includes("saare gahak") ||
    lower.includes("list customer") ||
    lower.includes("سب گاہک") ||
    lower.includes("تمام گاہک") ||
    lower.includes("جو ہیں")
  ) {
    const res = await executeMunshiToolCall("list_customers", {}, ctx);
    const list =
      (res.toolResponse.customers as { name: string; balance_formatted: string }[]) ??
      [];
    if (list.length === 0) {
      return { reply: "ابھی کھاتے میں کوئی گاہک درج نہیں ہے۔" };
    }
    const summary = list
      .slice(0, 5)
      .map((c) => `${c.name} (${c.balance_formatted})`)
      .join("، ");
    return { reply: `کھاتے میں موجود گاہک یہ ہیں: ${summary}۔` };
  }

  // Check for top debtors
  if (
    lower.includes("zyada") ||
    lower.includes("top") ||
    lower.includes("زیادہ") ||
    lower.includes("کس کس") ||
    lower.includes("debtor")
  ) {
    const res = await executeMunshiToolCall("list_top_debtors", {}, ctx);
    const debtors = (res.toolResponse.debtors as { name: string; balance_formatted: string }[]) ?? [];
    if (debtors.length === 0) {
      return { reply: "اس وقت کسی گاہک کے ذمے ادھار باقی نہیں ہے۔" };
    }
    const topTwo = debtors
      .slice(0, 2)
      .map((d) => `${d.name} (${d.balance_formatted})`)
      .join(" اور ");
    return { reply: `سب سے زیادہ ادھار ${topTwo} کے ذمے ہے۔` };
  }

  // Extract first number if present
  const numMatch = userText.match(/\d+(?:\.\d+)?/);
  const amountNum = numMatch ? Number(numMatch[0]) : null;

  const isPayment =
    lower.includes("diya") ||
    lower.includes("diye") ||
    lower.includes("jama") ||
    lower.includes("wasool") ||
    lower.includes("kaat") ||
    lower.includes("paid") ||
    lower.includes("دیے") ||
    lower.includes("جمع") ||
    lower.includes("وصول") ||
    lower.includes("کاٹ");

  const isUdhaar =
    lower.includes("udhaar") ||
    lower.includes("udhar") ||
    lower.includes("likh") ||
    lower.includes("ادھار") ||
    lower.includes("لکھ");

  const isStock =
    lower.includes("stock") ||
    lower.includes("اسٹاک") ||
    lower.includes("maal") ||
    lower.includes("مال") ||
    lower.includes("kitna") ||
    lower.includes("کتنا");

  // Clean query tokens for fuzzy matching
  const cleanedQuery = userText
    .replace(/\d+(?:\.\d+)?/g, " ")
    .replace(
      /(udhaar|udhar|jama|wasool|wasooli|diye|diya|kaat|do|likh|stock|kitna|hai|balance|hisaab|hisab|rs|rupay|rupees|mein|ke|ka|ki|ne|اس|نے|دیے|ہیں|ادھار|لکھ|دو|جمع|وصولی|کاٹ|اسٹاک|کتنا|ہے|حساب|روپے)/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();

  if (isStock && cleanedQuery) {
    const stockRes = await executeMunshiToolCall("get_stock", { item: cleanedQuery }, ctx);
    const matches = (stockRes.toolResponse.matches as {
      id: string;
      name: string;
      stock_qty: number;
      unit: string;
      sell_price_formatted: string;
    }[]) ?? [];

    if (matches.length === 0) {
      return { reply: "یہ سامان اسٹاک لسٹ میں نہیں ملا، براہِ کرم نام دوبارہ بتائیں۔" };
    }
    if (matches.length > 1 && matches[0].name.toLowerCase() !== cleanedQuery.toLowerCase()) {
      const firstTwo = matches.slice(0, 2).map((m) => m.name).join(" یا ");
      if (amountNum && (lower.includes("aaya") || lower.includes("add") || lower.includes("آیا"))) {
        return { reply: `کون سے سامان کا اسٹاک شامل کروں: ${firstTwo}؟` };
      }
    }

    const item = matches[0];
    if (amountNum && (lower.includes("aaya") || lower.includes("add") || lower.includes("آیا"))) {
      const prop = await executeMunshiToolCall(
        "propose_stock_change",
        { item_id: item.id, mode: "add", qty: amountNum, note: "Voice stock add" },
        ctx
      );
      return {
        pendingAction: prop.pendingAction,
        reply: `${item.name} میں ${amountNum} ${item.unit} اسٹاک شامل کر دوں؟`,
      };
    }

    return {
      reply: `${item.name} کا موجودہ اسٹاک ${item.stock_qty} ${item.unit} ہے اور قیمت ${item.sell_price_formatted} ہے۔`,
    };
  }

  // Customer lookup (either from query or context follow-up like "اس نے 500 دیے ہیں")
  let customerId: string | null = null;
  let customerName = "";

  if (cleanedQuery.length >= 2) {
    const findRes = await executeMunshiToolCall("find_customer", { name: cleanedQuery }, ctx);
    const matches = (findRes.toolResponse.matches as { id: string; name: string; score: number }[]) ?? [];
    if (matches.length > 1 && matches[0].score - matches[1].score < 0.15) {
      return {
        reply: `ایک سے زیادہ گاہک ملے ہیں: ${matches[0].name} یا ${matches[1].name}؟`,
      };
    }
    if (matches.length >= 1) {
      customerId = matches[0].id;
      customerName = matches[0].name;
    }
  } else if (lastCustomerId) {
    const balRes = await executeMunshiToolCall("get_balance", { customer_id: lastCustomerId }, ctx);
    if (!balRes.toolResponse.error) {
      customerId = lastCustomerId;
      customerName = String(balRes.toolResponse.customer_name);
    }
  }

  if (customerId) {
    if (amountNum && (isPayment || isUdhaar)) {
      const toolName = isPayment ? "propose_payment" : "propose_udhaar";
      const prop = await executeMunshiToolCall(
        toolName,
        { customer_id: customerId, amount_rupees: amountNum },
        ctx
      );
      const formatted = String(prop.toolResponse.amount_formatted ?? `Rs ${amountNum}`);
      return {
        pendingAction: prop.pendingAction,
        resolvedCustomerId: customerId,
        reply: isPayment
          ? `${customerName} کے کھاتے سے ${formatted} وصولی کاٹ دوں؟`
          : `${customerName} کے کھاتے میں ${formatted} ادھار لکھ دوں؟`,
      };
    }

    const balRes = await executeMunshiToolCall("get_balance", { customer_id: customerId }, ctx);
    return {
      resolvedCustomerId: customerId,
      reply: `${customerName} کا موجودہ بیلنس ${balRes.toolResponse.balance_formatted} ہے۔`,
    };
  }

  return {
    reply: "سمجھ نہیں آیا، براہِ کرم گاہک یا سامان کا نام اور رقم واضح بتائیں۔",
  };
}
