import { useCallback, useEffect, useRef, useState } from "react";
import { emailIntakeApi, type MailboxAttachment } from "@/api/emailIntake";
import { toEmailFile } from "@/utils/mailbox";

const NONE: MailboxAttachment[] = [];

export function useEmailAttachments(
  attachments: MailboxAttachment[] = NONE,
  rulesReady: boolean,
  addFiles: (_files: File[]) => Promise<void>,
) {
  const [downloading, setDownloading] = useState(attachments);
  const [failed, setFailed] = useState<MailboxAttachment[]>([]);
  const addFilesRef = useRef(addFiles);
  useEffect(() => {
    addFilesRef.current = addFiles;
  });

  const download = useCallback(async (items: MailboxAttachment[]) => {
    const files: File[] = [];
    const errors: MailboxAttachment[] = [];
    await Promise.all(
      items.map(async (att) => {
        try {
          const blob = await emailIntakeApi.downloadAttachment(att.id);
          files.push(toEmailFile(blob, att.file_name));
        } catch {
          errors.push(att);
        }
      }),
    );
    // Added together so the file limit applies.
    if (files.length) await addFilesRef.current(files);
    setFailed((prev) => [...prev, ...errors]);
    setDownloading((prev) => prev.filter((att) => !items.includes(att)));
  }, []);

  const startedRef = useRef(false);
  useEffect(() => {
    if (!rulesReady || startedRef.current || !attachments.length) return;
    startedRef.current = true;
    void download(attachments);
  }, [rulesReady, attachments, download]);

  const dismiss = (att: MailboxAttachment) =>
    setFailed((prev) => prev.filter((a) => a !== att));

  return {
    downloading,
    failed,
    dismiss,
    retry: (att: MailboxAttachment) => {
      dismiss(att);
      setDownloading((prev) => [...prev, att]);
      void download([att]);
    },
    settled: !downloading.length && !failed.length,
  };
}
