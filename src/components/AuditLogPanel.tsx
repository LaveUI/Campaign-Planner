"use client";

import { History } from "lucide-react";
import type { AuditLogDTO } from "@/lib/types";

interface AuditLogPanelProps {
  logs: AuditLogDTO[];
}

const ACTION_BADGE_STYLES: Record<string, string> = {
  "campaign.launch": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "asset.approve": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "plan.approve": "bg-indigo-50 text-indigo-700 ring-indigo-200",
  "asset.approve_blocked": "bg-rose-50 text-rose-700 ring-rose-200",
  "asset.edit": "bg-amber-50 text-amber-800 ring-amber-200",
  "asset.regenerate": "bg-sky-50 text-sky-700 ring-sky-200",
};

export default function AuditLogPanel({ logs }: AuditLogPanelProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-900">
            Audit Log
          </h2>
        </div>
        <span className="text-xs text-slate-500">{logs.length} events</span>
      </div>

      {logs.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-slate-500">
          No actions logged yet. Create a brief or approve assets to populate
          the audit trail.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Time</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-6 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => {
                const badgeClass =
                  ACTION_BADGE_STYLES[log.action] ||
                  "bg-slate-100 text-slate-700 ring-slate-200";
                return (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-6 py-3 font-mono text-[11px] text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium text-slate-800">
                        {log.actorEmail}
                      </p>
                      <p className="text-[10px] uppercase text-slate-400">
                        {log.actorRole}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ring-1 ${badgeClass}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="max-w-sm truncate px-6 py-3 font-mono text-[11px] text-slate-600">
                      {Object.keys(log.details).length > 0
                        ? JSON.stringify(log.details)
                        : `${log.entityType}:${log.entityId}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
