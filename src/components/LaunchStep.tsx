"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Rocket,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import type { AssetDTO, CampaignDTO, LaunchRecordDTO } from "@/lib/types";

interface LaunchStepProps {
  campaign: CampaignDTO;
  assets: AssetDTO[];
  launchRecord: LaunchRecordDTO | null;
  busy: boolean;
  onLaunch: () => Promise<void>;
}

export default function LaunchStep({
  campaign,
  assets,
  launchRecord,
  busy,
  onLaunch,
}: LaunchStepProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const unapproved = assets.filter((a) => a.status !== "approved");
  const failing = assets.filter((a) => !a.checks.passed);
  const canLaunch =
    campaign.status === "drafts_ready" &&
    assets.length > 0 &&
    unapproved.length === 0 &&
    failing.length === 0;

  if (campaign.status === "launched" && launchRecord) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                Simulated Launch Complete
              </span>
              <h2 className="mt-2 text-xl font-bold text-slate-900">
                {campaign.title} is live
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Launched by <strong>{launchRecord.launchedBy}</strong> on{" "}
                {new Date(launchRecord.launchedAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-xs text-slate-500">Total Paid Budget</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                ${launchRecord.summary.totalPaidBudget.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-xs text-slate-500">Projected Registrations</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {launchRecord.summary.totalEstimatedRegistrations.toLocaleString()}{" "}
                <span className="text-xs font-normal text-slate-500">
                  / {launchRecord.summary.goal} goal
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-xs text-slate-500">Assets Live</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {launchRecord.summary.assetsCount}
              </p>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-slate-900">
              What Went Live
            </h3>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {launchRecord.summary.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="font-medium text-slate-800">
                      {item.label}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-500">
                      {item.type.replace("_", " ")}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {typeof item.estimatedRegistrations === "number" && (
                      <span>Est. {item.estimatedRegistrations} regs</span>
                    )}
                    {item.url && (
                      <span className="inline-flex items-center gap-1 font-mono text-indigo-600">
                        {item.url}
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-lg font-semibold text-slate-900">
        Step 4 — Launch Confirmation
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Campaigns can only launch once every generated asset is approved and
        passes all compliance checks on the server.
      </p>

      <div className="mt-6 space-y-3">
        <ChecklistRow
          ok={
            campaign.status === "plan_approved" ||
            campaign.status === "drafts_ready"
          }
          label="Campaign plan approved"
        />
        <ChecklistRow
          ok={assets.length > 0 && unapproved.length === 0}
          label={`All assets approved (${assets.length - unapproved.length}/${assets.length})`}
        />
        <ChecklistRow
          ok={assets.length > 0 && failing.length === 0}
          label="Zero compliance check errors across all assets"
        />
      </div>

      {!canLaunch && unapproved.length > 0 && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Still awaiting approval:</p>
            <p className="mt-1">
              {unapproved.map((a) => a.title).join(", ")}
            </p>
          </div>
        </div>
      )}

      <div className="mt-7 flex items-center justify-end border-t border-slate-100 pt-5">
        <button
          type="button"
          disabled={!canLaunch || busy}
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Rocket className="h-4 w-4" />
          Launch Campaigns (Simulated)
        </button>
      </div>

      {/* Explicit Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">
              Confirm Simulated Launch
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              You are about to launch <strong>{campaign.title}</strong> with{" "}
              <strong>{assets.length} approved assets</strong>. All actions are
              recorded in the audit log. No real ad spend occurs.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await onLaunch();
                  setConfirmOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Rocket className="h-3.5 w-3.5" />
                {busy ? "Launching…" : "Yes, Launch Now"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ChecklistRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 text-sm">
      {ok ? (
        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
      ) : (
        <AlertTriangle className="h-4 w-4 text-amber-500" />
      )}
      <span className={ok ? "text-slate-800" : "text-slate-600"}>{label}</span>
    </div>
  );
}
