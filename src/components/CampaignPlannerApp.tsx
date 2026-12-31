"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FileText,
  Layers,
  ListChecks,
  Plus,
  Rocket,
  Sparkles,
  UserCheck,
  Lock,
  History,
} from "lucide-react";
import type {
  AssetContent,
  CampaignBriefInput,
  CampaignDTO,
  CampaignDetailDTO,
  ComplianceResult,
  SessionUser,
  UserRole,
} from "@/lib/types";
import Header from "./Header";
import AdmissionsBlockedView from "./AdmissionsBlockedView";
import BriefStep from "./BriefStep";
import RecommendationsStep from "./RecommendationsStep";
import DraftsStep from "./DraftsStep";
import LaunchStep from "./LaunchStep";
import AuditLogPanel from "./AuditLogPanel";

type TabId = "brief" | "recommendations" | "drafts" | "launch" | "audit";

export default function CampaignPlannerApp() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [provider, setProvider] = useState<string>("template");
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [toast, setToast] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [blockedApiMsg, setBlockedApiMsg] = useState<string | null>(null);

  const [campaigns, setCampaigns] = useState<CampaignDTO[]>([]);
  const [detail, setDetail] = useState<CampaignDetailDTO | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("brief");

  const flash = useCallback((type: "error" | "success", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadCampaignDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/campaigns/${id}`, { cache: "no-store" });
    if (!res.ok) throw new Error((await res.json()).error || "Failed to load");
    const data = (await res.json()) as CampaignDetailDTO;
    setDetail(data);
    return data;
  }, []);

  const loadWorkspace = useCallback(
    async (sessionUser: SessionUser) => {
      if (sessionUser.role !== "marketing") {
        // Intentionally verify server-side 403 block and surface the status message.
        const probe = await fetch("/api/campaigns", { cache: "no-store" });
        const body = await probe.json().catch(() => ({}));
        setBlockedApiMsg(`${probe.status} — ${body.error || "Forbidden"}`);
        setCampaigns([]);
        setDetail(null);
        return;
      }

      setBlockedApiMsg(null);
      const res = await fetch("/api/campaigns", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        flash("error", err.error || "Failed to fetch campaigns");
        return;
      }
      const data = (await res.json()) as { campaigns: CampaignDTO[] };
      setCampaigns(data.campaigns);

      if (data.campaigns.length > 0) {
        const loaded = await loadCampaignDetail(data.campaigns[0].id);
        if (loaded.campaign.status === "launched") setActiveTab("launch");
        else if (loaded.assets.length > 0) setActiveTab("drafts");
        else if (loaded.options.length > 0) setActiveTab("recommendations");
        else setActiveTab("brief");
      } else {
        setDetail(null);
        setActiveTab("brief");
      }
    },
    [flash, loadCampaignDetail]
  );

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const data = (await res.json()) as {
          user: SessionUser | null;
          provider: string;
        };
        setProvider(data.provider || "template");
        setUser(data.user);
        if (data.user) {
          await loadWorkspace(data.user);
        }
      } catch {
        flash("error", "Unable to initialize session.");
      } finally {
        setBooting(false);
      }
    })();
  }, [flash, loadWorkspace]);

  async function handleSwitchRole(role: UserRole) {
    setSwitching(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await res.json()) as { user: SessionUser };
      setUser(data.user);
      await loadWorkspace(data.user);
    } finally {
      setSwitching(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/session", { method: "DELETE" });
    setUser(null);
    setCampaigns([]);
    setDetail(null);
  }

  async function handleSaveAndRecommend(brief: CampaignBriefInput) {
    setBusy(true);
    try {
      let campaignId = detail?.campaign.id;
      if (!campaignId) {
        const res = await fetch("/api/campaigns", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(brief),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save brief");
        campaignId = data.campaign.id;
      } else {
        const res = await fetch(`/api/campaigns/${campaignId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(brief),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update brief");
      }

      const recRes = await fetch(`/api/campaigns/${campaignId}/recommendations`, {
        method: "POST",
      });
      const recData = await recRes.json();
      if (!recRes.ok) {
        throw new Error(recData.error || "Failed to generate recommendations");
      }

      setDetail(recData as CampaignDetailDTO);
      const listRes = await fetch("/api/campaigns", { cache: "no-store" });
      if (listRes.ok) {
        const list = (await listRes.json()) as { campaigns: CampaignDTO[] };
        setCampaigns(list.campaigns);
      }
      setActiveTab("recommendations");
      flash("success", "Recommendations generated from brief.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateOption(
    optionId: string,
    patch: { selected?: boolean; allocatedBudget?: number }
  ) {
    if (!detail) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/campaigns/${detail.campaign.id}/options/${optionId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update option");
      setDetail(data as CampaignDetailDTO);
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegeneratePlan() {
    if (!detail) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/campaigns/${detail.campaign.id}/recommendations`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset plan");
      setDetail(data as CampaignDetailDTO);
      flash("success", "Recommendations reset.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveAndGenerateDrafts() {
    if (!detail) return;
    setBusy(true);
    try {
      const approveRes = await fetch(
        `/api/campaigns/${detail.campaign.id}/approve-plan`,
        { method: "POST" }
      );
      const approveData = await approveRes.json();
      if (!approveRes.ok) {
        throw new Error(approveData.error || "Failed to approve plan");
      }

      const draftRes = await fetch(
        `/api/campaigns/${detail.campaign.id}/drafts`,
        { method: "POST" }
      );
      const draftData = await draftRes.json();
      if (!draftRes.ok) {
        throw new Error(draftData.error || "Failed to generate drafts");
      }

      setDetail(draftData as CampaignDetailDTO);
      setActiveTab("drafts");
      flash("success", "Plan approved and drafts generated.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleEditAsset(assetId: string, content: AssetContent) {
    setBusy(true);
    try {
      const res = await fetch(`/api/assets/${assetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save edits");
      setDetail(data.campaign as CampaignDetailDTO);
      flash(
        "success",
        "Asset saved. Approval reset to draft and compliance checks refreshed."
      );
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Edit failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerateAsset(assetId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/assets/${assetId}/regenerate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to regenerate asset");
      setDetail(data.campaign as CampaignDetailDTO);
      flash("success", "Asset regenerated.");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Regenerate failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveAsset(
    assetId: string
  ): Promise<{ ok: boolean; error?: string; checks?: ComplianceResult }> {
    setBusy(true);
    try {
      const res = await fetch(`/api/assets/${assetId}/approve`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        if (detail) await loadCampaignDetail(detail.campaign.id);
        flash("error", data.error || "Approval blocked by checks.");
        return { ok: false, error: data.error, checks: data.checks };
      }
      setDetail(data.campaign as CampaignDetailDTO);
      flash("success", "Asset approved.");
      return { ok: true };
    } finally {
      setBusy(false);
    }
  }

  async function handleLaunch() {
    if (!detail) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${detail.campaign.id}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Launch blocked");
      setDetail(data as CampaignDetailDTO);
      setActiveTab("launch");
      flash("success", "Campaign launched (simulated)!");
    } catch (err) {
      flash("error", err instanceof Error ? err.message : "Launch failed");
    } finally {
      setBusy(false);
    }
  }

  function startNewCampaign() {
    setDetail(null);
    setActiveTab("brief");
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading EDMO 360 Campaign Planner…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Header
        user={user}
        provider={provider}
        switching={switching}
        onSwitchRole={handleSwitchRole}
        onSignOut={handleSignOut}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
              toast.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-900"
                : "border-emerald-200 bg-emerald-50 text-emerald-900"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {!user ? (
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              EDMO 360 Campaign Planner
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Sign in with a fictional <strong>Connected University</strong>{" "}
              demo account to test role-based access and the campaign approval
              workflow.
            </p>
            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={switching}
                onClick={() => handleSwitchRole("marketing")}
                className="flex w-full items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3.5 text-left transition hover:bg-indigo-100"
              >
                <div>
                  <p className="text-sm font-semibold text-indigo-900">
                    Maya Chen — Marketing
                  </p>
                  <p className="text-xs text-indigo-700">
                    maya.chen@example.edu · Full planner access
                  </p>
                </div>
                <UserCheck className="h-5 w-5 text-indigo-600" />
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleSwitchRole("admissions_advisor")}
                className="flex w-full items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3.5 text-left transition hover:bg-amber-100"
              >
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    Alex Rivera — Admissions Advisor
                  </p>
                  <p className="text-xs text-amber-700">
                    alex.rivera@example.edu · Blocked (UI &amp; API 403)
                  </p>
                </div>
                <Lock className="h-5 w-5 text-amber-600" />
              </button>
            </div>
          </div>
        </div>
      ) : user.role === "admissions_advisor" ? (
        <AdmissionsBlockedView
          user={user}
          apiStatusMessage={blockedApiMsg}
          onSwitchToMarketing={() => handleSwitchRole("marketing")}
        />
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          {/* Campaign switcher bar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {campaigns.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => loadCampaignDetail(c.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    detail?.campaign.id === c.id
                      ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {c.title}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={startNewCampaign}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              New Campaign Brief
            </button>
          </div>

          {/* Workflow stepper tabs */}
          <nav className="mb-6 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
            {[
              { id: "brief" as const, label: "1. Brief", icon: FileText, enabled: true },
              {
                id: "recommendations" as const,
                label: "2. Recommendations",
                icon: Layers,
                enabled: Boolean(detail && detail.options.length > 0),
              },
              {
                id: "drafts" as const,
                label: "3. Drafts & Checks",
                icon: ListChecks,
                enabled: Boolean(detail && detail.assets.length > 0),
              },
              {
                id: "launch" as const,
                label: "4. Launch",
                icon: Rocket,
                enabled: Boolean(detail && detail.assets.length > 0),
              },
              {
                id: "audit" as const,
                label: "Audit Log",
                icon: History,
                enabled: Boolean(detail),
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={!tab.enabled}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-sm"
                      : tab.enabled
                        ? "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        : "cursor-not-allowed text-slate-300"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Active Step */}
          {activeTab === "brief" && (
            <BriefStep
              campaign={detail?.campaign ?? null}
              busy={busy}
              onSaveAndRecommend={handleSaveAndRecommend}
            />
          )}

          {activeTab === "recommendations" && detail && (
            <RecommendationsStep
              campaign={detail.campaign}
              options={detail.options}
              busy={busy}
              onUpdateOption={handleUpdateOption}
              onRegeneratePlan={handleRegeneratePlan}
              onApproveAndGenerateDrafts={handleApproveAndGenerateDrafts}
            />
          )}

          {activeTab === "drafts" && detail && (
            <DraftsStep
              campaign={detail.campaign}
              assets={detail.assets}
              busy={busy}
              onEditAsset={handleEditAsset}
              onRegenerateAsset={handleRegenerateAsset}
              onApproveAsset={handleApproveAsset}
              onGoToLaunch={() => setActiveTab("launch")}
            />
          )}

          {activeTab === "launch" && detail && (
            <LaunchStep
              campaign={detail.campaign}
              assets={detail.assets}
              launchRecord={detail.launchRecord}
              busy={busy}
              onLaunch={handleLaunch}
            />
          )}

          {activeTab === "audit" && detail && (
            <AuditLogPanel logs={detail.auditLogs} />
          )}
        </main>
      )}
    </div>
  );
}
