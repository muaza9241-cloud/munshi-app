import Dexie, { type Table } from "dexie";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AuditLogEntry,
  Customer,
  Expense,
  ExpenseCategory,
  Item,
  ItemUnit,
  Language,
  LedgerEntry,
  LedgerEntryType,
  PendingAction,
  Purchase,
  PurchaseLine,
  Sale,
  SaleLine,
  Shop,
  ShopMember,
  ShopRole,
  StockMovement,
  StockMovementType,
  Supplier,
  SupplierLedgerEntry,
} from "@/types/munshi";
import { buildVoidPayload } from "@/lib/money";

export class MunshiOfflineDB extends Dexie {
  shops!: Table<Shop, string>;
  shopMembers!: Table<ShopMember, string>;
  customers!: Table<Customer, string>;
  ledgerEntries!: Table<LedgerEntry, string>;
  items!: Table<Item, string>;
  stockMovements!: Table<StockMovement, string>;
  sales!: Table<Sale, string>;
  saleLines!: Table<SaleLine, string>;
  suppliers!: Table<Supplier, string>;
  purchases!: Table<Purchase, string>;
  purchaseLines!: Table<PurchaseLine, string>;
  supplierLedger!: Table<SupplierLedgerEntry, string>;
  expenses!: Table<Expense, string>;
  auditLog!: Table<AuditLogEntry, string>;
  pendingActions!: Table<PendingAction, string>;

  constructor() {
    super("munshi_offline_db");
    this.version(1).stores({
      shops: "id, owner_user_id",
      customers: "id, shop_id, name, is_archived, updated_at",
      ledgerEntries: "id, shop_id, customer_id, created_at, is_voided, due_date",
      auditLog: "id, shop_id, entity_id, created_at",
      pendingActions: "id, shop_id, status, created_at, client_mutation_id",
    });

    this.version(2).stores({
      shops: "id, owner_user_id",
      shopMembers: "id, shop_id, user_id, role",
      customers: "id, shop_id, name, is_archived, updated_at",
      ledgerEntries: "id, shop_id, customer_id, created_at, is_voided, due_date",
      items: "id, shop_id, name, barcode, category, is_active",
      stockMovements: "id, shop_id, item_id, created_at",
      sales: "id, shop_id, customer_id, payment_mode, created_at",
      saleLines: "id, shop_id, sale_id, item_id",
      suppliers: "id, shop_id, name",
      purchases: "id, shop_id, supplier_id, created_at",
      purchaseLines: "id, shop_id, purchase_id, item_id",
      supplierLedger: "id, shop_id, supplier_id, created_at",
      expenses: "id, shop_id, expense_date, category, created_at",
      auditLog: "id, shop_id, entity_id, created_at",
      pendingActions: "id, shop_id, status, created_at, client_mutation_id",
    });
  }
}

let dbInstance: MunshiOfflineDB | null = null;

export function getOfflineDb(): MunshiOfflineDB {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser.");
  }
  if (!dbInstance) {
    dbInstance = new MunshiOfflineDB();
  }
  return dbInstance;
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ---------------------------------------------------------------------------
// Customer & Ledger Queue Helpers (Phase 1 + Actor Attribution)
// ---------------------------------------------------------------------------

export async function queueCustomerCreate(params: {
  shopId: string;
  userId: string | null;
  name: string;
  phone?: string | null;
  whatsappPhone?: string | null;
  address?: string | null;
  creditLimitPaisa: number;
  dueDays: number;
  notes?: string | null;
}): Promise<Customer> {
  const db = getOfflineDb();
  const now = new Date().toISOString();
  const id = generateId();
  const mutationId = generateId();

  const customer: Customer = {
    id,
    shop_id: params.shopId,
    name: params.name.trim(),
    phone: params.phone?.trim() || null,
    whatsapp_phone: params.whatsappPhone?.trim() || params.phone?.trim() || null,
    address: params.address?.trim() || null,
    credit_limit_paisa: Math.max(0, Math.round(params.creditLimitPaisa)),
    due_days: Math.max(1, Math.round(params.dueDays)),
    notes: params.notes?.trim() || null,
    is_archived: false,
    client_mutation_id: mutationId,
    created_by: params.userId,
    created_at: now,
    updated_at: now,
  };

  const pendingAction: PendingAction = {
    id: generateId(),
    shop_id: params.shopId,
    user_id: params.userId,
    action_type: "create_customer",
    payload: customer as unknown as Record<string, unknown>,
    status: "pending",
    error_message: null,
    client_mutation_id: mutationId,
    created_at: now,
    processed_at: null,
  };

  await db.transaction("rw", db.customers, db.pendingActions, async () => {
    await db.customers.put(customer);
    await db.pendingActions.put(pendingAction);
  });

  return customer;
}

/**
 * Updates a customer's optional credit limit locally and queues an offline sync mutation.
 */
export async function queueCustomerCreditLimitUpdate(params: {
  customerId: string;
  userId: string | null;
  creditLimitPaisa: number;
}): Promise<Customer> {
  const db = getOfflineDb();
  const existing = await db.customers.get(params.customerId);
  if (!existing) {
    throw new Error("Customer not found.");
  }

  const now = new Date().toISOString();
  const updated: Customer = {
    ...existing,
    credit_limit_paisa: Math.max(0, Math.round(params.creditLimitPaisa)),
    updated_at: now,
  };

  await db.transaction("rw", db.customers, db.pendingActions, async () => {
    await db.customers.put(updated);
    await db.pendingActions.put({
      id: generateId(),
      shop_id: existing.shop_id,
      user_id: params.userId,
      action_type: "update_customer",
      payload: {
        id: existing.id,
        credit_limit_paisa: updated.credit_limit_paisa,
        updated_at: now,
      },
      status: "pending",
      error_message: null,
      client_mutation_id: generateId(),
      created_at: now,
      processed_at: null,
    });
  });

  return updated;
}

export async function queueLedgerAdd(params: {
  shopId: string;
  customerId: string;
  userId: string | null;
  actorName?: string | null;
  entryType: LedgerEntryType;
  amountPaisa: number;
  note?: string | null;
  dueDate?: string | null;
  referenceSaleId?: string | null;
}): Promise<LedgerEntry> {
  const db = getOfflineDb();
  const roundedPaisa = Math.round(params.amountPaisa);
  if (roundedPaisa <= 0) {
    throw new Error("Amount must be greater than 0 paisa.");
  }

  const now = new Date().toISOString();
  const id = generateId();
  const mutationId = generateId();

  const entry: LedgerEntry = {
    id,
    shop_id: params.shopId,
    customer_id: params.customerId,
    entry_type: params.entryType,
    amount_paisa: roundedPaisa,
    note: params.note?.trim() || null,
    due_date: params.entryType === "udhaar" ? params.dueDate || null : null,
    reference_sale_id: params.referenceSaleId ?? null,
    is_voided: false,
    voided_at: null,
    voided_by: null,
    void_reason: null,
    client_mutation_id: mutationId,
    created_by: params.userId,
    created_by_name: params.actorName ?? null,
    created_at: now,
  };

  const pendingAction: PendingAction = {
    id: generateId(),
    shop_id: params.shopId,
    user_id: params.userId,
    action_type: "add_ledger_entry",
    payload: entry as unknown as Record<string, unknown>,
    status: "pending",
    error_message: null,
    client_mutation_id: mutationId,
    created_at: now,
    processed_at: null,
  };

  await db.transaction("rw", db.ledgerEntries, db.pendingActions, async () => {
    await db.ledgerEntries.put(entry);
    await db.pendingActions.put(pendingAction);
  });

  return entry;
}

