import { useTranslation } from "react-i18next";
import { AlertTriangle, RotateCcw, Save } from "lucide-react";
import type { MailboxAttachment, MailboxConversation } from "@/api/emailIntake";
import type {
  IncidentDraft,
  IncidentDraftSaveRequest,
} from "@/api/incidentDrafts";
import type { useEmailAttachments } from "@/hooks/useEmailAttachments";
import { AttachmentFileRow } from "@/components/attachments/AttachmentUpload";
import { Button } from "@/ui/button";

export interface EmailDraftSource {
  email: MailboxConversation;
  text: string;
  files: MailboxAttachment[];
  createDraft: (_body: IncidentDraftSaveRequest) => Promise<IncidentDraft>;
  /** Called once all files are uploaded. */
  onSaved: (_draft: IncidentDraft) => void;
  onClose: () => void;
  isFinishing: boolean;
  changed: boolean;
}

export function EmailFileRows({
  files,
}: {
  files: ReturnType<typeof useEmailAttachments>;
}) {
  const { t } = useTranslation();
  return (
    <>
      {files.downloading.map((att) => (
        <AttachmentFileRow
          key={att.id}
          name={att.file_name}
          size={att.size}
          status="uploading"
          label={t("mailbox.downloadingFile")}
        />
      ))}
      {files.failed.map((att) => (
        <div key={att.id} className="space-y-1">
          <AttachmentFileRow
            name={att.file_name}
            status="rejected"
            message={t("mailbox.fileDownloadFailed")}
            onRemove={() => files.dismiss(att)}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => files.retry(att)}
          >
            {t("mailbox.tryAgain")}
          </Button>
        </div>
      ))}
    </>
  );
}

export function EmailDraftActions({
  draft,
  isSaving,
  disabled,
  changed,
  onCancel,
}: {
  /** Set when some files failed to upload. */
  draft: IncidentDraft | null;
  isSaving: boolean;
  disabled: boolean;
  changed: boolean;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      {changed && (
        <p className="flex gap-2 p-3 rounded-lg border border-amber-300 bg-amber-50 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          {t("mailbox.changedInPopup")}
        </p>
      )}
      {draft && !isSaving && (
        <p className="flex gap-2 p-3 rounded-lg border border-amber-300 bg-amber-50 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          {t("mailbox.filesNotUploaded", { number: draft.draft_number })}
        </p>
      )}
      <Button
        size="xl"
        type="submit"
        className="w-full"
        icon={<Save className="w-4 h-4" />}
        loading={isSaving}
        disabled={disabled}
      >
        {draft ? t("mailbox.finishDraft") : t("mailbox.createDraft")}
      </Button>
      <Button
        size="xl"
        type="button"
        variant="outline"
        className="w-full"
        disabled={isSaving}
        onClick={onCancel}
      >
        {t("common.cancel")}
      </Button>
      {!changed && (
        <p className="text-xs text-[hsl(var(--muted-foreground))]">
          {t("mailbox.createDraftHint")}
        </p>
      )}
    </div>
  );
}
