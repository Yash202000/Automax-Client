import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  EMAIL_INTAKE_QUERY_KEY,
  emailIntakeApi,
  type EarlierEmail,
} from "@/api/emailIntake";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "@/components/ui";
import { Select } from "@/components/form";
import { Button } from "@/ui/button";

/** Needs the earlier email. */
const ALREADY_REPORTED = "already_reported";

interface Props {
  earlier: EarlierEmail[];
  isSaving: boolean;
  onClose: () => void;
  onReject: (_reasonCode: string, _relatedTo?: number) => void;
}

export function RejectEmailModal({
  earlier,
  isSaving,
  onClose,
  onReject,
}: Props) {
  const { t, i18n } = useTranslation();
  const [reason, setReason] = useState("");
  const [relatedTo, setRelatedTo] = useState("");
  const reasons = useQuery({
    queryKey: [...EMAIL_INTAKE_QUERY_KEY, "reject-reasons"],
    queryFn: emailIntakeApi.rejectReasons,
  });
  const needsRelated = reason === ALREADY_REPORTED;

  return (
    <Modal isOpen onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t("mailbox.rejectTitle")}</ModalTitle>
      </ModalHeader>
      <ModalBody className="space-y-4">
        <Select
          label={t("mailbox.reason")}
          required
          value={reason}
          onChange={setReason}
          options={[
            { value: "", label: t("mailbox.selectReason") },
            ...(reasons.data ?? []).map((r) => ({
              value: r.code,
              label: r.label,
            })),
          ]}
          error={reasons.isError ? t("mailbox.loadFailed") : undefined}
        />
        {needsRelated &&
          (earlier.length ? (
            <Select
              label={t("mailbox.relatedEmail")}
              required
              value={relatedTo}
              onChange={setRelatedTo}
              options={[
                { value: "", label: t("mailbox.selectRelated") },
                ...earlier.map((e) => ({
                  value: String(e.id),
                  label: [
                    e.em_ref,
                    new Date(e.received_at).toLocaleDateString(i18n.language),
                    e.subject || t("mailbox.noSubject"),
                  ].join(" · "),
                })),
              ]}
            />
          ) : (
            <p className="text-sm text-[hsl(var(--destructive))]">
              {t("mailbox.noEarlier")}
            </p>
          ))}
      </ModalBody>
      <ModalFooter>
        <Button
          size="xl"
          variant="outline"
          onClick={onClose}
          disabled={isSaving}
        >
          {t("common.cancel")}
        </Button>
        <Button
          size="xl"
          variant="destructive"
          loading={isSaving}
          disabled={!reason || (needsRelated && !relatedTo)}
          onClick={() =>
            onReject(reason, needsRelated ? Number(relatedTo) : undefined)
          }
        >
          {t("mailbox.reject")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