export async function queueLedgerVoid(params: {
  entryId: string;
  reason: string;
  userId: string | null;
  actorName?: string | null;
}): Promise<{ voidedEntry: LedgerEntry; auditEntry: AuditLogEntry }> {
  const db = getOfflineDb();
  const existing = await db.ledgerEntries.get(params.entryId);
  if (!existing) {
    throw new Error("Ledger entry not found.");
  }

  const { voidedEntry, auditEntry } = buildVoidPayload({
    entry: existing,
    reason: params.reason,
    actorUserId: params.userId,
    auditId: generateId(),
  });
  auditEntry.actor_name = params.actorName ?? null;

  const mutationId = generateId();
  const pendingAction: PendingAction = {
    id: generateId(),
    shop_id: existing.shop_id,
    user_id: params.userId,
    action_type: "void_ledger_entry",
    payload: {
      entry_id: existing.id,
      voided_at: voidedEntry.voided_at,
      voided_by: voidedEntry.voided_by,
      void_reason: voidedEntry.void_reason,
      audit_entry: auditEntry,
    },
    status: "pending",
    error_message: null,
    client_mutation_id: mutationId,
    created_at: voidedEntry.voided_at ?? new Date().toISOString(),
    processed_at: null,
  };

  await db.transaction(
    "rw",
    db.ledgerEntries,
    db.auditLog,
    db.pendingActions,
    async () => {
      await db.ledgerEntries.put(voidedEntry);
      await db.auditLog.put(auditEntry);
      await db.pendingActions.put(pendingAction);
    }
  );

  return { voidedEntry, auditEntry };
}

// ---------------------------------------------------------------------------
// Phase 2: Stock / Items Queue Helpers
// ---------------------------------------------------------------------------

export async function queueItemUpsert(params: {
  shopId: string;
  userId: string | null;
  actorName: string;
  existingId?: string;
  name: string;
  nameUrdu?: string | null;
  barcode?: string | null;
  unit: ItemUnit;
  buyPricePaisa: number;
  sellPricePaisa: number;
  stockQty: number;
  reorderLevel: number;
  category: string;
}): Promise<Item> {
  const db = getOfflineDb();
  const now = new Date().toISOString();
  const existing = params.existingId ? await db.items.get(params.existingId) : undefined;
  const id = existing?.id ?? generateId();
  const mutationId = generateId();

  const item: Item = {
    id,
    shop_id: params.shopId,
    name: params.name.trim(),
    name_urdu: params.nameUrdu?.trim() || null,
    barcode: params.barcode?.trim() || null,
    unit: params.unit,
    buy_price_paisa: Math.max(0, Math.round(params.buyPricePaisa)),
    sell_price_paisa: Math.max(0, Math.round(params.sellPricePaisa)),
    stock_qty: Number(params.stockQty) || 0,
    reorder_level: Math.max(0, Number(params.reorderLevel) || 0),
    category: params.category.trim() || "General",
    is_active: true,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };

  const pendingAction: PendingAction = {
    id: generateId(),
    shop_id: params.shopId,
    user_id: params.userId,
    action_type: "upsert_item",
    payload: item as unknown as Record<string, unknown>,
    status: "pending",
    error_message: null,
    client_mutation_id: mutationId,
    created_at: now,
    processed_at: null,
  };

  await db.transaction("rw", db.items, db.stockMovements, db.pendingActions, async () => {
    await db.items.put(item);
    if (!existing && item.stock_qty > 0) {
      await db.stockMovements.put({
        id: generateId(),
        shop_id: params.shopId,
        item_id: item.id,
        movement_type: "in",
        qty_delta: item.stock_qty,
        unit_cost_paisa: item.buy_price_paisa,
        note: "Initial stock",
        reference_type: "opening",
        reference_id: null,
        created_by: params.userId,
        created_by_name: params.actorName,
        created_at: now,
      });
    }
    await db.pendingActions.put(pendingAction);
  });

  return item;
}

export async function queueStockAdjustment(params: {
  shopId: string;
  itemId: string;
  userId: string | null;
  actorName: string;
  mode: "add" | "set";
  qtyValue: number;
  note?: string | null;
}): Promise<{ item: Item; movement: StockMovement }> {
  const db = getOfflineDb();
  const item = await db.items.get(params.itemId);
  if (!item) throw new Error("Item not found.");

  const now = new Date().toISOString();
  const nextQty =
    params.mode === "add"
      ? Number((item.stock_qty + params.qtyValue).toFixed(3))
      : Number(Math.max(0, params.qtyValue).toFixed(3));
  const delta = Number((nextQty - item.stock_qty).toFixed(3));

  const movementType: StockMovementType = params.mode === "add" && delta >= 0 ? "in" : "adjustment";

  const updatedItem: Item = {
    ...item,
    stock_qty: nextQty,
    updated_at: now,
  };

  const movement: StockMovement = {
    id: generateId(),
    shop_id: params.shopId,
    item_id: item.id,
    movement_type: movementType,
    qty_delta: delta,
    unit_cost_paisa: item.buy_price_paisa,
    note: params.note?.trim() || (params.mode === "add" ? "Stock added" : "Stock adjusted"),
    reference_type: "manual",
    reference_id: null,
    created_by: params.userId,
    created_by_name: params.actorName,
    created_at: now,
  };

  const pendingAction: PendingAction = {
    id: generateId(),
    shop_id: params.shopId,
    user_id: params.userId,
    action_type: "adjust_stock",
    payload: { item: updatedItem, movement },
    status: "pending",
    error_message: null,
    client_mutation_id: generateId(),
    created_at: now,
    processed_at: null,
  };

  await db.transaction("rw", db.items, db.stockMovements, db.pendingActions, async () => {
    await db.items.put(updatedItem);
    await db.stockMovements.put(movement);
    await db.pendingActions.put(pendingAction);
  });

  return { item: updatedItem, movement };
}

// ---------------------------------------------------------------------------
// Phase 2: POS Sale Helper (Updates Stock + Creates Sale + Optional Udhaar)
// ---------------------------------------------------------------------------

export interface CartSaleLineInput {
  item: Item;
  qty: number;
}

