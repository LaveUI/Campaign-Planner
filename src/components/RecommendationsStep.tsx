"use client";

import { useState } from "react";
import { CheckCircle2, RefreshCw, ArrowRight, TrendingUp } from "lucide-react";
import type { CampaignDTO, CampaignOptionDTO } from "@/lib/types";

interface RecommendationsStepProps {
  campaign: CampaignDTO;
  options: CampaignOptionDTO[];
  busy: boolean;
  onUpdateOption: (
    optionId: string,
    patch: { selected?: boolean; allocatedBudget?: number }
  ) => Promise<void>;
  onRegeneratePlan: () => Promise<void>;
  onApproveAndGenerateDrafts: () => Promise<void>;
}

export default function RecommendationsStep({
  campaign,
  options,
  busy,
  onUpdateOption,
  onRegeneratePlan,
  onApproveAndGenerateDrafts,
}: RecommendationsStepProps) {
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});
  const isLaunched = campaign.status === "launched";

  const selectedOptions = options.filter((o) => o.selected);
  const totalEstimated = selectedOptions.reduce(
    (sum, o) => sum + o.estimatedRegistrations,
    0
  );
  const totalPaidAllocated = selectedOptions
    .filter((o) => o.isPaid)
    .reduce((sum, o) => sum + o.allocatedBudget, 0);

  const goalPct =
    campaign.registrationGoal > 0
      ? Math.min(100, Math.round((totalEstimated / campaign.registrationGoal) * 100))
      : 0;
  const overBudget = totalPaidAllocated > campaign.paidBudget;
  const meetsGoal = totalEstimated >= campaign.registrationGoal;

  return (
    <div className="space-y-6">
      {/* Summary metrics bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Projected Registrations
            </span>
            <TrendingUp
              className={`h-4 w-4 ${meetsGoal ? "text-emerald-600" : "text-amber-500"}`}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {totalEstimated.toLocaleString()}
            </span>
            <span className="text-sm text-slate-500">
              / {campaign.registrationGoal.toLocaleString()} goal
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                meetsGoal ? "bg-emerald-500" : "bg-indigo-500"
              }`}
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {meetsGoal
              ? `Meets goal (+${totalEstimated - campaign.registrationGoal} buffer)`
              : `${campaign.registrationGoal - totalEstimated} registrations below goal`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Selected Paid Budget
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold ${overBudget ? "text-rose-600" : "text-slate-900"}`}
            >
              ${totalPaidAllocated.toLocaleString()}
            </span>
            <span className="text-sm text-slate-500">
              / ${campaign.paidBudget.toLocaleString()} cap
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {overBudget
              ? `Over brief paid budget by $${(totalPaidAllocated - campaign.paidBudget).toLocaleString()}`
              : `$${(campaign.paidBudget - totalPaidAllocated).toLocaleString()} remaining in paid budget`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Channels Selected
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {selectedOptions.length}
            </span>
            <span className="text-sm text-slate-500">
              / {options.length} options
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Plan status:{" "}
            <span className="font-medium text-slate-800">
              {campaign.status === "plan_approved" ||
              campaign.status === "drafts_ready" ||
              campaign.status === "launched"
                ? "Approved"
                : "Awaiting Approval"}
            </span>
          </p>
        </div>
      </div>

      {/* Options list */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Step 2 — Recommended Campaign Mix
            </h2>
            <p className="text-sm text-slate-500">
              Pick the channels you want to include, tune budgets, and approve
              the plan to generate drafts.
            </p>
          </div>
          {!isLaunched && (
            <button
              type="button"
              disabled={busy}
              onClick={onRegeneratePlan}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Recommendations
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {options.map((opt) => {
            const draftVal =
              budgetDrafts[opt.id] ?? String(Math.round(opt.allocatedBudget));
            return (
              <div
                key={opt.id}
                className={`flex flex-col gap-4 px-6 py-5 transition sm:flex-row sm:items-start sm:justify-between ${
                  opt.selected ? "bg-white" : "bg-slate-50/70 opacity-75"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <input
                    type="checkbox"
                    disabled={isLaunched || busy}
                    checked={opt.selected}
                    onChange={(e) =>
                      onUpdateOption(opt.id, { selected: e.target.checked })
                    }
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {opt.label}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          opt.isPaid
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {opt.isPaid ? "Paid Media" : "Owned Channel"}
                      </span>
                      {opt.approved && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Approved
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      <span className="font-medium text-slate-700">
                        Audience:
                      </span>{" "}
                      {opt.audience}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{opt.rationale}</p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-4 pl-7 sm:pl-0">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      {opt.isPaid ? "Budget (USD)" : "Est. Ops Cost"}
                    </label>
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-slate-400">$</span>
                      <input
                        type="number"
                        min={0}
                        step={25}
                        disabled={isLaunched || busy}
                        value={draftVal}
                        onChange={(e) =>
                          setBudgetDrafts((prev) => ({
                            ...prev,
                            [opt.id]: e.target.value,
                          }))
                        }
                        onBlur={async () => {
                          const parsed = Number(draftVal);
                          if (
                            Number.isFinite(parsed) &&
                            parsed >= 0 &&
                            parsed !== opt.allocatedBudget
                          ) {
                            await onUpdateOption(opt.id, {
                              allocatedBudget: parsed,
                            });
                          }
                          setBudgetDrafts((prev) => {
                            const next = { ...prev };
                            delete next[opt.id];
                            return next;
                          });
                        }}
                        className="w-24 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
                      />
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      CPR: ${opt.cpr}/reg
                    </p>
                  </div>

                  <div className="w-24 text-right">
                    <p className="text-[11px] font-medium text-slate-500">
                      Est. Regs
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      {opt.estimatedRegistrations}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {opt.isPaid ? "budget ÷ CPR" : "baseline ÷ CPR"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {!isLaunched && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
            <p className="text-xs text-slate-500">
              Approving the plan locks your selected channels and generates ad
              copy, 1 landing page, and 1 registration form.
            </p>
            <button
              type="button"
              disabled={busy || selectedOptions.length === 0}
              onClick={onApproveAndGenerateDrafts}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? "Processing…" : "Approve Plan & Generate Drafts"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
