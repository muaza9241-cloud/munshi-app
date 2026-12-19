"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  History,
  Shield,
  ShieldAlert,
  UserPlus,
  UserCog,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import {
  exportCustomersCsv,
  exportItemsCsv,
  exportLedgerCsv,
  exportSalesCsv,
} from "@/lib/exportCsv";
import { getRoleLabel } from "@/lib/i18n";
import { formatPkr, parsePkrToPaisa } from "@/lib/money";
import { generateId, getOfflineDb } from "@/lib/offline";
import { canExportData, canManageTeam } from "@/lib/permissions";
import type { AuditLogEntry, ShopMember, ShopRole } from "@/types/munshi";

const ROLES: ShopRole[] = ["owner", "manager", "helper"];

export default function SettingsPage() {
  const router = useRouter();
  const {
    dict,
    language,
    shop,
    userId,
    activeRole,
    actorName,
    isDemoMode,
    setDemoRole,
    setActiveShop,
    loading,
  } = useMunshi();

  const [members, setMembers] = useState<ShopMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [thresholdRs, setThresholdRs] = useState("10000");
  const [memberName, setMemberName] = useState("");
  const [memberPhone, setMemberPhone] = useState("");
  const [memberRole, setMemberRole] = useState<ShopRole>("helper");
  const [exportError, setExportError] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    if (!shop || typeof window === "undefined") return;
    const db = getOfflineDb();
    const [list, audits] = await Promise.all([
      db.shopMembers.where("shop_id").equals(shop.id).toArray(),
      db.auditLog.where("shop_id").equals(shop.id).toArray(),
    ]);
    audits.sort((a, b) => b.created_at.localeCompare(a.created_at));
    setMembers(list);
    setAuditLogs(audits.slice(0, 30));
    setThresholdRs(
      String(Math.round((shop.voice_confirm_threshold_paisa ?? 1000000) / 100))
    );
  }, [shop]);

  const handleSaveThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !canManageTeam(activeRole)) return;
    const paisa = parsePkrToPaisa(thresholdRs || "10000") ?? 1000000;
    const updatedShop = {
      ...shop,
      voice_confirm_threshold_paisa: paisa,
      updated_at: new Date().toISOString(),
    };
    await setActiveShop(updatedShop, isDemoMode ? "demo" : "supabase", userId);
  };

  useEffect(() => {
    if (loading) return;
    if (!shop) {
      router.replace(userId ? "/onboarding" : "/login");
      return;
    }
    void loadMembers();
  }, [loading, shop, userId, router, loadMembers]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !memberName.trim() || !canManageTeam(activeRole)) return;

    const db = getOfflineDb();
    const member: ShopMember = {
      id: generateId(),
      shop_id: shop.id,
      user_id: generateId(),
      role: memberRole,
      display_name: memberName.trim(),
      phone: memberPhone.trim() || null,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    await db.shopMembers.put(member);
    setMemberName("");
    setMemberPhone("");
    await loadMembers();
  };

  const handleExport = async (kind: "customers" | "ledger" | "items" | "sales") => {
    if (!shop) return;
    setExportError(null);
    try {
      const db = getOfflineDb();
      const [customers, ledger, items, sales] = await Promise.all([
        db.customers.where("shop_id").equals(shop.id).toArray(),
        db.ledgerEntries.where("shop_id").equals(shop.id).toArray(),
        db.items.where("shop_id").equals(shop.id).toArray(),
        db.sales.where("shop_id").equals(shop.id).toArray(),
      ]);
      const customerNameById = new Map(customers.map((c) => [c.id, c.name]));

      if (kind === "customers") exportCustomersCsv(activeRole, customers);
      if (kind === "ledger") exportLedgerCsv(activeRole, ledger, customerNameById);
      if (kind === "items") exportItemsCsv(activeRole, items);
      if (kind === "sales") exportSalesCsv(activeRole, sales, customerNameById);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Export denied");
    }
  };

  if (loading || !shop) return null;

  const allowExport = canExportData(activeRole);
  const allowTeamManage = canManageTeam(activeRole);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
        <UserCog className="w-6 h-6 text-blue-900" />
        <span>{dict.settings.title}</span>
      </h1>

      {/* Demo Role Switcher */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-base text-gray-900">
          <Shield className="w-5 h-5 text-blue-900" />
          <span>{dict.settings.demoRoleTitle}</span>
        </div>
        <p className="text-xs text-gray-600">{dict.settings.demoRoleDesc}</p>
        <p className="text-xs font-bold text-blue-900">
          {dict.settings.activeUserLabel} {actorName}
        </p>

        <div className="grid grid-cols-3 gap-2">
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => void setDemoRole(r)}
              className={`py-3 px-2 rounded-xl text-xs font-extrabold border transition ${
                activeRole === r
                  ? "bg-blue-900 text-white border-blue-900 shadow-sm"
                  : "bg-gray-50 text-gray-800 border-gray-200"
              }`}
            >
              {getRoleLabel(language, r)}
            </button>
          ))}
        </div>

        <div className="bg-gray-50 rounded-2xl p-3 text-xs text-gray-700 space-y-1">
          <div className="font-bold">{dict.settings.permissionsTitle}</div>
          <p>• {dict.settings.permOwner}</p>
          <p>• {dict.settings.permManager}</p>
          <p>• {dict.settings.permHelper}</p>
        </div>
      </section>

      {/* Team Members */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3">
        <h2 className="font-extrabold text-base text-gray-900">
          {dict.settings.teamTitle} ({members.length})
        </h2>

        <div className="divide-y divide-gray-100">
          {members.map((m) => (
            <div key={m.id} className="py-2.5 flex items-center justify-between text-sm">
              <div>
                <div className="font-bold text-gray-900">{m.display_name}</div>
                {m.phone && <div className="text-xs text-gray-500">{m.phone}</div>}
              </div>
              <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-900 text-xs font-bold">
                {getRoleLabel(language, m.role)}
              </span>
            </div>
          ))}
        </div>

        {allowTeamManage && (
          <form
            onSubmit={handleAddMember}
            className="pt-3 border-t border-gray-100 space-y-2.5"
          >
            <div className="text-xs font-extrabold text-gray-700 flex items-center gap-1">
              <UserPlus className="w-4 h-4" />
              <span>{dict.settings.addMemberTitle}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder={dict.settings.memberNameLabel}
                className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
              />
              <input
                type="tel"
                value={memberPhone}
                onChange={(e) => setMemberPhone(e.target.value)}
                placeholder={dict.settings.memberPhoneLabel}
                className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as ShopRole)}
                className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm bg-white font-semibold"
              >
                <option value="helper">{dict.roles.helper}</option>
                <option value="manager">{dict.roles.manager}</option>
                <option value="owner">{dict.roles.owner}</option>
              </select>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-blue-900 text-white font-bold text-sm"
              >
                {dict.settings.addMemberBtn}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* CSV Backup / Export */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-base text-gray-900">
          <Download className="w-5 h-5 text-blue-900" />
          <span>{dict.settings.backupTitle}</span>
        </div>
        <p className="text-xs text-gray-600">{dict.settings.backupDesc}</p>

        {exportError && (
          <div className="p-3 rounded-xl bg-red-50 text-red-800 text-xs font-bold">
            {exportError}
          </div>
        )}

        {!allowExport ? (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{dict.roles.helperRestricted}</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleExport("customers")}
              className="py-3 px-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>{dict.settings.exportCustomers}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExport("ledger")}
              className="py-3 px-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>{dict.settings.exportLedger}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExport("items")}
              className="py-3 px-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>{dict.settings.exportItems}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExport("sales")}
              className="py-3 px-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>{dict.settings.exportSales}</span>
            </button>
          </div>
        )}
      </section>

      {/* Voice Extra Confirmation Threshold (Owner Only) */}
      {allowTeamManage && (
        <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3">
          <h2 className="font-extrabold text-base text-gray-900">
            {dict.settings.voiceThresholdLabel}
          </h2>
          <form onSubmit={handleSaveThreshold} className="flex gap-2">
            <input
              type="number"
              min="1"
              value={thresholdRs}
              onChange={(e) => setThresholdRs(e.target.value)}
              className="flex-1 rounded-xl border border-gray-300 px-3 py-2.5 text-base font-bold"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-blue-900 text-white font-bold text-sm"
            >
              {dict.settings.saveThresholdBtn}
            </button>
          </form>
        </section>
      )}

      {/* Audit Log Viewer */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-base text-gray-900">
          <History className="w-5 h-5 text-blue-900" />
          <span>
            {dict.settings.auditLogTitle} ({auditLogs.length})
          </span>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-gray-500">{dict.settings.auditLogEmpty}</p>
        ) : (
          <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
            {auditLogs.map((log) => {
              const amtPaisa =
                typeof log.before_data?.amount_paisa === "number"
                  ? log.before_data.amount_paisa
                  : typeof log.after_data?.amount_paisa === "number"
                    ? log.after_data.amount_paisa
                    : null;

              return (
                <div key={log.id} className="py-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-gray-900">
                      {log.action.replace(/_/g, " ")} ({log.entity_type})
                    </span>
                    <span className="text-gray-500">
                      {new Date(log.created_at).toLocaleString("en-PK", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <div className="text-gray-600 flex flex-wrap gap-2">
                    {log.actor_name && (
                      <span className="font-semibold text-blue-900">
                        {log.actor_name}
                      </span>
                    )}
                    {amtPaisa !== null && (
                      <span className="font-bold text-gray-800">
                        • {formatPkr(amtPaisa)}
                      </span>
                    )}
                    {log.reason && <span>• {log.reason}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
