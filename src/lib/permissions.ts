import type { ShopRole } from "@/types/munshi";

export function canViewBuyPrices(role: ShopRole): boolean {
  return role === "owner" || role === "manager";
}

export function canViewProfit(role: ShopRole): boolean {
  return role === "owner" || role === "manager";
}

export function canExportData(role: ShopRole): boolean {
  return role === "owner" || role === "manager";
}

export function canRecordPurchases(role: ShopRole): boolean {
  return role === "owner" || role === "manager";
}

export function canVoidEntries(role: ShopRole): boolean {
  return role === "owner" || role === "manager";
}

export function canManageTeam(role: ShopRole): boolean {
  return role === "owner";
}

export function assertPermission(allowed: boolean, actionLabel: string): void {
  if (!allowed) {
    throw new Error(`Permission denied for ${actionLabel}.`);
  }
}
