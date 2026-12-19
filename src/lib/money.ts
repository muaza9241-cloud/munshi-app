import type { AuditLogEntry, Customer, CustomerSummary, LedgerEntry } from "@/types/munshi";

/**
 * 1 Pakistani Rupee = 100 paisa.
 * All money in Munshi is stored and summed as integer paisa to prevent floating-point drift.
 */
export const PAISA_PER_RUPEE = 100;

/**
 * Converts a user-entered PKR string (e.g. "1,250", "1250", "99.50") to integer paisa.
 * Returns null if invalid or <= 0 when allowZero is false.
 */
export function parsePkrToPaisa(
  rawInput: string | number,
  options: { allowZero?: boolean } = {}
): number | null {
  const { allowZero = false } = options;
  const cleaned = String(rawInput)
    .replace(/rs\.?/gi, "")
    .replace(/pkr/gi, "")
    .replace(/[,\s]/g, "")
    .trim();

  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }

  const [wholePart, fracPart = ""] = cleaned.split(".");
  const whole = Number.parseInt(wholePart, 10);
  const frac = Number.parseInt(fracPart.padEnd(2, "0"), 10);

  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) {
    return null;
  }

  const paisa = whole * PAISA_PER_RUPEE + frac;
  if (!Number.isSafeInteger(paisa)) {
    return null;
  }

  if (allowZero ? paisa < 0 : paisa <= 0) {
    return null;
  }

  return paisa;
}

/**
 * Formats integer paisa as Pakistani Rupees, e.g. 125000 -> "Rs 1,250".
 * Shows 2 decimal places only when paisa has non-zero remainder.
 */
export function formatPkr(
  paisa: number,
  options: { withSign?: boolean; abs?: boolean } = {}
): string {
  const safePaisa = Number.isFinite(paisa) ? Math.round(paisa) : 0;
  const { withSign = false, abs = false } = options;

  const isNegative = !abs && safePaisa < 0;
  const absolutePaisa = Math.abs(safePaisa);
  const rupees = Math.floor(absolutePaisa / PAISA_PER_RUPEE);
  const remainderPaisa = absolutePaisa % PAISA_PER_RUPEE;

  const formattedRupees = rupees.toLocaleString("en-US");
  const amountText =
    remainderPaisa === 0
      ? formattedRupees
      : `${formattedRupees}.${String(remainderPaisa).padStart(2, "0")}`;

  const prefix = isNegative ? "-Rs " : withSign && safePaisa > 0 ? "+Rs " : "Rs ";
  return `${prefix}${amountText}`;
}

/**
 * Computes a customer's current receivable balance strictly from non-voided ledger_entries.
 * Positive balance = customer owes the shop (udhaar).
 * Negative balance = customer has advance credit with the shop.
 */
export function computeCustomerBalancePaisa(
  entries: Pick<LedgerEntry, "entry_type" | "amount_paisa" | "is_voided">[]
): number {
  let balancePaisa = 0;

  for (const entry of entries) {
    if (entry.is_voided) continue;
    const amt = Math.round(entry.amount_paisa);
    if (entry.entry_type === "udhaar") {
      balancePaisa += amt;
    } else if (entry.entry_type === "payment") {
      balancePaisa -= amt;
    }
  }

  return balancePaisa;
}

/**
 * Calculates calendar day difference between two ISO dates (YYYY-MM-DD).
 */
