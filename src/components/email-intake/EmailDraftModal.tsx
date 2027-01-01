import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { emailIntakeApi, type MailboxConversation } from "@/api/emailIntake";
import type { IncidentDraft } from "@/api/incidentDrafts";
import { Modal, ModalBody } from "@/components/ui";
import { draftPath } from "@/hooks/useIncidentDraft";
import { emailFiles, emailText } from "@/utils/mailbox";

const NazahaIncidentForm = lazy(() =>
  import("@/pages/admin/NazahaIncidentForm").then((m) => ({
    default: m.NazahaIncidentForm,
  })),
);

interface Props {
  email: MailboxConversation;
  /** The email changed after it was opened, e.g. a new reply. */
  changed: boolean;
  onClose: () => void;
  onFinished: (_emailClosed: boolean) => void;
}

export function EmailDraftModal({
  email,
  changed,
  onClose,
  onFinished,
}: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isFinishing, setIsFinishing] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const text = useMemo(() => emailText(email), [email]);
  const files = useMemo(() => emailFiles(email), [email]);

  // The latest value: a reply can arrive while the files upload.
  const changedRef = useRef(changed);
  useEffect(() => {
    changedRef.current = changed;
  });

  const handleSaved = async (draft: IncidentDraft) => {
    const number = draft.draft_number;
    const action = {
      label: t("mailbox.openDraft"),
      onClick: () => navigate(draftPath(draft.id)),
    };
    if (changedRef.current) {
      toast.warning(t("mailbox.draftCreatedEmailChanged", { number }));
      onFinished(false);
      return;
    }
    setIsFinishing(true);
    try {
      await emailIntakeApi.close(email.id, { outcome: "converted" });
      toast.success(t("mailbox.draftCreated", { number }), { action });
      onFinished(true);
    } catch {
      toast.warning(t("mailbox.draftCreatedNotClosed", { number }));
      onFinished(false);
    }
  };

  return (
    // The form's own Cancel asks before losing changes.
    <Modal
      isOpen
      onClose={() => {}}
      showCloseButton={false}
      closeOnOverlayClick={false}
      size="full"
      className="max-w-7xl bg-[hsl(var(--background))]"
    >
      <ModalBody>
        <Suspense
          fallback={
            <div className="flex justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          }
        >
          <NazahaIncidentForm
            emailDraft={{
              email,
              text,
              files,
              isFinishing,
              changed,
              createDraft: async (body) => {
                const draft = await emailIntakeApi.createDraft(email.id, body);
                setDraftSaved(true);
                return draft;
              },
              // A saved draft stays, so the email must show it.
              onClose: draftSaved ? () => onFinished(false) : onClose,
              onSaved: (draft) => void handleSaved(draft),
            }}
          />
        </Suspense>
      </ModalBody>
    </Modal>
  );
}
