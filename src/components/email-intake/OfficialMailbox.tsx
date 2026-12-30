import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Loader2, Mail, Paperclip, Undo2 } from "lucide-react";
import { toast } from "sonner";
import {
  EMAIL_INTAKE_QUERY_KEY,
  emailIntakeApi,
  type MailboxEmail,
  type MailboxScope,
} from "@/api/emailIntake";
import { ConfirmationModal } from "@/components/common/ConfirmationModal";
import { useMailboxEvents } from "@/hooks/useMailboxEvents";
import { useMailboxList } from "@/hooks/useMailboxList";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { getApiErrorMessage } from "@/utils/apiError";
import { MailboxEmailView } from "./MailboxEmailView";

const formatTime = (iso: string, language: string) => {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString(language, { day: "numeric", month: "short" });
};

export function OfficialMailbox({ folderSelect }: { folderSelect: ReactNode }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<MailboxScope>("mine");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // Reloaded by the agent, because each read is audited.
  const [changedId, setChangedId] = useState<number | null>(null);
  const [showReturnAll, setShowReturnAll] = useState(false);

  const mine = useMailboxList("mine");
  const team = useMailboxList("team");
  const active = scope === "mine" ? mine : team;
  const emails = active.data?.items ?? [];
  const waiting = team.data?.waiting_count ?? 0;
  const oldestWaiting = team.data?.oldest_waiting_since;

  const reloadLists = () =>
    void queryClient.invalidateQueries({
      queryKey: [...EMAIL_INTAKE_QUERY_KEY, "list"],
    });

  const open = (id: number | null) => {
    setChangedId(null);
    setSelectedId(id);
  };

  useMailboxEvents(({ type, payload }) => {
    reloadLists();
    if (type === "email.assigned") {
      toast.info(
        t("mailbox.newAssigned", {
          subject: payload.subject || payload.em_ref || t("mailbox.noSubject"),
        }),
      );
    }
    if (
      type !== "email.queue_changed" &&
      payload.conversation_id === selectedId
    ) {
      setChangedId(selectedId);
    }
  }, reloadLists);

  const returnAll = useMutation({
    mutationFn: emailIntakeApi.returnAll,
    onSuccess: () => {
      toast.success(t("mailbox.returnedAll"));
      open(null);
    },
    onError: (error) =>
      toast.error(getApiErrorMessage(error, t("mailbox.loadFailed"))),
    onSettled: () => {
      setShowReturnAll(false);
      reloadLists();
    },
  });

  const statusLabel = (email: MailboxEmail) => {
    if (email.status === "waiting") return t("mailbox.statusWaiting");
    const isMine =
      scope === "mine" || mine.data?.items.some((m) => m.id === email.id);
    return isMine
      ? t("mailbox.assignedToYou")
      : t("mailbox.assignedTo", { name: email.assignee?.name ?? "" });
  };

  return (
    <>
      <div
        className={cn(
          "flex-col w-full lg:w-96 shrink-0 border-e border-border bg-card",
          selectedId ? "hidden lg:flex" : "flex",
        )}
      >
        <div className="p-4 border-b border-border space-y-3">
          <div className="md:hidden">{folderSelect}</div>
          <div
            role="tablist"
            className="grid grid-cols-2 rounded-lg bg-muted p-1"
          >
            {(["mine", "team"] as const).map((key) => {
              const count = (key === "mine" ? mine : team).data?.items.length;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={scope === key}
                  onClick={() => {
                    setScope(key);
                    open(null);
                  }}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    scope === key
                      ? "bg-card text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {key === "mine" ? t("mailbox.myEmails") : t("mailbox.team")}
                  {count !== undefined && ` (${count})`}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 min-h-8">
            <p className="text-xs text-muted-foreground">
              {t("mailbox.waiting", { count: waiting })}
              {waiting > 0 && oldestWaiting && (
                <>
                  {" · "}
                  {t("mailbox.oldestSince", {
                    time: formatTime(oldestWaiting, i18n.language),
                  })}
                </>
              )}
            </p>
            {scope === "mine" && emails.length > 0 && (
              <Button
                variant="outline"
                icon={<Undo2 className="w-3.5 h-3.5 rtl:-scale-x-100" />}
                onClick={() => setShowReturnAll(true)}
              >
                {t("mailbox.returnAll")}
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-background">
          {active.isLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : active.isError ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                {getApiErrorMessage(active.error, t("mailbox.loadFailed"))}
              </p>
              <Button variant="outline" onClick={() => void active.refetch()}>
                {t("mailbox.tryAgain")}
              </Button>
            </div>
          ) : emails.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground">
              {t("mailbox.empty")}
            </p>
          ) : (
            emails.map((email) => (
              <button
                key={email.id}
                type="button"
                onClick={() => open(email.id)}
                className={cn(
                  "block w-[calc(100%-1rem)] text-start m-2 p-4 rounded-lg border bg-card transition-colors hover:bg-muted/50",
                  selectedId === email.id ? "border-primary" : "border-border",
                )}
              >
                <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{email.em_ref}</span>
                  <span>
                    {formatTime(email.last_message_at, i18n.language)}
                  </span>
                </span>
                <span className="block mt-1 text-sm font-semibold truncate">
                  <bdi>{email.from_name || email.from_address}</bdi>
                </span>
                <span className="block text-sm text-muted-foreground truncate">
                  <bdi>{email.subject || t("mailbox.noSubject")}</bdi>
                </span>
                <span className="mt-2 flex items-center justify-between gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded bg-muted font-medium truncate">
                    {statusLabel(email)}
                  </span>
                  {email.attachment_count > 0 && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Paperclip className="w-3.5 h-3.5" />
                      {email.attachment_count}
                    </span>
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      <div
        className={cn(
          "flex-1 min-w-0 flex-col bg-card overflow-hidden",
          selectedId ? "flex" : "hidden lg:flex",
        )}
      >
        {selectedId ? (
          <MailboxEmailView
            key={selectedId}
            id={selectedId}
            changed={changedId === selectedId}
            onReloaded={() => setChangedId(null)}
            onBack={() => open(null)}
            onDone={() => {
              open(null);
              reloadLists();
            }}
            onChanged={reloadLists}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
              <Mail className="w-8 h-8" />
            </div>
            <p className="text-lg font-medium">
              {t("email.selectAnEmailToRead")}
            </p>
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={showReturnAll}
        onClose={() => setShowReturnAll(false)}
        onConfirm={() => returnAll.mutate()}
        title={t("mailbox.returnAll")}
        message={t("mailbox.returnAllConfirm")}
        confirmText={t("mailbox.returnAll")}
        cancelText={t("common.cancel")}
        variant="default"
        isLoading={returnAll.isPending}
      />
    </>
  );
}
