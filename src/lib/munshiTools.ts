import { fuzzySearch } from "@/lib/fuzzy";
import { computeCustomerBalancePaisa, formatPkr } from "@/lib/money";
import {
  getOfflineDb,
  queueAuditLogEntry,
  queueLedgerAdd,
  queueLedgerVoid,
  queueStockAdjustment,
} from "@/lib/offline";
import type { ShopRole } from "@/types/munshi";

export type PendingVoiceAction =
  | {
      kind: "udhaar";
      customerId: string;
      customerName: string;
      amountPaisa: number;
      balanceBeforePaisa: number;
      balanceAfterPaisa: number;
      note: string | null;
      dueDate: string;
      exceedsThreshold: boolean;
    }
  | {
      kind: "payment";
      customerId: string;
      customerName: string;
      amountPaisa: number;
      balanceBeforePaisa: number;
      balanceAfterPaisa: number;
      note: string | null;
      exceedsThreshold: boolean;
    }
  | {
      kind: "stock_change";
      itemId: string;
      itemName: string;
      unit: string;
      mode: "add" | "set";
      qty: number;
      stockBefore: number;
      stockAfter: number;
      note: string | null;
      exceedsThreshold: boolean;
    };

export interface ExecutedVoiceUndoHandle {
  kind: "ledger" | "stock";
  entityId: string;
  shopId: string;
  itemPreviousQty?: number;
  summaryText: string;
}

export interface ToolExecutionContext {
  shopId: string;
  role: ShopRole;
  highAmountThresholdPaisa: number;
}

export interface ToolExecutionResult {
  toolResponse: Record<string, unknown>;
  pendingAction?: PendingVoiceAction;
}

/**
 * Executes a single Gemini function call locally against Dexie.
 * Privacy guarantee: never returns customer phone numbers or full ledger dumps.
 */