export async function queueSaleRecord(params: {
  shopId: string;
  userId: string | null;
  actorName: string;
  lines: CartSaleLineInput[];
  discountPaisa: number;
  paymentMode: "cash" | "udhaar";
  customer?: Customer | null;
  note?: string | null;
}): Promise<{ sale: Sale; saleLines: SaleLine[] }> {
  if (params.lines.length === 0) {
    throw new Error("Cart is empty.");
  }
  if (params.paymentMode === "udhaar" && !params.customer) {
    throw new Error("Customer is required for udhaar sale.");
  }

  const db = getOfflineDb();
  const now = new Date().toISOString();
  const saleId = generateId();

  let subtotalPaisa = 0;
  const saleLines: SaleLine[] = params.lines.map(({ item, qty }) => {
    const cleanQty = Math.max(0.001, Number(qty));
    const lineTotal = Math.round(item.sell_price_paisa * cleanQty);
    subtotalPaisa += lineTotal;
    return {
      id: generateId(),
      shop_id: params.shopId,
      sale_id: saleId,
      item_id: item.id,
      item_name: item.name,
      qty: cleanQty,
      unit_price_paisa: item.sell_price_paisa,
      unit_cost_paisa: item.buy_price_paisa,
      line_total_paisa: lineTotal,
      created_at: now,
    };
  });

  const discountPaisa = Math.min(subtotalPaisa, Math.max(0, Math.round(params.discountPaisa)));
  const totalPaisa = Math.max(0, subtotalPaisa - discountPaisa);
  const paidPaisa = params.paymentMode === "cash" ? totalPaisa : 0;
  const udhaarPaisa = params.paymentMode === "udhaar" ? totalPaisa : 0;

  const sale: Sale = {
    id: saleId,
    shop_id: params.shopId,
    customer_id: params.customer?.id ?? null,
    customer_name: params.customer?.name ?? null,
    payment_mode: params.paymentMode,
    subtotal_paisa: subtotalPaisa,
    discount_paisa: discountPaisa,
    total_paisa: totalPaisa,
    paid_paisa: paidPaisa,
    udhaar_paisa: udhaarPaisa,
    note: params.note?.trim() || null,
    is_voided: false,
    void_reason: null,
    created_by: params.userId,
    created_by_name: params.actorName,
    created_at: now,
  };

  let ledgerEntry: LedgerEntry | null = null;
  if (params.paymentMode === "udhaar" && params.customer && udhaarPaisa > 0) {
    const due = new Date();
    due.setDate(due.getDate() + (params.customer.due_days || 15));
    const itemsSummary = saleLines.map((l) => `${l.item_name} x${l.qty}`).join(", ");
    ledgerEntry = {
      id: generateId(),
      shop_id: params.shopId,
      customer_id: params.customer.id,
      entry_type: "udhaar",
      amount_paisa: udhaarPaisa,
      note: `POS Bill: ${itemsSummary}`,
      due_date: due.toISOString().slice(0, 10),
      reference_sale_id: saleId,
      is_voided: false,
      voided_at: null,
      voided_by: null,
      void_reason: null,
      client_mutation_id: generateId(),
      created_by: params.userId,
      created_by_name: params.actorName,
      created_at: now,
    };
  }

  const movements: StockMovement[] = [];

  await db.transaction(
    "rw",
    [db.sales, db.saleLines, db.items, db.stockMovements, db.ledgerEntries, db.pendingActions],
    async () => {
      await db.sales.put(sale);
      await db.saleLines.bulkPut(saleLines);

      for (const { item, qty } of params.lines) {
        const latest = (await db.items.get(item.id)) ?? item;
        const nextQty = Number(Math.max(0, latest.stock_qty - qty).toFixed(3));
        await db.items.put({
          ...latest,
          stock_qty: nextQty,
          updated_at: now,
        });

        const mv: StockMovement = {
          id: generateId(),
          shop_id: params.shopId,
          item_id: item.id,
          movement_type: "out",
          qty_delta: -Math.abs(qty),
          unit_cost_paisa: latest.buy_price_paisa,
          note: `Sale #${saleId.slice(0, 6)}`,
          reference_type: "sale",
          reference_id: saleId,
          created_by: params.userId,
          created_by_name: params.actorName,
          created_at: now,
        };
        movements.push(mv);
      }

      await db.stockMovements.bulkPut(movements);
      if (ledgerEntry) {
        await db.ledgerEntries.put(ledgerEntry);
      }

      await db.pendingActions.put({
        id: generateId(),
        shop_id: params.shopId,
        user_id: params.userId,
        action_type: "record_sale",
        payload: { sale, saleLines, movements, ledgerEntry },
        status: "pending",
        error_message: null,
        client_mutation_id: generateId(),
        created_at: now,
        processed_at: null,
      });
    }
  );

  return { sale, saleLines };
}

// ---------------------------------------------------------------------------
// Phase 2: Purchases & Suppliers Helpers
// ---------------------------------------------------------------------------

