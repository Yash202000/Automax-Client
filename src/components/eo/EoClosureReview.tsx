import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import { useEoTransitions } from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { eoTransitionBlock } from "../../lib/eoBlocking";
import { flattenRecordValues } from "../../lib/eoFields";
import { eoPercentOf } from "../../lib/eoProgress";
import { EoBlockedReason } from "./EoBlockedReason";
import { EoFieldValue } from "./EoFieldValue";
import { EoProgressMeter } from "./EoProgressSummary";
import { EoStateBadge } from "./EoStateBadge";
import { EoTransitionModal } from "./EoTransitionModal";
import type {
  EoAvailableTransition,
  EoFieldDefinition,
  EoRecord,
  EoWorkflowState,
} from "../../types/eoRecord";

const VERIFY_CODE = "verify";
const NOT_VERIFIED_CODE = "mark_not_verified";
const APPROVE_CODE = "close";
const REJECT_CODE = "reject_closure";
const REVIEW_FIELD_KEYS = [
  "implementation_outcome",
  "final_deliverables",
  "evidence",
];

const primaryButton =
  "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600";
const plainButton =
  "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 enabled:hover:bg-slate-50 dark:enabled:hover:bg-slate-700/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

interface AssignmentSectionProps {
  assignment: EoRecord;
  state?: EoWorkflowState;
  fields: EoFieldDefinition[];
  reviewing: boolean;
}

