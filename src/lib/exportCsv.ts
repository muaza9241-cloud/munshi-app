import { assertPermission, canExportData } from "@/lib/permissions";
import { formatPkr } from "@/lib/money";
import type { Customer, Item, LedgerEntry, Sale, ShopRole } from "@/types/munshi";

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsvString(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  // UTF-8 BOM ensures Urdu & Excel compatibility
  return "\uFEFF" + [headerLine, ...bodyLines].join("\r\n");
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportCustomersCsv(role: ShopRole, customers: Customer[]): void {
  assertPermission(canExportData(role), "export customers CSV");
  const headers = [
    "ID",
    "Name",
    "Phone",
    "WhatsApp",
    "Address",
    "Credit Limit (PKR)",
    "Due Days",
    "Notes",
    "Created At",
  ];
  const rows = customers.map((c) => [
    c.id,
    c.name,
    c.phone ?? "",
    c.whatsapp_phone ?? "",
    c.address ?? "",
    formatPkr(c.credit_limit_paisa),
    c.due_days,
    c.notes ?? "",
    c.created_at,
  ]);
  triggerCsvDownload(
    `munshi-customers-${new Date().toISOString().slice(0, 10)}.csv`,
    toCsvString(headers, rows)
  );
}

export function exportLedgerCsv(
  role: ShopRole,
  entries: LedgerEntry[],
  customerNameById: Map<string, string>
): void {
  assertPermission(canExportData(role), "export ledger CSV");
  const headers = [
    "ID",
    "Customer",
    "Type",
    "Amount (Paisa)",
    "Amount (PKR)",
    "Note",
    "Due Date",
    "Voided",
    "Void Reason",
    "Recorded By",
    "Created At",
  ];
  const rows = entries.map((e) => [
    e.id,
    customerNameById.get(e.customer_id) ?? e.customer_id,
    e.entry_type,
    e.amount_paisa,
    formatPkr(e.amount_paisa),
    e.note ?? "",
    e.due_date ?? "",
    e.is_voided ? "YES" : "NO",
    e.void_reason ?? "",
    e.created_by_name ?? "",
    e.created_at,
  ]);
  triggerCsvDownload(
    `munshi-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
    toCsvString(headers, rows)
  );
}

export function exportItemsCsv(role: ShopRole, items: Item[]): void {
  assertPermission(canExportData(role), "export items CSV");
  const headers = [
    "ID",
    "Name",
    "Urdu Name",
    "Category",
    "Barcode",
    "Unit",
    "Buy Price (Paisa)",
    "Buy Price (PKR)",
    "Sell Price (Paisa)",
    "Sell Price (PKR)",
    "Stock Qty",
    "Reorder Level",
  ];
  const rows = items.map((i) => [
    i.id,
    i.name,
    i.name_urdu ?? "",
    i.category,
    i.barcode ?? "",
    i.unit,
    i.buy_price_paisa,
    formatPkr(i.buy_price_paisa),
    i.sell_price_paisa,
    formatPkr(i.sell_price_paisa),
    i.stock_qty,
    i.reorder_level,
  ]);
  triggerCsvDownload(
    `munshi-items-${new Date().toISOString().slice(0, 10)}.csv`,
    toCsvString(headers, rows)
  );
}

export function exportSalesCsv(
  role: ShopRole,
  sales: Sale[],
  customerNameById: Map<string, string>
): void {
  assertPermission(canExportData(role), "export sales CSV");
  const headers = [
    "Sale ID",
    "Date",
    "Payment Mode",
    "Customer",
    "Subtotal (PKR)",
    "Discount (PKR)",
    "Total (PKR)",
    "Paid (PKR)",
    "Udhaar (PKR)",
    "Recorded By",
  ];
  const rows = sales.map((s) => [
    s.id,
    s.created_at,
    s.payment_mode,
    s.customer_id ? customerNameById.get(s.customer_id) ?? s.customer_name ?? "" : "Walk-in",
    formatPkr(s.subtotal_paisa),
    formatPkr(s.discount_paisa),
    formatPkr(s.total_paisa),
    formatPkr(s.paid_paisa),
    formatPkr(s.udhaar_paisa),
    s.created_by_name ?? "",
  ]);
  triggerCsvDownload(
    `munshi-sales-${new Date().toISOString().slice(0, 10)}.csv`,
    toCsvString(headers, rows)
  );
}