export function diffDaysFromToday(dueDateIso: string, todayIso?: string): number {
  const todayStr = todayIso ?? new Date().toISOString().slice(0, 10);
  const dueMs = Date.parse(`${dueDateIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(todayMs)) return 0;
  return Math.floor((todayMs - dueMs) / (1000 * 60 * 60 * 24));
}

/**
 * Computes full customer ledger summary including overdue & credit limit flags.
 * Overdue is only flagged when current balance > 0 and an active udhaar entry's due_date has passed.
 */
export function computeCustomerSummary(
  customer: Customer,
  customerEntries: LedgerEntry[],
  todayIso?: string
): CustomerSummary {
  let totalUdhaarPaisa = 0;
  let totalPaidPaisa = 0;
  let lastActivityAt: string | null = null;
  let earliestDueDate: string | null = null;

  const activeEntries = customerEntries.filter((e) => !e.is_voided);

  for (const entry of activeEntries) {
    const amt = Math.round(entry.amount_paisa);
    if (entry.entry_type === "udhaar") {
      totalUdhaarPaisa += amt;
      if (entry.due_date && (!earliestDueDate || entry.due_date < earliestDueDate)) {
        earliestDueDate = entry.due_date;
      }
    } else {
      totalPaidPaisa += amt;
    }

    if (!lastActivityAt || entry.created_at > lastActivityAt) {
      lastActivityAt = entry.created_at;
    }
  }

  const balancePaisa = totalUdhaarPaisa - totalPaidPaisa;
  const isOverLimit =
    customer.credit_limit_paisa > 0 && balancePaisa > customer.credit_limit_paisa;

  // Estimate overdue based on oldest unpaid udhaar entries (FIFO) vs due_date
  let isOverdue = false;
  let overdueDays = 0;
  let overdueAnchorDueDate: string | null = null;

  if (balancePaisa > 0) {
    const udhaarChronological = activeEntries
      .filter((e) => e.entry_type === "udhaar")
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    let paymentsRemaining = totalPaidPaisa;
    for (const udhaar of udhaarChronological) {
      if (paymentsRemaining >= udhaar.amount_paisa) {
        paymentsRemaining -= udhaar.amount_paisa;
        continue;
      }
      // This udhaar entry still has an unpaid portion
      if (udhaar.due_date) {
        overdueAnchorDueDate = udhaar.due_date;
        const daysPast = diffDaysFromToday(udhaar.due_date, todayIso);
        if (daysPast > 0) {
          isOverdue = true;
          overdueDays = daysPast;
        }
      }
      break;
    }
  }

  return {
    customer,
    balancePaisa,
    totalUdhaarPaisa,
    totalPaidPaisa,
    isOverLimit,
    isOverdue,
    overdueDays,
    earliestDueDate: overdueAnchorDueDate ?? earliestDueDate,
    lastActivityAt,
  };
}

/**
 * Builds an immutable void patch + audit log payload.
 * Never overwrites entry amount or type; preserves full history.
 */
export function buildVoidPayload(params: {
  entry: LedgerEntry;
  reason: string;
  actorUserId: string | null;
  auditId: string;
  nowIso?: string;
}): {
  voidedEntry: LedgerEntry;
  auditEntry: AuditLogEntry;
} {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const trimmedReason = params.reason.trim();
  if (!trimmedReason) {
    throw new Error("Void reason is required.");
  }
  if (params.entry.is_voided) {
    throw new Error("Entry is already voided.");
  }

  const voidedEntry: LedgerEntry = {
    ...params.entry,
    is_voided: true,
    voided_at: nowIso,
    voided_by: params.actorUserId,
    void_reason: trimmedReason,
  };

  const auditEntry: AuditLogEntry = {
    id: params.auditId,
    shop_id: params.entry.shop_id,
    actor_user_id: params.actorUserId,
    action: "void_ledger_entry",
    entity_type: "ledger_entry",
    entity_id: params.entry.id,
    before_data: {
      entry_type: params.entry.entry_type,
      amount_paisa: params.entry.amount_paisa,
      is_voided: false,
    },
    after_data: {
      is_voided: true,
      void_reason: trimmedReason,
      voided_at: nowIso,
    },
    reason: trimmedReason,
    created_at: nowIso,
  };

  return { voidedEntry, auditEntry };
}

/**
 * Normalizes Pakistani mobile numbers into international digits for WhatsApp wa.me links.
 * Examples: "0300-1234567" -> "923001234567", "+92 300 1234567" -> "923001234567"
 */
export function normalizePakistaniPhoneForWa(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("92") && digits.length >= 12) {
    return digits;
  }
  if (digits.startsWith("03") && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith("3") && digits.length === 10) {
    return `92${digits}`;
  }
  return digits.length >= 10 ? digits : null;
}
