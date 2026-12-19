export type Language = "roman_ur" | "ur" | "en";

export type ShopRole = "owner" | "manager" | "helper";

export type LedgerEntryType = "udhaar" | "payment";

export type ItemUnit = "kg" | "piece" | "litre" | "dozen";

export type StockMovementType = "in" | "out" | "adjustment";

export type ExpenseCategory = "rent" | "electricity" | "salary" | "other";

export interface Shop {
  id: string;
  name: string;
  owner_user_id: string;
  phone: string | null;
  city: string | null;
  currency: string;
  default_language: Language;
  default_credit_limit_paisa: number;
  voice_confirm_threshold_paisa?: number;
  created_at: string;
  updated_at: string;
}

export interface ShopMember {
  id: string;
  shop_id: string;
  user_id: string;
  role: ShopRole;
  display_name: string;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  phone: string | null;
  whatsapp_phone: string | null;
  address: string | null;
  credit_limit_paisa: number;
  due_days: number;
  notes: string | null;
  is_archived: boolean;
  client_mutation_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LedgerEntry {
  id: string;
  shop_id: string;
  customer_id: string;
  entry_type: LedgerEntryType;
  amount_paisa: number;
  note: string | null;
  due_date: string | null;
  reference_sale_id: string | null;
  is_voided: boolean;
  voided_at: string | null;
  voided_by: string | null;
  void_reason: string | null;
  client_mutation_id: string | null;
  created_by: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface Item {
  id: string;
  shop_id: string;
  name: string;
  name_urdu: string | null;
  barcode: string | null;
  unit: ItemUnit;
  buy_price_paisa: number;
  sell_price_paisa: number;
  stock_qty: number;
  reorder_level: number;
  category: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  shop_id: string;
  item_id: string;
  movement_type: StockMovementType;
  qty_delta: number;
  unit_cost_paisa: number | null;
  note: string | null;
  reference_type: string | null;
  reference_id: string | null;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
}

export interface Sale {
  id: string;
  shop_id: string;
  customer_id: string | null;
  customer_name?: string | null;
  payment_mode: "cash" | "udhaar" | "split";
  subtotal_paisa: number;
  discount_paisa: number;
  total_paisa: number;
  paid_paisa: number;
  udhaar_paisa: number;
  note: string | null;
  is_voided: boolean;
  void_reason: string | null;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
}

export interface SaleLine {
  id: string;
  shop_id: string;
  sale_id: string;
  item_id: string | null;
  item_name: string;
  qty: number;
  unit_price_paisa: number;
  unit_cost_paisa: number;
  line_total_paisa: number;
  created_at: string;
}

export interface Supplier {
  id: string;
  shop_id: string;
  name: string;
  phone: string | null;
  company: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Purchase {
  id: string;
  shop_id: string;
  supplier_id: string | null;
  payment_mode: "cash" | "udhaar";
  total_paisa: number;
  paid_paisa: number;
  invoice_no: string | null;
  note: string | null;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
}

export interface PurchaseLine {
  id: string;
  shop_id: string;
  purchase_id: string;
  item_id: string | null;
  item_name: string;
  qty: number;
  unit_cost_paisa: number;
  line_total_paisa: number;
  created_at: string;
}

export interface SupplierLedgerEntry {
  id: string;
  shop_id: string;
  supplier_id: string;
  entry_type: "udhaar_purchase" | "payment";
  amount_paisa: number;
  note: string | null;
  reference_purchase_id: string | null;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  shop_id: string;
  category: ExpenseCategory;
  amount_paisa: number;
  note: string | null;
  expense_date: string;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  shop_id: string;
  actor_user_id: string | null;
  actor_name?: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}

export type PendingActionType =
  | "create_customer"
  | "update_customer"
  | "add_ledger_entry"
  | "void_ledger_entry"
  | "upsert_item"
  | "adjust_stock"
  | "record_sale"
  | "upsert_supplier"
  | "record_purchase"
  | "record_supplier_payment"
  | "record_expense"
  | "add_audit_log";

export type PendingActionStatus = "pending" | "synced" | "failed";

export interface PendingAction {
  id: string;
  shop_id: string;
  user_id: string | null;
  action_type: PendingActionType;
  payload: Record<string, unknown>;
  status: PendingActionStatus;
  error_message: string | null;
  client_mutation_id: string;
  created_at: string;
  processed_at: string | null;
}

export interface CustomerSummary {
  customer: Customer;
  balancePaisa: number;
  totalUdhaarPaisa: number;
  totalPaidPaisa: number;
  isOverLimit: boolean;
  isOverdue: boolean;
  overdueDays: number;
  earliestDueDate: string | null;
  lastActivityAt: string | null;
}
