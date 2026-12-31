import { CHANNEL_SPECS } from "./channels";
import type {
  AssetContent,
  ComplianceIssue,
  ComplianceResult,
} from "./types";

/**
 * Counts Unicode code points after trimming outer whitespace so emoji or
 * accented characters don't produce misleading UTF-16 code unit counts.
 */
export function countChars(text: string): number {
  return [...text.trim()].length;
}

interface ClaimRule {
  id: string;
  pattern: RegExp;
  message: string;
  suggestion: string;
}

/**
 * Targeted admission & outcome promise rules designed to catch real
 * compliance violations without flagging benign copy like "guaranteed Q&A time".
 */
const PROHIBITED_CLAIM_RULES: ClaimRule[] = [
  {
    id: "ADMISSION_PROMISE",
    pattern:
      /\b(guarantee[sd]?|assured?|certain|promise[sd]?|automatic|100%\s*chance\s*of)\b[\w\s,-]{0,28}\b(admission|admitted|acceptance|accepted|enrollment|enrolled|spot\s+in\s+the\s+program|seat\s+in\s+the\s+program)\b/i,
    message: "Copy promises or implies guaranteed admission.",
    suggestion:
      "Describe the admissions process objectively (e.g., 'Learn how our admissions committee reviews applications').",
  },
  {
    id: "DIRECT_ADMIT_CLAIM",
    pattern:
      /\b(you\s+will\s+be\s+admitted|get\s+accepted\s+guaranteed|instant\s+admission|no\s+rejection)\b/i,
    message: "Copy implies certain acceptance into the program.",
    suggestion: "Remove certainty language and invite prospects to review eligibility criteria.",
  },
  {
    id: "OUTCOME_JOB_PROMISE",
    pattern:
      /\b(100%\s*(job|career|hiring|employment|placement)|guarantee[sd]?|assured?|promise[sd]?)\b[\w\s,-]{0,24}\b(job|employment|placement|career|promotion|hired|salary|raise|income|roi)\b/i,
    message: "Copy promises guaranteed employment, placement, or salary outcomes.",
    suggestion:
      "Reference career support resources or factual alumni outcomes with context instead of guarantees.",
  },
  {
    id: "OUTCOME_SALARY_CLAIM",
    pattern:
      /\b(double\s+your\s+salary|guaranteed\s+roi|earn\s+\$?\d+[kK]?\+?\s+(guaranteed|assured)|will\s+land\s+a\s+job)\b/i,
    message: "Copy makes an unsubstantiated earnings or job outcome promise.",
    suggestion: "Focus on curriculum skills, faculty mentorship, and career coaching.",
  },
];

function checkTextClaims(
  text: string,
  field: string,
  issues: ComplianceIssue[]
): void {
  if (!text) return;
  for (const rule of PROHIBITED_CLAIM_RULES) {
    const match = text.match(rule.pattern);
    if (match) {
      issues.push({
        ruleId: rule.id,
        severity: "error",
        field,
        message: rule.message,
        matched: match[0],
        suggestion: rule.suggestion,
      });
    }
  }
}

export function runComplianceChecks(content: AssetContent): ComplianceResult {
  const errors: ComplianceIssue[] = [];
  const warnings: ComplianceIssue[] = [];

  if (content.kind === "ad_copy") {
    const spec = CHANNEL_SPECS[content.channel];
    content.headlines.forEach((headline, idx) => {
      const trimmed = headline.trim();
      const len = countChars(trimmed);
      const field = `headlines[${idx}]`;
      if (len === 0) {
        errors.push({
          ruleId: "EMPTY_HEADLINE",
          severity: "error",
          field,
          message: `Headline ${idx + 1} cannot be empty.`,
          suggestion: "Enter a concise headline for this channel.",
        });
      } else if (len > spec.limits.headlineMax) {
        errors.push({
          ruleId: "CHANNEL_HEADLINE_LIMIT",
          severity: "error",
          field,
          message: `${spec.shortLabel} headline ${idx + 1} is ${len} characters (limit: ${spec.limits.headlineMax}).`,
          matched: `${len}/${spec.limits.headlineMax}`,
          suggestion: `Shorten headline ${idx + 1} by ${len - spec.limits.headlineMax} character(s).`,
        });
      } else if (len >= spec.limits.headlineMax - 2) {
        warnings.push({
          ruleId: "HEADLINE_NEAR_LIMIT",
          severity: "warning",
          field,
          message: `Headline ${idx + 1} is close to the ${spec.shortLabel} limit (${len}/${spec.limits.headlineMax}).`,
          suggestion: "Consider keeping a small buffer for ad platform truncation.",
        });
      }
      checkTextClaims(trimmed, field, errors);
    });

    content.descriptions.forEach((description, idx) => {
      const trimmed = description.trim();
      const len = countChars(trimmed);
      const field = `descriptions[${idx}]`;
      if (len === 0) {
        errors.push({
          ruleId: "EMPTY_DESCRIPTION",
          severity: "error",
          field,
          message: `Description ${idx + 1} cannot be empty.`,
          suggestion: "Enter supporting ad copy for this channel.",
        });
      } else if (len > spec.limits.descriptionMax) {
        errors.push({
          ruleId: "CHANNEL_DESCRIPTION_LIMIT",
          severity: "error",
          field,
          message: `${spec.shortLabel} description ${idx + 1} is ${len} characters (limit: ${spec.limits.descriptionMax}).`,
          matched: `${len}/${spec.limits.descriptionMax}`,
          suggestion: `Shorten description ${idx + 1} by ${len - spec.limits.descriptionMax} character(s).`,
        });
      }
      checkTextClaims(trimmed, field, errors);
    });

    checkTextClaims(content.cta, "cta", errors);
  } else if (content.kind === "landing_page") {
    checkTextClaims(content.heroHeadline, "heroHeadline", errors);
    checkTextClaims(content.heroSubheadline, "heroSubheadline", errors);
    checkTextClaims(content.eventSummary, "eventSummary", errors);
    checkTextClaims(content.ctaLabel, "ctaLabel", errors);
    content.highlights.forEach((item, idx) => {
      checkTextClaims(item, `highlights[${idx}]`, errors);
    });
  } else if (content.kind === "registration_form") {
    checkTextClaims(content.title, "title", errors);
    checkTextClaims(content.description, "description", errors);
    checkTextClaims(content.submitLabel, "submitLabel", errors);
    checkTextClaims(content.privacyNote, "privacyNote", errors);

    // Structural check for email-consent field (never just string-matching)
    const hasEmailConsent = content.fields.some(
      (f) =>
        f.type === "consent" &&
        (f.key === "email_consent" ||
          /email/i.test(f.key) ||
          /email/i.test(f.label))
    );

    if (!hasEmailConsent) {
      errors.push({
        ruleId: "MISSING_EMAIL_CONSENT",
        severity: "error",
        field: "fields",
        message: "Registration form must include an email-consent field.",
        suggestion:
          "Add a consent field (type: consent, key: email_consent) asking permission to send event and admissions updates via email.",
      });
    }

    const hasEmailInput = content.fields.some((f) => f.type === "email");
    if (!hasEmailInput) {
      errors.push({
        ruleId: "MISSING_EMAIL_INPUT",
        severity: "error",
        field: "fields",
        message: "Registration form must include an email address input field.",
        suggestion: "Add a required email field so registrants can receive joining details.",
      });
    }

    content.fields.forEach((f, idx) => {
      checkTextClaims(f.label, `fields[${idx}].label`, errors);
    });
  }

  return {
    passed: errors.length === 0,
    errors,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}