export async function queueSupplierCreate(params: {
  shopId: string;
  userId: string | null;
  name: string;
  phone?: string | null;
  company?: string | null;
  notes?: string | null;
}): Promise<Supplier> {
  const db = getOfflineDb();
  const now = new Date().toISOString();
  const supplier: Supplier = {
    id: generateId(),
    shop_id: params.shopId,
    name: params.name.trim(),
    phone: params.phone?.trim() || null,
    company: params.company?.trim() || null,
    notes: params.notes?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  await db.transaction("rw", db.suppliers, db.pendingActions, async () => {
    await db.suppliers.put(supplier);
    await db.pendingActions.put({
      id: generateId(),
      shop_id: params.shopId,
      user_id: params.userId,
      action_type: "upsert_supplier",
      payload: supplier as unknown as Record<string, unknown>,
      status: "pending",
      error_message: null,
      client_mutation_id: generateId(),
      created_at: now,
      processed_at: null,
    });
  });

  return supplier;
}

export interface PurchaseLineInput {
  item: Item;
  qty: number;
  unitBuyPricePaisa: number;
}

export async function queuePurchaseRecord(params: {
  shopId: string;
  userId: string | null;
  actorName: string;
  supplier: Supplier;
  paymentMode: "cash" | "udhaar";
  lines: PurchaseLineInput[];
  invoiceNo?: string | null;
  note?: string | null;
}): Promise<Purchase> {
  if (params.lines.length === 0) {
    throw new Error("Add at least one item.");
  }

  const db = getOfflineDb();
  const now = new Date().toISOString();
  const purchaseId = generateId();

  let totalPaisa = 0;
  const purchaseLines: PurchaseLine[] = params.lines.map((line) => {
    const cleanQty = Math.max(0.001, Number(line.qty));
    const unitCost = Math.max(0, Math.round(line.unitBuyPricePaisa));
    const lineTotal = Math.round(cleanQty * unitCost);
    totalPaisa += lineTotal;
    return {
      id: generateId(),
      shop_id: params.shopId,
      purchase_id: purchaseId,
      item_id: line.item.id,
      item_name: line.item.name,
      qty: cleanQty,
      unit_cost_paisa: unitCost,
      line_total_paisa: lineTotal,
      created_at: now,
    };
  });

  const purchase: Purchase = {
    id: purchaseId,
    shop_id: params.shopId,
    supplier_id: params.supplier.id,
    payment_mode: params.paymentMode,
    total_paisa: totalPaisa,
    paid_paisa: params.paymentMode === "cash" ? totalPaisa : 0,
    invoice_no: params.invoiceNo?.trim() || null,
    note: params.note?.trim() || null,
    created_by: params.userId,
    created_by_name: params.actorName,
    created_at: now,
  };

  let supplierEntry: SupplierLedgerEntry | null = null;
  if (params.paymentMode === "udhaar" && totalPaisa > 0) {
    supplierEntry = {
      id: generateId(),
      shop_id: params.shopId,
      supplier_id: params.supplier.id,
      entry_type: "udhaar_purchase",
      amount_paisa: totalPaisa,
      note: params.invoiceNo ? `Bill #${params.invoiceNo}` : "Stock purchase on udhaar",
      reference_purchase_id: purchaseId,
      created_by: params.userId,
      created_by_name: params.actorName,
      created_at: now,
    };
  }

  const movements: StockMovement[] = [];

  await db.transaction(
    "rw",
    [db.purchases, db.purchaseLines, db.items, db.stockMovements, db.supplierLedger, db.pendingActions],
    async () => {
      await db.purchases.put(purchase);
      await db.purchaseLines.bulkPut(purchaseLines);

      for (const line of params.lines) {
        const latest = (await db.items.get(line.item.id)) ?? line.item;
        const nextQty = Number((latest.stock_qty + line.qty).toFixed(3));
        await db.items.put({
          ...latest,
          stock_qty: nextQty,
          buy_price_paisa: Math.round(line.unitBuyPricePaisa),
          updated_at: now,
        });

        movements.push({
          id: generateId(),
          shop_id: params.shopId,
          item_id: line.item.id,
          movement_type: "in",
          qty_delta: line.qty,
          unit_cost_paisa: Math.round(line.unitBuyPricePaisa),
          note: `Purchase from ${params.supplier.name}`,
          reference_type: "purchase",
          reference_id: purchaseId,
          created_by: params.userId,
          created_by_name: params.actorName,
          created_at: now,
        });
      }

      await db.stockMovements.bulkPut(movements);
      if (supplierEntry) {
        await db.supplierLedger.put(supplierEntry);
      }

      await db.pendingActions.put({
        id: generateId(),
        shop_id: params.shopId,
        user_id: params.userId,
        action_type: "record_purchase",
        payload: { purchase, purchaseLines, movements, supplierEntry },
        status: "pending",
        error_message: null,
        client_mutation_id: generateId(),
        created_at: now,
        processed_at: null,
      });
    }
  );

  return purchase;
}

export async function queueSupplierPayment(params: {
  shopId: string;
  supplierId: string;
  userId: string | null;
  actorName: string;
  amountPaisa: number;
  note?: string | null;
}): Promise<SupplierLedgerEntry> {
  const db = getOfflineDb();
  const now = new Date().toISOString();
  const rounded = Math.round(params.amountPaisa);
  if (rounded <= 0) throw new Error("Amount must be > 0.");

  const entry: SupplierLedgerEntry = {
    id: generateId(),
    shop_id: params.shopId,
    supplier_id: params.supplierId,
    entry_type: "payment",
    amount_paisa: rounded,
    note: params.note?.trim() || "Cash paid to supplier",
    reference_purchase_id: null,
    created_by: params.userId,
    created_by_name: params.actorName,
    created_at: now,
  };

  await db.transaction("rw", db.supplierLedger, db.pendingActions, async () => {
    await db.supplierLedger.put(entry);
    await db.pendingActions.put({
      id: generateId(),
      shop_id: params.shopId,
      user_id: params.userId,
      action_type: "record_supplier_payment",
      payload: entry as unknown as Record<string, unknown>,
      status: "pending",
      error_message: null,
      client_mutation_id: generateId(),
      created_at: now,
      processed_at: null,
    });
  });

  return entry;
}

// ---------------------------------------------------------------------------
// Phase 2: Expenses Helper
// ---------------------------------------------------------------------------

export async function queueExpenseCreate(params: {
  shopId: string;
  userId: string | null;
  actorName: string;
  category: ExpenseCategory;
  amountPaisa: number;
  note?: string | null;
  expenseDate: string;
}): Promise<Expense> {
  const db = getOfflineDb();
  const now = new Date().toISOString();
  const rounded = Math.round(params.amountPaisa);
  if (rounded <= 0) throw new Error("Amount must be > 0.");

  const expense: Expense = {
    id: generateId(),
    shop_id: params.shopId,
    category: params.category,
    amount_paisa: rounded,
    note: params.note?.trim() || null,
    expense_date: params.expenseDate,
    created_by: params.userId,
    created_by_name: params.actorName,
    created_at: now,
  };

  await db.transaction("rw", db.expenses, db.pendingActions, async () => {
    await db.expenses.put(expense);
    await db.pendingActions.put({
      id: generateId(),
      shop_id: params.shopId,
      user_id: params.userId,
      action_type: "record_expense",
      payload: expense as unknown as Record<string, unknown>,
      status: "pending",
      error_message: null,
      client_mutation_id: generateId(),
      created_at: now,
      processed_at: null,
    });
  });

  return expense;
}

export async function queueAuditLogEntry(params: {
  shopId: string;
  actorUserId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  reason?: string | null;
}): Promise<AuditLogEntry> {
  const db = getOfflineDb();
  const now = new Date().toISOString();
  const entry: AuditLogEntry = {
    id: generateId(),
    shop_id: params.shopId,
    actor_user_id: params.actorUserId,
    actor_name: params.actorName,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId,
    before_data: params.beforeData ?? null,
    after_data: params.afterData ?? null,
    reason: params.reason ?? null,
    created_at: now,
  };

  await db.transaction("rw", db.auditLog, db.pendingActions, async () => {
    await db.auditLog.put(entry);
    await db.pendingActions.put({
      id: generateId(),
      shop_id: params.shopId,
      user_id: params.actorUserId,
      action_type: "add_audit_log",
      payload: entry as unknown as Record<string, unknown>,
      status: "pending",
      error_message: null,
      client_mutation_id: generateId(),
      created_at: now,
      processed_at: null,
    });
  });

  return entry;
}

// ---------------------------------------------------------------------------
// Supabase Sync Helper
// ---------------------------------------------------------------------------

export interface SyncResult {
  pushedCount: number;
  failedCount: number;
  pulledCustomers: number;
  pulledEntries: number;
  errors: string[];
}

export async function syncWithSupabase(params: {
  supabase: SupabaseClient;
  shopId: string;
}): Promise<SyncResult> {
  const { supabase, shopId } = params;
  const db = getOfflineDb();

  const result: SyncResult = {
    pushedCount: 0,
    failedCount: 0,
    pulledCustomers: 0,
    pulledEntries: 0,
    errors: [],
  };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return result;
  }

  const queue = await db.pendingActions
    .where("shop_id")
    .equals(shopId)
    .filter((item) => item.status === "pending" || item.status === "failed")
    .sortBy("created_at");

  for (const action of queue) {
    try {
      if (action.action_type === "create_customer") {
        const cust = action.payload as unknown as Customer;
        const { error } = await supabase.from("customers").upsert(
          {
            id: cust.id,
            shop_id: cust.shop_id,
            name: cust.name,
            phone: cust.phone,
            whatsapp_phone: cust.whatsapp_phone,
            address: cust.address,
            credit_limit_paisa: cust.credit_limit_paisa,
            due_days: cust.due_days,
            notes: cust.notes,
            is_archived: cust.is_archived,
            client_mutation_id: cust.client_mutation_id,
            created_by: cust.created_by,
            created_at: cust.created_at,
          },
          { onConflict: "id", ignoreDuplicates: true }
        );
        if (error) throw error;
      } else if (action.action_type === "update_customer") {
        const patch = action.payload as {
          id: string;
          credit_limit_paisa: number;
        };
        const { error } = await supabase
          .from("customers")
          .update({ credit_limit_paisa: patch.credit_limit_paisa })
          .eq("id", patch.id);
        if (error) throw error;
      } else if (action.action_type === "add_ledger_entry") {
        const entry = action.payload as unknown as LedgerEntry;
        const { error } = await supabase.from("ledger_entries").upsert(
          {
            id: entry.id,
            shop_id: entry.shop_id,
            customer_id: entry.customer_id,
            entry_type: entry.entry_type,
            amount_paisa: entry.amount_paisa,
            note: entry.note,
            due_date: entry.due_date,
            reference_sale_id: entry.reference_sale_id,
            is_voided: false,
            client_mutation_id: entry.client_mutation_id,
            created_by: entry.created_by,
            created_by_name: entry.created_by_name ?? null,
            created_at: entry.created_at,
          },
          { onConflict: "id", ignoreDuplicates: true }
        );
        if (error) throw error;
      } else if (action.action_type === "void_ledger_entry") {
        const payload = action.payload as {
          entry_id: string;
          voided_at: string;
          voided_by: string | null;
          void_reason: string;
          audit_entry: AuditLogEntry;
        };

        const { error: voidError } = await supabase
          .from("ledger_entries")
          .update({
            is_voided: true,
            voided_at: payload.voided_at,
            voided_by: payload.voided_by,
            void_reason: payload.void_reason,
          })
          .eq("id", payload.entry_id)
          .eq("is_voided", false);

        if (voidError) throw voidError;

        const { error: auditError } = await supabase.from("audit_log").upsert(
          payload.audit_entry,
          { onConflict: "id", ignoreDuplicates: true }
        );
        if (auditError) throw auditError;
      } else if (action.action_type === "upsert_item") {
        const item = action.payload as unknown as Item;
        const { error } = await supabase.from("items").upsert(
          {
            id: item.id,
            shop_id: item.shop_id,
            name: item.name,
            name_urdu: item.name_urdu,
            urdu_name: item.name_urdu,
            barcode: item.barcode,
            category: item.category,
            unit: item.unit,
            cost_paisa: item.buy_price_paisa,
            buy_price_paisa: item.buy_price_paisa,
            sale_price_paisa: item.sell_price_paisa,
            sell_price_paisa: item.sell_price_paisa,
            stock_qty: item.stock_qty,
            low_stock_threshold: item.reorder_level,
            reorder_level: item.reorder_level,
            is_active: item.is_active,
          },
          { onConflict: "id" }
        );
        if (error) throw error;
      } else if (action.action_type === "adjust_stock") {
        const payload = action.payload as { item: Item; movement: StockMovement };
        const { error: itemErr } = await supabase
          .from("items")
          .update({ stock_qty: payload.item.stock_qty })
          .eq("id", payload.item.id);
        if (itemErr) throw itemErr;

        const { error: mvErr } = await supabase
          .from("stock_movements")
          .upsert(payload.movement, { onConflict: "id", ignoreDuplicates: true });
        if (mvErr) throw mvErr;
      } else if (action.action_type === "record_sale") {
        const payload = action.payload as {
          sale: Sale;
          saleLines: SaleLine[];
          movements: StockMovement[];
          ledgerEntry: LedgerEntry | null;
        };

        const { error: saleErr } = await supabase.from("sales").upsert(
          {
            id: payload.sale.id,
            shop_id: payload.sale.shop_id,
            customer_id: payload.sale.customer_id,
            payment_mode: payload.sale.payment_mode,
            subtotal_paisa: payload.sale.subtotal_paisa,
            discount_paisa: payload.sale.discount_paisa,
            total_paisa: payload.sale.total_paisa,
            paid_paisa: payload.sale.paid_paisa,
            udhaar_paisa: payload.sale.udhaar_paisa,
            note: payload.sale.note,
            created_by: payload.sale.created_by,
            created_by_name: payload.sale.created_by_name,
            created_at: payload.sale.created_at,
          },
          { onConflict: "id", ignoreDuplicates: true }
        );
        if (saleErr) throw saleErr;

        const { error: linesErr } = await supabase
          .from("sale_lines")
          .upsert(payload.saleLines, { onConflict: "id", ignoreDuplicates: true });
        if (linesErr) throw linesErr;

        if (payload.ledgerEntry) {
          const { error: leErr } = await supabase
            .from("ledger_entries")
            .upsert(payload.ledgerEntry, { onConflict: "id", ignoreDuplicates: true });
          if (leErr) throw leErr;
        }
      } else if (action.action_type === "upsert_supplier") {
        const sup = action.payload as unknown as Supplier;
        const { error } = await supabase
          .from("suppliers")
          .upsert(sup, { onConflict: "id" });
        if (error) throw error;
      } else if (action.action_type === "record_purchase") {
        const payload = action.payload as {
          purchase: Purchase;
          purchaseLines: PurchaseLine[];
          supplierEntry: SupplierLedgerEntry | null;
        };
        const { error: purErr } = await supabase
          .from("purchases")
          .upsert(payload.purchase, { onConflict: "id", ignoreDuplicates: true });
        if (purErr) throw purErr;

        const { error: plErr } = await supabase
          .from("purchase_lines")
          .upsert(payload.purchaseLines, { onConflict: "id", ignoreDuplicates: true });
        if (plErr) throw plErr;

        if (payload.supplierEntry) {
          const { error: seErr } = await supabase
            .from("supplier_entries")
            .upsert(payload.supplierEntry, { onConflict: "id", ignoreDuplicates: true });
          if (seErr) throw seErr;
        }
      } else if (action.action_type === "record_supplier_payment") {
        const entry = action.payload as unknown as SupplierLedgerEntry;
        const { error } = await supabase
          .from("supplier_entries")
          .upsert(entry, { onConflict: "id", ignoreDuplicates: true });
        if (error) throw error;
      } else if (action.action_type === "record_expense") {
        const exp = action.payload as unknown as Expense;
        const { error } = await supabase
          .from("expenses")
          .upsert(exp, { onConflict: "id", ignoreDuplicates: true });
        if (error) throw error;
      } else if (action.action_type === "add_audit_log") {
        const audit = action.payload as unknown as AuditLogEntry;
        const { error } = await supabase
          .from("audit_log")
          .upsert(audit, { onConflict: "id", ignoreDuplicates: true });
        if (error) throw error;
      }

      await db.pendingActions.update(action.id, {
        status: "synced",
        error_message: null,
        processed_at: new Date().toISOString(),
      });
      result.pushedCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await db.pendingActions.update(action.id, {
        status: "failed",
        error_message: msg,
      });
      result.failedCount += 1;
      result.errors.push(msg);
    }
  }

  const [
    { data: remoteCustomers, error: custErr },
    { data: remoteEntries, error: entryErr },
    { data: remoteItems },
    { data: remoteSuppliers },
    { data: remoteExpenses },
  ] = await Promise.all([
    supabase.from("customers").select("*").eq("shop_id", shopId),
    supabase.from("ledger_entries").select("*").eq("shop_id", shopId),
    supabase.from("items").select("*").eq("shop_id", shopId),
    supabase.from("suppliers").select("*").eq("shop_id", shopId),
    supabase.from("expenses").select("*").eq("shop_id", shopId),
  ]);

  if (custErr) {
    result.errors.push(custErr.message);
  } else if (remoteCustomers) {
    await db.customers.bulkPut(remoteCustomers as Customer[]);
    result.pulledCustomers = remoteCustomers.length;
  }

  if (entryErr) {
    result.errors.push(entryErr.message);
  } else if (remoteEntries) {
    await db.ledgerEntries.bulkPut(remoteEntries as LedgerEntry[]);
    result.pulledEntries = remoteEntries.length;
  }

  if (remoteItems) {
    const normalizedItems = (remoteItems as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      shop_id: String(row.shop_id),
      name: String(row.name),
      name_urdu: (row.name_urdu ?? row.urdu_name ?? null) as string | null,
      barcode: (row.barcode ?? null) as string | null,
      unit: (row.unit ?? "piece") as ItemUnit,
      buy_price_paisa: Number(row.buy_price_paisa ?? row.cost_paisa ?? 0),
      sell_price_paisa: Number(row.sell_price_paisa ?? row.sale_price_paisa ?? 0),
      stock_qty: Number(row.stock_qty ?? 0),
      reorder_level: Number(row.reorder_level ?? row.low_stock_threshold ?? 5),
      category: String(row.category ?? "General"),
      is_active: Boolean(row.is_active ?? true),
      created_at: String(row.created_at),
      updated_at: String(row.updated_at ?? row.created_at),
    }));
    await db.items.bulkPut(normalizedItems);
  }

  if (remoteSuppliers) {
    await db.suppliers.bulkPut(remoteSuppliers as Supplier[]);
  }
  if (remoteExpenses) {
    await db.expenses.bulkPut(remoteExpenses as Expense[]);
  }

  return result;
}

