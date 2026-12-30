import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Ban,
  FilePlus2,
  Info,
  Loader2,
  Paperclip,
  RefreshCw,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import {
  EMAIL_INTAKE_QUERY_KEY,
  emailIntakeApi,
  type CloseEmailRequest,
  type MailboxAttachment,
  type MailboxConversation,
  type MailboxLink,
  type MailboxMessage,
} from "@/api/emailIntake";
import { AttachmentPreview } from "@/components/common/AttachmentPreview";
import { ConfirmationModal } from "@/components/common/ConfirmationModal";
import { PERMISSIONS } from "@/constants/permissions";
import { draftPath } from "@/hooks/useIncidentDraft";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/ui/button";
import { getApiErrorMessage } from "@/utils/apiError";
import {
  contentIdKey,
  emailHtml,
  isInlineImage,
  toEmailFile,
} from "@/utils/mailbox";
import { EmailDraftModal } from "./EmailDraftModal";
import { RejectEmailModal } from "./RejectEmailModal";

interface Props {
  id: number;
  changed: boolean;
  onReloaded: () => void;
  onBack: () => void;
  onDone: () => void;
  onChanged: () => void;
}

export function MailboxEmailView({
  id,
  changed,
  onReloaded,
  onBack,
  onDone,
  onChanged,
}: Props) {
  const { t, i18n } = useTranslation();
  const [dialog, setDialog] = useState<
    "draft" | "reject" | "not_relevant" | "release" | null
  >(null);
  const [preview, setPreview] = useState<File | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);

  const detail = useQuery({
    queryKey: [...EMAIL_INTAKE_QUERY_KEY, "detail", id],
    queryFn: () => emailIntakeApi.open(id),
    // Audited by Cintrix: never refetch in the background.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const email = detail.data?.conversation;
  const link = detail.data?.link ?? null;

  const { data: earlier = [] } = useQuery({
    queryKey: [...EMAIL_INTAKE_QUERY_KEY, "earlier", id],
    queryFn: () => emailIntakeApi.earlier(id),
    enabled: !!email,
  });

  const reload = async () => {
    const { error } = await detail.refetch();
    if (error) toast.error(getApiErrorMessage(error, t("mailbox.loadFailed")));
    else onReloaded();
  };

  const act = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onError: (error) => {
      toast.error(getApiErrorMessage(error, t("mailbox.loadFailed")));
      onChanged();
    },
    onSettled: () => setDialog(null),
  });
  const close = (body: CloseEmailRequest) =>
    act.mutate(async () => {
      await emailIntakeApi.close(id, body);
      toast.success(t("mailbox.closed"));
      onDone();
    });
  const release = () =>
    act.mutate(async () => {
      await emailIntakeApi.release(id);
      toast.success(t("mailbox.released"));
      onDone();
    });

  const openFile = async (att: MailboxAttachment) => {
    setOpeningId(att.id);
    try {
      const blob = await emailIntakeApi.downloadAttachment(att.id);
      setPreview(toEmailFile(blob, att.file_name));
    } catch {
      toast.error(t("mailbox.openFailed"));
    } finally {
      setOpeningId(null);
    }
  };

  if (detail.isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!email) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
        <p>{getApiErrorMessage(detail.error, t("mailbox.loadFailed"))}</p>
        <Button variant="outline" onClick={onBack}>
          {t("mailbox.back")}
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="p-6 border-b border-border bg-background space-y-1">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={onBack}
            aria-label={t("mailbox.back")}
            className="lg:hidden p-2 -ms-2 rounded-lg hover:bg-muted"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          </button>
          {[
            email.em_ref,
            email.can_act
              ? t("mailbox.assignedToYou")
              : email.assignee
                ? t("mailbox.assignedTo", { name: email.assignee.name })
                : email.status === "waiting" && t("mailbox.statusWaiting"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
        <h2 className="text-xl font-bold break-words">
          <bdi>{email.subject || t("mailbox.noSubject")}</bdi>
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {changed && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-amber-300 bg-amber-50 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
            {t("mailbox.changed")}
            <Button
              variant="outline"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              loading={detail.isFetching}
              onClick={() => void reload()}
            >
              {t("mailbox.reload")}
            </Button>
          </div>
        )}

        {email.messages.map((msg) => (
          <Message
            key={msg.id}
            msg={msg}
            openingId={openingId}
            onOpenFile={(att) => void openFile(att)}
          />
        ))}

        {earlier.length > 0 && (
          <section className="rounded-lg border border-border">
            <h3 className="px-4 py-3 text-sm font-semibold border-b border-border bg-muted/50">
              {t("mailbox.earlier")}
            </h3>
            <ul className="divide-y divide-border text-sm">
              {earlier.map((e) => (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5"
                >
                  <span className="font-semibold">{e.em_ref}</span>
                  <span className="text-muted-foreground">
                    {new Date(e.received_at).toLocaleDateString(i18n.language)}
                  </span>
                  <span className="flex-1 min-w-40 truncate">
                    <bdi>{e.subject || t("mailbox.noSubject")}</bdi>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-muted text-xs font-medium">
                    {[
                      e.outcome === "converted"
                        ? t("mailbox.outcomeConverted")
                        : e.outcome === "rejected"
                          ? t("mailbox.outcomeRejected")
                          : e.outcome === "not_relevant"
                            ? t("mailbox.outcomeNotRelevant")
                            : t("mailbox.outcomeOpen"),
                      e.reference,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {e.handled_by && (
                    <span className="text-xs text-muted-foreground">
                      {t("mailbox.by", { name: e.handled_by.name })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <EmailActions
        email={email}
        link={link}
        isBusy={act.isPending}
        onCloseConverted={() => close({ outcome: "converted" })}
        onAction={setDialog}
      />

      {dialog === "draft" && (
        <EmailDraftModal
          email={email}
          changed={changed}
          onClose={() => setDialog(null)}
          onFinished={(emailClosed) => {
            setDialog(null);
            if (emailClosed) onDone();
            else {
              onChanged();
              void reload();
            }
          }}
        />
      )}
      {dialog === "reject" && (
        <RejectEmailModal
          earlier={earlier}
          isSaving={act.isPending}
          onClose={() => setDialog(null)}
          onReject={(reason_code, related_to) =>
            close({
              outcome: "rejected",
              reason_code,
              related_to,
            })
          }
        />
      )}
      <ConfirmationModal
        isOpen={dialog === "not_relevant" || dialog === "release"}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          dialog === "release" ? release() : close({ outcome: "not_relevant" })
        }
        title={
          dialog === "release" ? t("mailbox.release") : t("mailbox.notRelevant")
        }
        message={
          dialog === "release"
            ? t("mailbox.releaseConfirm")
            : t("mailbox.notRelevantConfirm")
        }
        confirmText={
          dialog === "release" ? t("mailbox.release") : t("mailbox.closeEmail")
        }
        cancelText={t("common.cancel")}
        variant="default"
        isLoading={act.isPending}
      />
      {preview && (
        <AttachmentPreview
          attachments={[preview]}
          initialIndex={0}
          onClose={() => setPreview(null)}
        />
      )}
    </>
  );
}

function EmailActions({
  email,
  link,
  isBusy,
  onCloseConverted,
  onAction,
}: {
  email: MailboxConversation;
  link: MailboxLink | null;
  isBusy: boolean;
  onCloseConverted: () => void;
  onAction: (_dialog: "draft" | "reject" | "not_relevant" | "release") => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  return (
    <div className="p-4 border-t border-border bg-background space-y-3">
      {link && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Info className="w-4 h-4 text-primary shrink-0" />
          <p className="flex-1 min-w-52">
            {link.incident_id
              ? t("mailbox.linkedIncident", { number: link.incident_number })
              : t("mailbox.linkedDraft", { number: link.draft_number })}{" "}
            {email.can_act &&
              (link.incident_id
                ? t("mailbox.linkedIncidentOpen")
                : t("mailbox.linkedDraftOpen"))}
          </p>
          {link.incident_id ? (
            <Button
              variant="outline"
              size="xl"
              onClick={() => navigate(`/incidents/${link.incident_id}`)}
            >
              {t("mailbox.openIncident")}
            </Button>
          ) : link.can_open_draft ? (
            <Button
              variant="outline"
              size="xl"
              onClick={() => navigate(draftPath(link.draft_id!))}
            >
              {t("mailbox.openDraft")}
            </Button>
          ) : (
            <span className="text-muted-foreground">
              {t("mailbox.linkedOther")}
            </span>
          )}
        </div>
      )}
      {!email.can_act ? (
        <p className="text-sm text-muted-foreground">{t("mailbox.readOnly")}</p>
      ) : (
        <>
          {!link && (
            <p className="text-sm font-semibold">{t("mailbox.whatHappens")}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {link ? (
              <Button size="xl" loading={isBusy} onClick={onCloseConverted}>
                {t("mailbox.closeEmail")}
              </Button>
            ) : (
              <>
                {hasPermission(PERMISSIONS.INCIDENTS_CREATE) && (
                  <Button
                    size="xl"
                    icon={<FilePlus2 className="w-4 h-4" />}
                    onClick={() => onAction("draft")}
                  >
                    {t("mailbox.createDraft")}
                  </Button>
                )}
                <Button
                  size="xl"
                  variant="outline"
                  icon={<Ban className="w-4 h-4" />}
                  onClick={() => onAction("reject")}
                >
                  {t("mailbox.reject")}
                </Button>
                <Button
                  size="xl"
                  variant="outline"
                  onClick={() => onAction("not_relevant")}
                >
                  {t("mailbox.notRelevant")}
                </Button>
              </>
            )}
            {email.can_release && !link?.can_open_draft && (
              <Button
                size="xl"
                variant="outline"
                icon={<Undo2 className="w-4 h-4 rtl:-scale-x-100" />}
                disabled={isBusy}
                onClick={() => onAction("release")}
              >
                {t("mailbox.release")}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Message({
  msg,
  openingId,
  onOpenFile,
}: {
  msg: MailboxMessage;
  openingId: number | null;
  onOpenFile: (_att: MailboxAttachment) => void;
}) {
  const { t, i18n } = useTranslation();
  const images = useInlineImages(msg);
  const html = useMemo(
    () => (msg.body_html ? emailHtml(msg.body_html, images) : ""),
    [msg.body_html, images],
  );
  const files = msg.attachments.filter((att) => !isInlineImage(msg, att));
  const sender = msg.from_name || msg.from_address;

  return (
    <article className="space-y-3">
      <header className="flex flex-wrap items-start justify-between gap-2 text-sm">
        <div className="min-w-0">
          <p className="font-semibold break-words">
            <bdi>{sender}</bdi>
            {msg.from_name && (
              <span className="font-normal text-muted-foreground">
                {" "}
                <bdi>&lt;{msg.from_address}&gt;</bdi>
              </span>
            )}
          </p>
          {msg.to_addresses && (
            <p className="text-xs text-muted-foreground break-words">
              {t("mailbox.to", { address: msg.to_addresses })}
            </p>
          )}
          {msg.cc_addresses && (
            <p className="text-xs text-muted-foreground break-words">
              {t("mailbox.cc", { address: msg.cc_addresses })}
            </p>
          )}
        </div>
        <time className="text-xs text-muted-foreground">
          {new Date(msg.received_at).toLocaleString(i18n.language)}
        </time>
      </header>
      {/* contain: keeps the sender's styles inside. */}
      <div
        dir="auto"
        className="border border-border rounded-lg p-4 text-sm text-start overflow-x-auto break-words [contain:content]"
      >
        {msg.body_html ? (
          <div
            className="prose max-w-none"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <p className="whitespace-pre-wrap">{msg.body_text}</p>
        )}
      </div>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((att) => (
            <Button
              key={att.id}
              variant="outline"
              size="lg"
              className="max-w-full"
              loading={openingId === att.id}
              icon={<Paperclip className="w-4 h-4" />}
              onClick={() => onOpenFile(att)}
            >
              <span className="truncate">{att.file_name}</span>
              <span className="text-xs text-muted-foreground">
                {Math.max(1, Math.round(att.size / 1024))} KB
              </span>
            </Button>
          ))}
        </div>
      )}
    </article>
  );
}

const NO_IMAGES: Record<string, string> = {};

function useInlineImages(msg: MailboxMessage) {
  const [images, setImages] = useState(NO_IMAGES);
  useEffect(() => {
    const inline = msg.attachments.filter((att) => isInlineImage(msg, att));
    if (!inline.length) return;
    let cancelled = false;
    const urls: Record<string, string> = {};
    void Promise.all(
      inline.map(async (att) => {
        const blob = await emailIntakeApi
          .downloadAttachment(att.id)
          .catch(() => null);
        if (blob && !cancelled)
          urls[contentIdKey(att)] = URL.createObjectURL(
            toEmailFile(blob, att.file_name),
          );
      }),
    ).then(() => !cancelled && setImages(urls));
    return () => {
      cancelled = true;
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [msg]);
  return images;
}