export async function executeMunshiToolCall(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<ToolExecutionResult> {
  const db = getOfflineDb();

  if (name === "find_customer") {
    const query = String(args.name ?? "").trim();
    const englishVariant = String(args.english_name ?? "").trim();
    const allCustomers = await db.customers
      .where("shop_id")
      .equals(ctx.shopId)
      .filter((c) => !c.is_archived)
      .toArray();

    const queries = [query, englishVariant].filter(Boolean);
    const matches = fuzzySearch(allCustomers, queries, (c) => [c.name], {
      threshold: 0.38,
      limit: 5,
    });

    return {
      toolResponse: {
        query,
        matches: matches.map((m) => ({
          id: m.item.id,
          name: m.item.name,
          credit_limit_paisa: m.item.credit_limit_paisa,
          credit_limit_formatted: formatPkr(m.item.credit_limit_paisa),
          score: Number(m.score.toFixed(2)),
        })),
      },
    };
  }

  if (name === "list_customers") {
    const [customers, entries] = await Promise.all([
      db.customers
        .where("shop_id")
        .equals(ctx.shopId)
        .filter((c) => !c.is_archived)
        .toArray(),
      db.ledgerEntries
        .where("shop_id")
        .equals(ctx.shopId)
        .filter((e) => !e.is_voided)
        .toArray(),
    ]);

    const balances = new Map<string, number>();
    for (const e of entries) {
      const prev = balances.get(e.customer_id) ?? 0;
      balances.set(
        e.customer_id,
        prev + (e.entry_type === "udhaar" ? e.amount_paisa : -e.amount_paisa)
      );
    }

    const list = customers
      .map((c) => {
        const balancePaisa = balances.get(c.id) ?? 0;
        return {
          id: c.id,
          name: c.name,
          balance_paisa: balancePaisa,
          balance_formatted: formatPkr(balancePaisa),
        };
      })
      .sort((a, b) => b.balance_paisa - a.balance_paisa);

    return {
      toolResponse: {
        total_customers: list.length,
        customers: list,
      },
    };
  }

  if (name === "get_balance") {
    const customerId = String(args.customer_id ?? "").trim();
    const customer = await db.customers.get(customerId);
    if (!customer || customer.shop_id !== ctx.shopId) {
      return { toolResponse: { error: "Customer not found." } };
    }
    const entries = await db.ledgerEntries
      .where("customer_id")
      .equals(customerId)
      .filter((e) => e.shop_id === ctx.shopId)
      .toArray();
    const balancePaisa = computeCustomerBalancePaisa(entries);
    return {
      toolResponse: {
        customer_id: customer.id,
        customer_name: customer.name,
        balance_paisa: balancePaisa,
        balance_formatted: formatPkr(balancePaisa),
        credit_limit_formatted: formatPkr(customer.credit_limit_paisa),
        is_over_limit:
          customer.credit_limit_paisa > 0 && balancePaisa > customer.credit_limit_paisa,
      },
    };
  }

  if (name === "get_history") {
    const customerId = String(args.customer_id ?? "").trim();
    const limit = Math.min(10, Math.max(1, Number(args.limit ?? 5) || 5));
    const customer = await db.customers.get(customerId);
    if (!customer || customer.shop_id !== ctx.shopId) {
      return { toolResponse: { error: "Customer not found." } };
    }
    const entries = await db.ledgerEntries
      .where("customer_id")
      .equals(customerId)
      .filter((e) => e.shop_id === ctx.shopId && !e.is_voided)
      .toArray();
    entries.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return {
      toolResponse: {
        customer_id: customer.id,
        customer_name: customer.name,
        entries: entries.slice(0, limit).map((e) => ({
          id: e.id,
          entry_type: e.entry_type,
          amount_paisa: e.amount_paisa,
          amount_formatted: formatPkr(e.amount_paisa),
          note: e.note,
          date: e.created_at.slice(0, 10),
        })),
      },
    };
  }

  if (name === "get_stock") {
    const query = String(args.item ?? "").trim();
    const englishVariant = String(args.english_name ?? "").trim();
    const items = await db.items
      .where("shop_id")
      .equals(ctx.shopId)
      .filter((i) => i.is_active)
      .toArray();

    const matches = fuzzySearch(
      items,
      [query, englishVariant].filter(Boolean),
      (i) => [i.name, i.name_urdu, i.category],
      { threshold: 0.38, limit: 5 }
    );

    return {
      toolResponse: {
        query,
        matches: matches.map((m) => ({
          id: m.item.id,
          name: m.item.name,
          name_urdu: m.item.name_urdu,
          unit: m.item.unit,
          stock_qty: m.item.stock_qty,
          reorder_level: m.item.reorder_level,
          is_low_stock: m.item.stock_qty <= m.item.reorder_level,
          sell_price_formatted: formatPkr(m.item.sell_price_paisa),
        })),
      },
    };
  }

  if (name === "get_today_summary") {
    const today = new Date().toISOString().slice(0, 10);
    const [sales, ledger, expenses, items] = await Promise.all([
      db.sales
        .where("shop_id")
        .equals(ctx.shopId)
        .filter((s) => !s.is_voided && s.created_at.slice(0, 10) === today)
        .toArray(),
      db.ledgerEntries
        .where("shop_id")
        .equals(ctx.shopId)
        .filter((e) => !e.is_voided && e.created_at.slice(0, 10) === today)
        .toArray(),
      db.expenses
        .where("shop_id")
        .equals(ctx.shopId)
        .filter((e) => e.expense_date === today)
        .toArray(),
      db.items
        .where("shop_id")
        .equals(ctx.shopId)
        .filter((i) => i.is_active)
        .toArray(),
    ]);

    const cashSalesPaisa = sales.reduce((s, x) => s + x.paid_paisa, 0);
    const udhaarGivenPaisa = ledger
      .filter((e) => e.entry_type === "udhaar")
      .reduce((s, x) => s + x.amount_paisa, 0);
    const paymentsReceivedPaisa = ledger
      .filter((e) => e.entry_type === "payment")
      .reduce((s, x) => s + x.amount_paisa, 0);
    const expensesPaisa = expenses.reduce((s, x) => s + x.amount_paisa, 0);
    const lowStockCount = items.filter((i) => i.stock_qty <= i.reorder_level).length;

    return {
      toolResponse: {
        date: today,
        cash_sales_formatted: formatPkr(cashSalesPaisa),
        udhaar_given_formatted: formatPkr(udhaarGivenPaisa),
        payments_received_formatted: formatPkr(paymentsReceivedPaisa),
        expenses_formatted: formatPkr(expensesPaisa),
        low_stock_count: lowStockCount,
      },
    };
  }

  if (name === "list_top_debtors") {
    const [customers, entries] = await Promise.all([
      db.customers
        .where("shop_id")
        .equals(ctx.shopId)
        .filter((c) => !c.is_archived)
        .toArray(),
      db.ledgerEntries
        .where("shop_id")
        .equals(ctx.shopId)
        .filter((e) => !e.is_voided)
        .toArray(),
    ]);

    const balances = new Map<string, number>();
    for (const e of entries) {
      const prev = balances.get(e.customer_id) ?? 0;
      balances.set(
        e.customer_id,
        prev + (e.entry_type === "udhaar" ? e.amount_paisa : -e.amount_paisa)
      );
    }

    const debtors = customers
      .map((c) => ({
        id: c.id,
        name: c.name,
        balance_paisa: balances.get(c.id) ?? 0,
      }))
      .filter((d) => d.balance_paisa > 0)
      .sort((a, b) => b.balance_paisa - a.balance_paisa)
      .slice(0, 5)
      .map((d) => ({
        id: d.id,
        name: d.name,
        balance_paisa: d.balance_paisa,
        balance_formatted: formatPkr(d.balance_paisa),
      }));

    return { toolResponse: { debtors } };
  }

  // Write tools: NEVER write directly — create PENDING ACTION only!
  if (name === "propose_udhaar" || name === "propose_payment") {
    const customerId = String(args.customer_id ?? "").trim();
    const amountRupees = Number(args.amount_rupees ?? 0);
    const note = args.note ? String(args.note).trim() : null;

    if (!Number.isFinite(amountRupees) || amountRupees <= 0) {
      return { toolResponse: { error: "Amount must be a positive number in rupees." } };
    }

    const customer = await db.customers.get(customerId);
    if (!customer || customer.shop_id !== ctx.shopId) {
      return { toolResponse: { error: "Customer not found. Call find_customer first." } };
    }

    const entries = await db.ledgerEntries
      .where("customer_id")
      .equals(customerId)
      .filter((e) => e.shop_id === ctx.shopId)
      .toArray();

    const balanceBeforePaisa = computeCustomerBalancePaisa(entries);
    const amountPaisa = Math.round(amountRupees * 100);
    const balanceAfterPaisa =
      name === "propose_udhaar"
        ? balanceBeforePaisa + amountPaisa
        : balanceBeforePaisa - amountPaisa;

    const dueDays = Math.max(1, Number(args.due_days ?? customer.due_days ?? 15));
    const due = new Date();
    due.setDate(due.getDate() + dueDays);
    const dueDate = due.toISOString().slice(0, 10);

    const pendingAction: PendingVoiceAction =
      name === "propose_udhaar"
        ? {
            kind: "udhaar",
            customerId: customer.id,
            customerName: customer.name,
            amountPaisa,
            balanceBeforePaisa,
            balanceAfterPaisa,
            note,
            dueDate,
            exceedsThreshold: amountPaisa > ctx.highAmountThresholdPaisa,
          }
        : {
            kind: "payment",
            customerId: customer.id,
            customerName: customer.name,
            amountPaisa,
            balanceBeforePaisa,
            balanceAfterPaisa,
            note,
            exceedsThreshold: amountPaisa > ctx.highAmountThresholdPaisa,
          };

    return {
      pendingAction,
      toolResponse: {
        status: "pending_confirmation",
        action: pendingAction.kind,
        customer_name: customer.name,
        amount_formatted: formatPkr(amountPaisa),
        balance_before_formatted: formatPkr(balanceBeforePaisa),
        balance_after_formatted: formatPkr(balanceAfterPaisa),
        exceeds_threshold: pendingAction.exceedsThreshold,
      },
    };
  }

  if (name === "propose_stock_change") {
    const itemId = String(args.item_id ?? "").trim();
    const mode = args.mode === "set" ? "set" : "add";
    const qty = Number(args.qty ?? 0);
    const note = args.note ? String(args.note).trim() : null;

    if (!Number.isFinite(qty) || qty < 0 || (mode === "add" && qty === 0)) {
      return { toolResponse: { error: "Invalid quantity." } };
    }

    const item = await db.items.get(itemId);
    if (!item || item.shop_id !== ctx.shopId) {
      return { toolResponse: { error: "Item not found. Call get_stock first." } };
    }

    const stockBefore = item.stock_qty;
    const stockAfter =
      mode === "add"
        ? Number(Math.max(0, stockBefore + qty).toFixed(3))
        : Number(Math.max(0, qty).toFixed(3));

    const pendingAction: PendingVoiceAction = {
      kind: "stock_change",
      itemId: item.id,
      itemName: item.name,
      unit: item.unit,
      mode,
      qty,
      stockBefore,
      stockAfter,
      note,
      exceedsThreshold: false,
    };

    return {
      pendingAction,
      toolResponse: {
        status: "pending_confirmation",
        action: "stock_change",
        item_name: item.name,
        unit: item.unit,
        stock_before: stockBefore,
        stock_after: stockAfter,
      },
    };
  }

  return { toolResponse: { error: `Unknown tool: ${name}` } };
}

export async function confirmPendingVoiceAction(params: {
  action: PendingVoiceAction;
  shopId: string;
  userId: string | null;
  actorName: string;
}): Promise<ExecutedVoiceUndoHandle> {
  const { action, shopId, userId, actorName } = params;

  if (action.kind === "udhaar" || action.kind === "payment") {
    const entry = await queueLedgerAdd({
      shopId,
      customerId: action.customerId,
      userId,
      actorName,
      entryType: action.kind,
      amountPaisa: action.amountPaisa,
      note: action.note ?? `Voice assistant (${action.kind})`,
      dueDate: action.kind === "udhaar" ? action.dueDate : null,
    });

    await queueAuditLogEntry({
      shopId,
      actorUserId: userId,
      actorName,
      action: `voice_confirm_${action.kind}`,
      entityType: "ledger_entry",
      entityId: entry.id,
      beforeData: { balance_paisa: action.balanceBeforePaisa },
      afterData: {
        balance_paisa: action.balanceAfterPaisa,
        amount_paisa: action.amountPaisa,
      },
      reason: action.note ?? "Confirmed via Munshi voice assistant",
    });

    return {
      kind: "ledger",
      entityId: entry.id,
      shopId,
      summaryText: `${action.customerName} — ${formatPkr(action.amountPaisa)}`,
    };
  }

  const { movement } = await queueStockAdjustment({
    shopId,
    itemId: action.itemId,
    userId,
    actorName,
    mode: action.mode,
    qtyValue: action.qty,
    note: action.note ?? "Voice stock update",
  });

  await queueAuditLogEntry({
    shopId,
    actorUserId: userId,
    actorName,
    action: "voice_confirm_stock",
    entityType: "item",
    entityId: action.itemId,
    beforeData: { stock_qty: action.stockBefore },
    afterData: { stock_qty: action.stockAfter, movement_id: movement.id },
    reason: action.note ?? "Confirmed via Munshi voice assistant",
  });

  return {
    kind: "stock",
    entityId: action.itemId,
    shopId,
    itemPreviousQty: action.stockBefore,
    summaryText: `${action.itemName}: ${action.stockBefore} → ${action.stockAfter} ${action.unit}`,
  };
}

export async function undoExecutedVoiceAction(params: {
  handle: ExecutedVoiceUndoHandle;
  userId: string | null;
  actorName: string;
}): Promise<void> {
  const { handle, userId, actorName } = params;

  if (handle.kind === "ledger") {
    await queueLedgerVoid({
      entryId: handle.entityId,
      reason: "Voice assistant immediate undo",
      userId,
      actorName,
    });
    return;
  }

  if (handle.kind === "stock" && handle.itemPreviousQty !== undefined) {
    await queueStockAdjustment({
      shopId: handle.shopId,
      itemId: handle.entityId,
      userId,
      actorName,
      mode: "set",
      qtyValue: handle.itemPreviousQty,
      note: "Voice assistant undo",
    });

    await queueAuditLogEntry({
      shopId: handle.shopId,
      actorUserId: userId,
      actorName,
      action: "voice_undo_stock",
      entityType: "item",
      entityId: handle.entityId,
      afterData: { restored_stock_qty: handle.itemPreviousQty },
      reason: "Voice assistant immediate undo",
    });
  }
}