// ---------------------------------------------------------------------------
// Synthetic Demo Seed (Phase 1 + Phase 2 Realistic Data)
// ---------------------------------------------------------------------------

export const DEMO_SHOP_ID = "10000000-0000-4000-8000-000000000001";
export const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";

function daysOffsetIso(daysDelta: number, hour = 11): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysDelta);
  d.setUTCHours(hour, 15, 0, 0);
  return d.toISOString();
}

function daysOffsetDate(daysDelta: number): string {
  return daysOffsetIso(daysDelta).slice(0, 10);
}

export async function seedLocalDemoData(language: Language = "roman_ur"): Promise<Shop> {
  const db = getOfflineDb();
  const now = new Date().toISOString();

  const demoShop: Shop = {
    id: DEMO_SHOP_ID,
    name: "Bismillah Kiryana Store (Demo)",
    owner_user_id: DEMO_USER_ID,
    phone: "0300-0000101",
    city: "Lahore",
    currency: "PKR",
    default_language: language,
    default_credit_limit_paisa: 500000,
    created_at: now,
    updated_at: now,
  };

  await db.shops.put(demoShop);

  // Seed team members if missing
  const memberCount = await db.shopMembers.where("shop_id").equals(DEMO_SHOP_ID).count();
  if (memberCount === 0) {
    const demoMembers: ShopMember[] = [
      {
        id: "11000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        user_id: DEMO_USER_ID,
        role: "owner",
        display_name: "Ustad Rashid (Owner)",
        phone: "0300-0000101",
        is_active: true,
        created_at: daysOffsetIso(-30),
      },
      {
        id: "11000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        user_id: "00000000-0000-4000-8000-000000000002",
        role: "manager",
        display_name: "Salman (Manager)",
        phone: "0301-0000102",
        is_active: true,
        created_at: daysOffsetIso(-20),
      },
      {
        id: "11000000-0000-4000-8000-000000000003",
        shop_id: DEMO_SHOP_ID,
        user_id: "00000000-0000-4000-8000-000000000003",
        role: "helper",
        display_name: "Usman (Helper)",
        phone: "0321-0000103",
        is_active: true,
        created_at: daysOffsetIso(-15),
      },
    ];
    await db.shopMembers.bulkPut(demoMembers);
  }

  // Seed Phase 1 Customers & Ledger Entries
  const existingCustomers = await db.customers.where("shop_id").equals(DEMO_SHOP_ID).count();
  if (existingCustomers === 0) {
    const demoCustomers: Customer[] = [
      {
        id: "20000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        name: "Haji Abdul Rehman (Demo)",
        phone: "0301-0000201",
        whatsapp_phone: "923010000201",
        address: "Gali #4, Mohalla Islamabad",
        credit_limit_paisa: 1000000,
        due_days: 15,
        notes: "Mahinay ke start mein hisaab clear karte hain",
        is_archived: false,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_at: daysOffsetIso(-20),
        updated_at: daysOffsetIso(-10),
      },
      {
        id: "20000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        name: "Bilal Chai Hotel (Demo)",
        phone: "0321-0000202",
        whatsapp_phone: "923210000202",
        address: "Main Chowk",
        credit_limit_paisa: 800000,
        due_days: 7,
        notes: "Rozana doodh, cheeni aur patti",
        is_archived: false,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_at: daysOffsetIso(-12),
        updated_at: daysOffsetIso(-1),
      },
      {
        id: "20000000-0000-4000-8000-000000000003",
        shop_id: DEMO_SHOP_ID,
        name: "Salma Bibi (Demo)",
        phone: "0333-0000203",
        whatsapp_phone: "923330000203",
        address: "House 12, Block B",
        credit_limit_paisa: 400000,
        due_days: 15,
        notes: "Ghar ka rashan",
        is_archived: false,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_at: daysOffsetIso(-3),
        updated_at: daysOffsetIso(-3),
      },
      {
        id: "20000000-0000-4000-8000-000000000004",
        shop_id: DEMO_SHOP_ID,
        name: "Tariq Tailor (Demo)",
        phone: "0345-0000204",
        whatsapp_phone: "923450000204",
        address: "Bazaar Market",
        credit_limit_paisa: 500000,
        due_days: 10,
        notes: "Cold drink aur snacks",
        is_archived: false,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_at: daysOffsetIso(-14),
        updated_at: daysOffsetIso(-1),
      },
      {
        id: "20000000-0000-4000-8000-000000000005",
        shop_id: DEMO_SHOP_ID,
        name: "Imran Workshop (Demo)",
        phone: "0312-0000205",
        whatsapp_phone: "923120000205",
        address: "GT Road",
        credit_limit_paisa: 600000,
        due_days: 14,
        notes: "Staff chai biscuit",
        is_archived: false,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_at: daysOffsetIso(-18),
        updated_at: daysOffsetIso(-17),
      },
    ];

    const demoEntries: LedgerEntry[] = [
      {
        id: "30000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000001",
        entry_type: "udhaar",
        amount_paisa: 450000,
        note: "Atta 20kg + Ghee 5kg + Cheeni",
        due_date: daysOffsetDate(-5),
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-20),
      },
      {
        id: "30000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000001",
        entry_type: "payment",
        amount_paisa: 150000,
        note: "Cash wasooli",
        due_date: null,
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(0, 9),
      },
      {
        id: "30000000-0000-4000-8000-000000000003",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000002",
        entry_type: "udhaar",
        amount_paisa: 625000,
        note: "Cheeni 25kg + Patti 5kg",
        due_date: daysOffsetDate(-4),
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-12),
      },
      {
        id: "30000000-0000-4000-8000-000000000004",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000002",
        entry_type: "udhaar",
        amount_paisa: 300000,
        note: "Doodh crate + Biscuit",
        due_date: daysOffsetDate(2),
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Salman (Manager)",
        created_at: daysOffsetIso(-2),
      },
      {
        id: "30000000-0000-4000-8000-000000000005",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000002",
        entry_type: "payment",
        amount_paisa: 50000,
        note: "Subah ka hisaab",
        due_date: null,
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-1),
      },
      {
        id: "30000000-0000-4000-8000-000000000006",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000003",
        entry_type: "udhaar",
        amount_paisa: 185000,
        note: "Daal chana, chawal, sabzi masala",
        due_date: daysOffsetDate(10),
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Usman (Helper)",
        created_at: daysOffsetIso(0, 10),
      },
      {
        id: "30000000-0000-4000-8000-000000000007",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000004",
        entry_type: "udhaar",
        amount_paisa: 220000,
        note: "Cold drink bottles",
        due_date: daysOffsetDate(-2),
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-14),
      },
      {
        id: "30000000-0000-4000-8000-000000000008",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000004",
        entry_type: "payment",
        amount_paisa: 220000,
        note: "Poora hisaab clear",
        due_date: null,
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-1),
      },
      {
        id: "30000000-0000-4000-8000-000000000009",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000005",
        entry_type: "udhaar",
        amount_paisa: 340000,
        note: "Chai, biscuit, cold drinks",
        due_date: daysOffsetDate(-6),
        reference_sale_id: null,
        is_voided: false,
        voided_at: null,
        voided_by: null,
        void_reason: null,
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Salman (Manager)",
        created_at: daysOffsetIso(-18),
      },
      {
        id: "30000000-0000-4000-8000-000000000099",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000005",
        entry_type: "udhaar",
        amount_paisa: 340000,
        note: "Duplicate entry ghalti se lag gayi",
        due_date: daysOffsetDate(-6),
        reference_sale_id: null,
        is_voided: true,
        voided_at: daysOffsetIso(-17),
        voided_by: DEMO_USER_ID,
        void_reason: "Ghalti se double entry hui thi",
        client_mutation_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Salman (Manager)",
        created_at: daysOffsetIso(-18),
      },
    ];

    const demoAudit: AuditLogEntry = {
      id: "40000000-0000-4000-8000-000000000001",
      shop_id: DEMO_SHOP_ID,
      actor_user_id: DEMO_USER_ID,
      actor_name: "Ustad Rashid (Owner)",
      action: "void_ledger_entry",
      entity_type: "ledger_entry",
      entity_id: "30000000-0000-4000-8000-000000000099",
      before_data: { amount_paisa: 340000, entry_type: "udhaar", is_voided: false },
      after_data: { is_voided: true, void_reason: "Ghalti se double entry hui thi" },
      reason: "Ghalti se double entry hui thi",
      created_at: daysOffsetIso(-17),
    };

    await db.transaction("rw", db.customers, db.ledgerEntries, db.auditLog, async () => {
      await db.customers.bulkPut(demoCustomers);
      await db.ledgerEntries.bulkPut(demoEntries);
      await db.auditLog.put(demoAudit);
    });
  }

  // Seed Phase 2 Items, Suppliers, Purchases, Sales, and Expenses
  const existingItems = await db.items.where("shop_id").equals(DEMO_SHOP_ID).count();
  if (existingItems === 0) {
    const demoItems: Item[] = [
      {
        id: "50000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        name: "Cheeni (Sugar)",
        name_urdu: "چینی",
        barcode: "8961000000011",
        unit: "kg",
        buy_price_paisa: 13800,
        sell_price_paisa: 15000,
        stock_qty: 42,
        reorder_level: 10,
        category: "Rashan",
        is_active: true,
        created_at: daysOffsetIso(-25),
        updated_at: daysOffsetIso(-1),
      },
      {
        id: "50000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        name: "Banaspati Ghee 1kg",
        name_urdu: "بناسپتی گھی 1 کلو",
        barcode: "8961000000028",
        unit: "piece",
        buy_price_paisa: 50500,
        sell_price_paisa: 54000,
        stock_qty: 4,
        reorder_level: 6,
        category: "Oil & Ghee",
        is_active: true,
        created_at: daysOffsetIso(-25),
        updated_at: daysOffsetIso(-1),
      },
      {
        id: "50000000-0000-4000-8000-000000000003",
        shop_id: DEMO_SHOP_ID,
        name: "Tapal Danedar 190g",
        name_urdu: "ٹپال دانے دار 190 گرام",
        barcode: "8961000000035",
        unit: "piece",
        buy_price_paisa: 43000,
        sell_price_paisa: 46000,
        stock_qty: 15,
        reorder_level: 5,
        category: "Chai & Drinks",
        is_active: true,
        created_at: daysOffsetIso(-20),
        updated_at: daysOffsetIso(-2),
      },
      {
        id: "50000000-0000-4000-8000-000000000004",
        shop_id: DEMO_SHOP_ID,
        name: "Chakki Atta 10kg",
        name_urdu: "چکی آٹا 10 کلو",
        barcode: "8961000000042",
        unit: "piece",
        buy_price_paisa: 112000,
        sell_price_paisa: 120000,
        stock_qty: 3,
        reorder_level: 5,
        category: "Rashan",
        is_active: true,
        created_at: daysOffsetIso(-20),
        updated_at: daysOffsetIso(0),
      },
      {
        id: "50000000-0000-4000-8000-000000000005",
        shop_id: DEMO_SHOP_ID,
        name: "Fresh Milk",
        name_urdu: "تازہ دودھ",
        barcode: "8961000000059",
        unit: "litre",
        buy_price_paisa: 19500,
        sell_price_paisa: 22000,
        stock_qty: 18,
        reorder_level: 8,
        category: "Dairy",
        is_active: true,
        created_at: daysOffsetIso(-15),
        updated_at: daysOffsetIso(0),
      },
      {
        id: "50000000-0000-4000-8000-000000000006",
        shop_id: DEMO_SHOP_ID,
        name: "Desi Eggs",
        name_urdu: "دیسی انڈے",
        barcode: "8961000000066",
        unit: "dozen",
        buy_price_paisa: 31000,
        sell_price_paisa: 34000,
        stock_qty: 7,
        reorder_level: 4,
        category: "Dairy",
        is_active: true,
        created_at: daysOffsetIso(-15),
        updated_at: daysOffsetIso(-1),
      },
      {
        id: "50000000-0000-4000-8000-000000000007",
        shop_id: DEMO_SHOP_ID,
        name: "Cold Drink 1.5L",
        name_urdu: "کولڈ ڈرنک 1.5 لیٹر",
        barcode: "8961000000073",
        unit: "piece",
        buy_price_paisa: 17500,
        sell_price_paisa: 19000,
        stock_qty: 24,
        reorder_level: 10,
        category: "Chai & Drinks",
        is_active: true,
        created_at: daysOffsetIso(-10),
        updated_at: daysOffsetIso(0),
      },
    ];

    const demoSuppliers: Supplier[] = [
      {
        id: "60000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        name: "Haji Akbar Wholesale (Demo)",
        phone: "0300-0000901",
        company: "Akbar Grain Market",
        notes: "Atta, cheeni, daal",
        created_at: daysOffsetIso(-25),
        updated_at: daysOffsetIso(-3),
      },
      {
        id: "60000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        name: "Al-Madina Distributors (Demo)",
        phone: "0322-0000902",
        company: "Madina Traders",
        notes: "Chai, ghee, cold drinks",
        created_at: daysOffsetIso(-25),
        updated_at: daysOffsetIso(-2),
      },
    ];

    const demoPurchases: Purchase[] = [
      {
        id: "61000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        supplier_id: "60000000-0000-4000-8000-000000000001",
        payment_mode: "udhaar",
        total_paisa: 1810000,
        paid_paisa: 0,
        invoice_no: "INV-401",
        note: "Rashan stock",
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-5),
      },
      {
        id: "61000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        supplier_id: "60000000-0000-4000-8000-000000000002",
        payment_mode: "cash",
        total_paisa: 420000,
        paid_paisa: 420000,
        invoice_no: "MD-118",
        note: "Cold drink crate",
        created_by: DEMO_USER_ID,
        created_by_name: "Salman (Manager)",
        created_at: daysOffsetIso(0, 8),
      },
    ];

    const demoPurchaseLines: PurchaseLine[] = [
      {
        id: "62000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        purchase_id: "61000000-0000-4000-8000-000000000001",
        item_id: "50000000-0000-4000-8000-000000000001",
        item_name: "Cheeni (Sugar)",
        qty: 50,
        unit_cost_paisa: 13800,
        line_total_paisa: 690000,
        created_at: daysOffsetIso(-5),
      },
      {
        id: "62000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        purchase_id: "61000000-0000-4000-8000-000000000001",
        item_id: "50000000-0000-4000-8000-000000000004",
        item_name: "Chakki Atta 10kg",
        qty: 10,
        unit_cost_paisa: 112000,
        line_total_paisa: 1120000,
        created_at: daysOffsetIso(-5),
      },
      {
        id: "62000000-0000-4000-8000-000000000003",
        shop_id: DEMO_SHOP_ID,
        purchase_id: "61000000-0000-4000-8000-000000000002",
        item_id: "50000000-0000-4000-8000-000000000007",
        item_name: "Cold Drink 1.5L",
        qty: 24,
        unit_cost_paisa: 17500,
        line_total_paisa: 420000,
        created_at: daysOffsetIso(0, 8),
      },
    ];

    const demoSupplierLedger: SupplierLedgerEntry[] = [
      {
        id: "63000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        supplier_id: "60000000-0000-4000-8000-000000000001",
        entry_type: "udhaar_purchase",
        amount_paisa: 1810000,
        note: "Bill #INV-401",
        reference_purchase_id: "61000000-0000-4000-8000-000000000001",
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-5),
      },
      {
        id: "63000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        supplier_id: "60000000-0000-4000-8000-000000000001",
        entry_type: "payment",
        amount_paisa: 1000000,
        note: "Bank transfer",
        reference_purchase_id: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-2),
      },
    ];

    const demoSales: Sale[] = [
      {
        id: "80000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        customer_id: null,
        customer_name: null,
        payment_mode: "cash",
        subtotal_paisa: 290000,
        discount_paisa: 10000,
        total_paisa: 280000,
        paid_paisa: 280000,
        udhaar_paisa: 0,
        note: "Walk-in rashan",
        is_voided: false,
        void_reason: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Salman (Manager)",
        created_at: daysOffsetIso(0, 10),
      },
      {
        id: "80000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        customer_id: null,
        customer_name: null,
        payment_mode: "cash",
        subtotal_paisa: 120000,
        discount_paisa: 0,
        total_paisa: 120000,
        paid_paisa: 120000,
        udhaar_paisa: 0,
        note: null,
        is_voided: false,
        void_reason: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Usman (Helper)",
        created_at: daysOffsetIso(-1, 16),
      },
      {
        id: "80000000-0000-4000-8000-000000000003",
        shop_id: DEMO_SHOP_ID,
        customer_id: "20000000-0000-4000-8000-000000000002",
        customer_name: "Bilal Chai Hotel (Demo)",
        payment_mode: "udhaar",
        subtotal_paisa: 296000,
        discount_paisa: 0,
        total_paisa: 296000,
        paid_paisa: 0,
        udhaar_paisa: 296000,
        note: "Morning supplies",
        is_voided: false,
        void_reason: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Salman (Manager)",
        created_at: daysOffsetIso(-2, 9),
      },
      {
        id: "80000000-0000-4000-8000-000000000004",
        shop_id: DEMO_SHOP_ID,
        customer_id: null,
        customer_name: null,
        payment_mode: "cash",
        subtotal_paisa: 256000,
        discount_paisa: 0,
        total_paisa: 256000,
        paid_paisa: 256000,
        udhaar_paisa: 0,
        note: null,
        is_voided: false,
        void_reason: null,
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-4, 14),
      },
    ];

    const demoSaleLines: SaleLine[] = [
      {
        id: "81000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        sale_id: "80000000-0000-4000-8000-000000000001",
        item_id: "50000000-0000-4000-8000-000000000001",
        item_name: "Cheeni (Sugar)",
        qty: 6,
        unit_price_paisa: 15000,
        unit_cost_paisa: 13800,
        line_total_paisa: 90000,
        created_at: daysOffsetIso(0, 10),
      },
      {
        id: "81000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        sale_id: "80000000-0000-4000-8000-000000000001",
        item_id: "50000000-0000-4000-8000-000000000002",
        item_name: "Banaspati Ghee 1kg",
        qty: 2,
        unit_price_paisa: 54000,
        unit_cost_paisa: 50500,
        line_total_paisa: 108000,
        created_at: daysOffsetIso(0, 10),
      },
      {
        id: "81000000-0000-4000-8000-000000000003",
        shop_id: DEMO_SHOP_ID,
        sale_id: "80000000-0000-4000-8000-000000000001",
        item_id: "50000000-0000-4000-8000-000000000003",
        item_name: "Tapal Danedar 190g",
        qty: 2,
        unit_price_paisa: 46000,
        unit_cost_paisa: 43000,
        line_total_paisa: 92000,
        created_at: daysOffsetIso(0, 10),
      },
      {
        id: "81000000-0000-4000-8000-000000000004",
        shop_id: DEMO_SHOP_ID,
        sale_id: "80000000-0000-4000-8000-000000000002",
        item_id: "50000000-0000-4000-8000-000000000004",
        item_name: "Chakki Atta 10kg",
        qty: 1,
        unit_price_paisa: 120000,
        unit_cost_paisa: 112000,
        line_total_paisa: 120000,
        created_at: daysOffsetIso(-1, 16),
      },
      {
        id: "81000000-0000-4000-8000-000000000005",
        shop_id: DEMO_SHOP_ID,
        sale_id: "80000000-0000-4000-8000-000000000003",
        item_id: "50000000-0000-4000-8000-000000000005",
        item_name: "Fresh Milk",
        qty: 10,
        unit_price_paisa: 22000,
        unit_cost_paisa: 19500,
        line_total_paisa: 220000,
        created_at: daysOffsetIso(-2, 9),
      },
      {
        id: "81000000-0000-4000-8000-000000000006",
        shop_id: DEMO_SHOP_ID,
        sale_id: "80000000-0000-4000-8000-000000000003",
        item_id: "50000000-0000-4000-8000-000000000007",
        item_name: "Cold Drink 1.5L",
        qty: 4,
        unit_price_paisa: 19000,
        unit_cost_paisa: 17500,
        line_total_paisa: 76000,
        created_at: daysOffsetIso(-2, 9),
      },
      {
        id: "81000000-0000-4000-8000-000000000007",
        shop_id: DEMO_SHOP_ID,
        sale_id: "80000000-0000-4000-8000-000000000004",
        item_id: "50000000-0000-4000-8000-000000000006",
        item_name: "Desi Eggs",
        qty: 4,
        unit_price_paisa: 34000,
        unit_cost_paisa: 31000,
        line_total_paisa: 136000,
        created_at: daysOffsetIso(-4, 14),
      },
      {
        id: "81000000-0000-4000-8000-000000000008",
        shop_id: DEMO_SHOP_ID,
        sale_id: "80000000-0000-4000-8000-000000000004",
        item_id: "50000000-0000-4000-8000-000000000001",
        item_name: "Cheeni (Sugar)",
        qty: 8,
        unit_price_paisa: 15000,
        unit_cost_paisa: 13800,
        line_total_paisa: 120000,
        created_at: daysOffsetIso(-4, 14),
      },
    ];

    const demoExpenses: Expense[] = [
      {
        id: "70000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        category: "electricity",
        amount_paisa: 180000,
        note: "WAPDA bijli bill hissa",
        expense_date: daysOffsetDate(-2),
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-2),
      },
      {
        id: "70000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        category: "other",
        amount_paisa: 35000,
        note: "Shopper bags aur chai",
        expense_date: daysOffsetDate(0),
        created_by: DEMO_USER_ID,
        created_by_name: "Salman (Manager)",
        created_at: daysOffsetIso(0, 11),
      },
    ];

    const demoMovements: StockMovement[] = [
      {
        id: "51000000-0000-4000-8000-000000000001",
        shop_id: DEMO_SHOP_ID,
        item_id: "50000000-0000-4000-8000-000000000001",
        movement_type: "in",
        qty_delta: 50,
        unit_cost_paisa: 13800,
        note: "Purchase from Haji Akbar Wholesale",
        reference_type: "purchase",
        reference_id: "61000000-0000-4000-8000-000000000001",
        created_by: DEMO_USER_ID,
        created_by_name: "Ustad Rashid (Owner)",
        created_at: daysOffsetIso(-5),
      },
      {
        id: "51000000-0000-4000-8000-000000000002",
        shop_id: DEMO_SHOP_ID,
        item_id: "50000000-0000-4000-8000-000000000002",
        movement_type: "out",
        qty_delta: -2,
        unit_cost_paisa: 50500,
        note: "POS Sale",
        reference_type: "sale",
        reference_id: "80000000-0000-4000-8000-000000000001",
        created_by: DEMO_USER_ID,
        created_by_name: "Salman (Manager)",
        created_at: daysOffsetIso(0, 10),
      },
    ];

    await db.transaction(
      "rw",
      [
        db.items,
        db.suppliers,
        db.purchases,
        db.purchaseLines,
        db.supplierLedger,
        db.sales,
        db.saleLines,
        db.expenses,
        db.stockMovements,
      ],
      async () => {
        await db.items.bulkPut(demoItems);
        await db.suppliers.bulkPut(demoSuppliers);
        await db.purchases.bulkPut(demoPurchases);
        await db.purchaseLines.bulkPut(demoPurchaseLines);
        await db.supplierLedger.bulkPut(demoSupplierLedger);
        await db.sales.bulkPut(demoSales);
        await db.saleLines.bulkPut(demoSaleLines);
        await db.expenses.bulkPut(demoExpenses);
        await db.stockMovements.bulkPut(demoMovements);
      }
    );
  }

  return demoShop;
}