const AssignmentSection: React.FC<AssignmentSectionProps> = ({
  assignment,
  state,
  fields,
  reviewing,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const [step, setStep] = useState<EoAvailableTransition | null>(null);
  const transitionsQuery = useEoTransitions(reviewing ? assignment.id : "");
  const transitions = transitionsQuery.data?.data ?? [];
  const verify = transitions.find((tr) => tr.code === VERIFY_CODE);
  const fail = transitions.find((tr) => tr.code === NOT_VERIFIED_CODE);
  const verifyBlock = verify ? eoTransitionBlock(verify) : null;

  const values = flattenRecordValues(assignment);
  const verified = state?.code === "verified";
  const failed = !verified && values.verification_result === "not_verified";
  const field = (key: string) => fields.find((f) => f.key === key);
  const labelOf = (f: EoFieldDefinition) =>
    localize(f as unknown as Record<string, unknown>, "label") || f.key;
  const bodyField = field("assigned_body");
  const note =
    typeof values.verification_note === "string"
      ? values.verification_note.trim()
      : "";
  const name =
    localize(assignment as unknown as Record<string, unknown>, "subject") ||
    assignment.subject_en ||
    assignment.subject_ar ||
    "";

  return (
    <section
      aria-label={assignment.reference}
      data-testid="eo-closure-assignment"
      className="rounded-lg border border-slate-200 dark:border-slate-700/60"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700/60">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/eo/eo_assignment/${assignment.id}`}
              className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
            >
              {assignment.reference}
            </Link>
            {verified ? (
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {t("eo.closure.verified", "Verified")}
              </span>
            ) : failed ? (
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                {t("eo.closure.notVerified", "Not Verified")}
              </span>
            ) : state?.code === "completed" && reviewing ? (
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200">
                {t("eo.closure.notReviewed", "Not reviewed yet")}
              </span>
            ) : (
              <EoStateBadge state={state} />
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-600 dark:text-slate-300">
            {name && <span className="break-words">{name}</span>}
            {bodyField && (
              <EoFieldValue
                field={bodyField}
                value={values.assigned_body}
                recordId={assignment.id}
              />
            )}
          </div>
        </div>
        <EoProgressMeter
          label={t("eo.closure.completion", "Completion")}
          value={eoPercentOf(values.completion_rate)}
        />
      </div>

      <dl className="grid grid-cols-1 lg:grid-cols-3 gap-x-8 gap-y-4 px-4 py-4">
        {REVIEW_FIELD_KEYS.map((key) => {
          const def = field(key);
          if (!def) return null;
          return (
            <div key={key} className="min-w-0">
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                {labelOf(def)}
              </dt>
              <dd className="text-sm break-words">
                <EoFieldValue
                  field={def}
                  value={values[key]}
                  recordId={assignment.id}
                />
              </dd>
            </div>
          );
        })}
      </dl>

      {(verified || failed) && note && (
        <p className="px-4 pb-4 text-sm text-slate-700 dark:text-slate-300 break-words">
          <span className="font-medium">
            {t("eo.closure.note", "Executive Office note")}:
          </span>{" "}
          {note}
        </p>
      )}

      {(verify || fail) && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-slate-200 dark:border-slate-700/60">
          {verify && (
            <button
              type="button"
              disabled={!!verifyBlock}
              onClick={() => setStep(verify)}
              className={plainButton}
            >
              <Check
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              {t("eo.closure.markVerified", "Mark Verified")}
            </button>
          )}
          {fail && !failed && (
            <button
              type="button"
              onClick={() => setStep(fail)}
              className={plainButton}
            >
              <X
                className="w-4 h-4 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              {t("eo.closure.markNotVerified", "Mark Not Verified")}
            </button>
          )}
          {verifyBlock && (
            <EoBlockedReason block={verifyBlock} className="basis-full" />
          )}
        </div>
      )}

      {step && (
        <EoTransitionModal
          recordId={assignment.id}
          recordName={`${assignment.reference}${name ? ` — ${name}` : ""}`}
          transitions={transitions}
          transitionsQuery={transitionsQuery}
          fields={fields}
          presetTransitionId={step.id}
          title={
            step.code === VERIFY_CODE
              ? t("eo.closure.markVerified", "Mark Verified")
              : t("eo.closure.markNotVerified", "Mark Not Verified")
          }
          successMessage={t("eo.closure.saved", "Verification saved")}
          isOpen
          onClose={() => setStep(null)}
        />
      )}
    </section>
  );
};

interface EoClosureReviewProps {
  record: EoRecord;
  recordName: string;
  stateCode?: string;
  fields: EoFieldDefinition[];
  assignments: EoRecord[];
  assignmentFields: EoFieldDefinition[];
  stateMap: Map<string, EoWorkflowState>;
  transitions: EoAvailableTransition[];
  transitionsQuery: Pick<
    UseQueryResult<unknown, unknown>,
    "isError" | "isLoading" | "isFetching" | "refetch"
  >;
}

export const EoClosureReview: React.FC<EoClosureReviewProps> = ({
  record,
  recordName,
  stateCode,
  fields,
  assignments,
  assignmentFields,
  stateMap,
  transitions,
  transitionsQuery,
}) => {
  const { t, i18n } = useTranslation();
  const [step, setStep] = useState<EoAvailableTransition | null>(null);
  const stateOf = (a: EoRecord) =>
    a.state_id ? stateMap.get(a.state_id) : undefined;
  const sorted = [...assignments].sort((a, b) =>
    String(a.reference).localeCompare(String(b.reference), undefined, {
      numeric: true,
    }),
  );
  const verifiedCount = assignments.filter(
    (a) => stateOf(a)?.code === "verified",
  ).length;
  const allVerified =
    assignments.length > 0 && verifiedCount === assignments.length;
  const approve = transitions.find((tr) => tr.code === APPROVE_CODE);
  const reject = transitions.find((tr) => tr.code === REJECT_CODE);
  const canApprove = !!approve && allVerified && !eoTransitionBlock(approve);

  return (
    <div className="space-y-4">
      {record.closed_at && (
        <p className="text-sm text-slate-700 dark:text-slate-300">
          <span className="font-medium">
            {t("eo.closure.closedOn", "Closure date")}:
          </span>{" "}
          {new Date(record.closed_at).toLocaleDateString(i18n.language, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </p>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          {t("eo.closure.assignments", "Assignments")}
        </h2>
        <span className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
          {t("eo.closure.count", {
            done: verifiedCount,
            total: assignments.length,
            defaultValue: "{{done}} of {{total}} verified",
          })}
        </span>
      </div>

      {sorted.map((a) => (
        <AssignmentSection
          key={a.id}
          assignment={a}
          state={stateOf(a)}
          fields={assignmentFields}
          reviewing={stateCode === "completed"}
        />
      ))}

      {(approve || reject) && (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-700/60 pt-4">
          {!canApprove && (
            <p
              id="eo-approve-closure-reason"
              className="me-auto text-sm text-slate-600 dark:text-slate-300"
            >
              {t(
                "eo.closure.approveLocked",
                "Closure can be approved once every assignment is Verified.",
              )}
            </p>
          )}
          {reject && (
            <button
              type="button"
              onClick={() => setStep(reject)}
              className={plainButton}
            >
              {t("eo.closure.reject", "Reject Closure")}
            </button>
          )}
          {approve && (
            <button
              type="button"
              disabled={!canApprove}
              aria-describedby={
                canApprove ? undefined : "eo-approve-closure-reason"
              }
              onClick={() => setStep(approve)}
              className={primaryButton}
            >
              {t("eo.closure.approve", "Approve Closure")}
            </button>
          )}
        </div>
      )}

      {step && (
        <EoTransitionModal
          recordId={record.id}
          recordName={recordName}
          transitions={transitions}
          transitionsQuery={transitionsQuery}
          fields={fields}
          presetTransitionId={step.id}
          title={
            step.code === APPROVE_CODE
              ? t("eo.closure.approve", "Approve Closure")
              : t("eo.closure.reject", "Reject Closure")
          }
          successMessage={
            step.code === APPROVE_CODE
              ? t(
                  "eo.closure.approved",
                  "Closure approved. The record is closed.",
                )
              : t(
                  "eo.closure.rejected",
                  "Closure rejected. The record is Active again.",
                )
          }
          isOpen
          onClose={() => setStep(null)}
        />
      )}
    </div>
  );
};

export default EoClosureReview;
