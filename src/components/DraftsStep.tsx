"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  RefreshCw,
  Save,
  ShieldCheck,
  X,
  ArrowRight,
  Plus,
  Trash2,
} from "lucide-react";
import { CHANNEL_SPECS } from "@/lib/channels";
import { countChars } from "@/lib/compliance";
import type {
  AssetContent,
  AssetDTO,
  CampaignDTO,
  ComplianceResult,
  FormField,
} from "@/lib/types";

interface DraftsStepProps {
  campaign: CampaignDTO;
  assets: AssetDTO[];
  busy: boolean;
  onEditAsset: (assetId: string, content: AssetContent) => Promise<void>;
  onRegenerateAsset: (assetId: string) => Promise<void>;
  onApproveAsset: (
    assetId: string
  ) => Promise<{ ok: boolean; error?: string; checks?: ComplianceResult }>;
  onGoToLaunch: () => void;
}

export default function DraftsStep({
  campaign,
  assets,
  busy,
  onEditAsset,
  onRegenerateAsset,
  onApproveAsset,
  onGoToLaunch,
}: DraftsStepProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState<AssetContent | null>(null);
  const [inlineError, setInlineError] = useState<Record<string, string>>({});

  const isLaunched = campaign.status === "launched";
  const approvedCount = assets.filter((a) => a.status === "approved").length;
  const allApproved = assets.length > 0 && approvedCount === assets.length;

  function startEdit(asset: AssetDTO) {
    setEditingId(asset.id);
    setDraftContent(structuredClone(asset.content));
    setInlineError((prev) => ({ ...prev, [asset.id]: "" }));
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftContent(null);
  }

  async function saveEdit(assetId: string) {
    if (!draftContent) return;
    await onEditAsset(assetId, draftContent);
    setEditingId(null);
    setDraftContent(null);
  }

  async function handleApprove(assetId: string) {
    const res = await onApproveAsset(assetId);
    if (!res.ok && res.error) {
      setInlineError((prev) => ({ ...prev, [assetId]: res.error! }));
    } else {
      setInlineError((prev) => ({ ...prev, [assetId]: "" }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Step 3 — Draft Assets &amp; Compliance Checks
          </h2>
          <p className="text-sm text-slate-500">
            Review, edit, regenerate, and approve every asset. Server checks
            block over-limit copy, admission/outcome promises, and missing email
            consent.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              allApproved
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            {approvedCount} / {assets.length} Approved
          </span>
          <button
            type="button"
            disabled={!allApproved}
            onClick={onGoToLaunch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Proceed to Launch
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {assets.map((asset) => {
          const isEditing = editingId === asset.id && draftContent !== null;
          const hasErrors = !asset.checks.passed;
          const errMsg = inlineError[asset.id];

          return (
            <div
              key={asset.id}
              className={`rounded-2xl border bg-white p-6 shadow-sm transition ${
                asset.status === "approved"
                  ? "border-emerald-200"
                  : hasErrors
                    ? "border-rose-200"
                    : "border-slate-200"
              }`}
            >
              {/* Asset Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {asset.title}
                    </h3>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      v{asset.version}
                    </span>
                    <span className="rounded bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-500">
                      {asset.generatorSource}
                    </span>
                    {asset.status === "approved" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approved
                      </span>
                    ) : hasErrors ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Blocked ({asset.checks.errors.length})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                        Needs Approval
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Updated by {asset.updatedBy} ·{" "}
                    {new Date(asset.updatedAt).toLocaleString()}
                  </p>
                </div>

                {!isLaunched && !isEditing && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEdit(asset)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRegenerateAsset(asset.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Regenerate
                    </button>
                    <button
                      type="button"
                      disabled={busy || asset.status === "approved"}
                      onClick={() => handleApprove(asset.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {asset.status === "approved" ? "Approved" : "Approve"}
                    </button>
                  </div>
                )}
              </div>

              {/* Compliance Errors / Warnings */}
              {(asset.checks.errors.length > 0 || errMsg) && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5">
                  <p className="text-xs font-semibold text-rose-800">
                    Approval Blocked by Server Compliance Checks
                  </p>
                  {errMsg && (
                    <p className="mt-1 text-xs text-rose-700">{errMsg}</p>
                  )}
                  <ul className="mt-2 space-y-1.5">
                    {asset.checks.errors.map((err, i) => (
                      <li key={i} className="text-xs text-rose-800">
                        <span className="font-mono text-[11px] font-semibold">
                          [{err.ruleId}]
                        </span>{" "}
                        {err.message}{" "}
                        <span className="text-rose-600">— {err.suggestion}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {asset.checks.warnings.length > 0 &&
                asset.checks.errors.length === 0 && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    {asset.checks.warnings.map((w, i) => (
                      <div key={i}>• {w.message}</div>
                    ))}
                  </div>
                )}

              {/* Asset Body: Read vs Edit */}
              <div className="mt-4">
                {!isEditing ? (
                  <AssetPreview content={asset.content} />
                ) : (
                  <AssetEditor
                    content={draftContent}
                    onChange={setDraftContent}
                    onSave={() => saveEdit(asset.id)}
                    onCancel={cancelEdit}
                    busy={busy}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AssetPreview({ content }: { content: AssetContent }) {
  if (content.kind === "ad_copy") {
    const spec = CHANNEL_SPECS[content.channel];
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Headlines (limit {spec.limits.headlineMax} chars)
          </p>
          {content.headlines.map((h, i) => {
            const len = countChars(h);
            const over = len > spec.limits.headlineMax;
            return (
              <div
                key={i}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
              >
                <span className="text-sm font-medium text-slate-900">{h}</span>
                <span
                  className={`shrink-0 font-mono text-[11px] font-medium ${
                    over ? "text-rose-600" : "text-slate-400"
                  }`}
                >
                  {len}/{spec.limits.headlineMax}
                </span>
              </div>
            );
          })}
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Descriptions (limit {spec.limits.descriptionMax} chars)
          </p>
          {content.descriptions.map((d, i) => {
            const len = countChars(d);
            const over = len > spec.limits.descriptionMax;
            return (
              <div
                key={i}
                className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
              >
                <p className="text-sm text-slate-700">{d}</p>
                <p
                  className={`mt-1 text-right font-mono text-[11px] font-medium ${
                    over ? "text-rose-600" : "text-slate-400"
                  }`}
                >
                  {len}/{spec.limits.descriptionMax}
                </p>
              </div>
            );
          })}
          <p className="pt-1 text-xs text-slate-500">
            CTA:{" "}
            <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
              {content.cta}
            </span>
          </p>
        </div>
      </div>
    );
  }

  if (content.kind === "landing_page") {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
        <p className="mb-2 font-mono text-[11px] text-slate-400">
          https://connected.example.edu/events/{content.slug}
        </p>
        <h4 className="text-lg font-bold text-slate-900">
          {content.heroHeadline}
        </h4>
        <p className="mt-1 text-sm text-indigo-700">{content.heroSubheadline}</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {content.eventSummary}
        </p>
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {content.highlights.map((h, i) => (
            <li
              key={i}
              className="flex items-start gap-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-200"
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
              {h}
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <span className="inline-block rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white">
            {content.ctaLabel}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
      <h4 className="text-base font-semibold text-slate-900">{content.title}</h4>
      <p className="mt-1 text-xs text-slate-600">{content.description}</p>
      <div className="mt-4 space-y-2.5">
        {content.fields.map((field) => (
          <div
            key={field.key}
            className={`flex items-center justify-between rounded-lg bg-white px-3.5 py-2 text-xs ring-1 ${
              field.type === "consent"
                ? "ring-emerald-200 bg-emerald-50/40"
                : "ring-slate-200"
            }`}
          >
            <div>
              <span className="font-medium text-slate-800">{field.label}</span>
              {field.required && (
                <span className="ml-1 text-rose-500">*</span>
              )}
            </div>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
              {field.type} ({field.key})
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-slate-500">{content.privacyNote}</p>
    </div>
  );
}

function AssetEditor({
  content,
  onChange,
  onSave,
  onCancel,
  busy,
}: {
  content: AssetContent;
  onChange: (next: AssetContent) => void;
  onSave: () => void;
  onCancel: () => void;
  busy: boolean;
}) {
  return (
    <div className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
      <p className="text-xs font-medium text-indigo-800">
        Editing resets approval status back to <strong>draft</strong> and
        re-runs server compliance checks on save.
      </p>

      {content.kind === "ad_copy" && (() => {
        const spec = CHANNEL_SPECS[content.channel];
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Headlines (max {spec.limits.headlineMax} chars)
              </p>
              {content.headlines.map((h, idx) => {
                const len = countChars(h);
                return (
                  <div key={idx}>
                    <input
                      type="text"
                      value={h}
                      onChange={(e) => {
                        const next = [...content.headlines];
                        next[idx] = e.target.value;
                        onChange({ ...content, headlines: next });
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                    />
                    <p
                      className={`mt-0.5 text-right font-mono text-[11px] ${
                        len > spec.limits.headlineMax
                          ? "font-semibold text-rose-600"
                          : "text-slate-500"
                      }`}
                    >
                      {len}/{spec.limits.headlineMax}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Descriptions (max {spec.limits.descriptionMax} chars)
              </p>
              {content.descriptions.map((d, idx) => {
                const len = countChars(d);
                return (
                  <div key={idx}>
                    <textarea
                      rows={2}
                      value={d}
                      onChange={(e) => {
                        const next = [...content.descriptions];
                        next[idx] = e.target.value;
                        onChange({ ...content, descriptions: next });
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                    />
                    <p
                      className={`mt-0.5 text-right font-mono text-[11px] ${
                        len > spec.limits.descriptionMax
                          ? "font-semibold text-rose-600"
                          : "text-slate-500"
                      }`}
                    >
                      {len}/{spec.limits.descriptionMax}
                    </p>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                CTA Button
              </label>
              <input
                type="text"
                value={content.cta}
                onChange={(e) => onChange({ ...content, cta: e.target.value })}
                className="w-60 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
              />
            </div>
          </div>
        );
      })()}

      {content.kind === "landing_page" && (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Hero Headline
            </label>
            <input
              type="text"
              value={content.heroHeadline}
              onChange={(e) =>
                onChange({ ...content, heroHeadline: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Hero Subheadline
            </label>
            <input
              type="text"
              value={content.heroSubheadline}
              onChange={(e) =>
                onChange({ ...content, heroSubheadline: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Event Summary
            </label>
            <textarea
              rows={3}
              value={content.eventSummary}
              onChange={(e) =>
                onChange({ ...content, eventSummary: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      )}

      {content.kind === "registration_form" && (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Form Title
            </label>
            <input
              type="text"
              value={content.title}
              onChange={(e) => onChange({ ...content, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">Fields</p>
              <button
                type="button"
                onClick={() => {
                  const hasConsent = content.fields.some(
                    (f) => f.key === "email_consent"
                  );
                  const newField: FormField = hasConsent
                    ? {
                        key: `field_${content.fields.length + 1}`,
                        label: "Additional note",
                        type: "text",
                        required: false,
                      }
                    : {
                        key: "email_consent",
                        label:
                          "I consent to receive event reminders and admissions updates via email from Connected University.",
                        type: "consent",
                        required: true,
                      };
                  onChange({
                    ...content,
                    fields: [...content.fields, newField],
                  });
                }}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
              >
                <Plus className="h-3 w-3" />
                {content.fields.some((f) => f.key === "email_consent")
                  ? "Add Field"
                  : "Restore Email Consent Field"}
              </button>
            </div>
            {content.fields.map((field, idx) => (
              <div
                key={`${field.key}-${idx}`}
                className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-2 ring-1 ring-slate-200"
              >
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) => {
                    const next = [...content.fields];
                    next[idx] = { ...field, label: e.target.value };
                    onChange({ ...content, fields: next });
                  }}
                  className="min-w-[200px] flex-1 rounded border border-slate-200 px-2 py-1 text-xs"
                />
                <span className="rounded bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-600">
                  {field.type}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onChange({
                      ...content,
                      fields: content.fields.filter((_, i) => i !== idx),
                    });
                  }}
                  title="Remove field"
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={busy}
          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          Save Changes
        </button>
      </div>
    </div>
  );
}
