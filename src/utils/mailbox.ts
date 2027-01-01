import DOMPurify from "dompurify";
import type {
  MailboxAttachment,
  MailboxConversation,
  MailboxMessage,
} from "@/api/emailIntake";
import { getFileExtension } from "./attachmentPolicy";

const stripBrackets = (id: string) => id.replace(/^<|>$/g, "");

export const isInlineImage = (msg: MailboxMessage, att: MailboxAttachment) =>
  !!att.content_id &&
  !!msg.body_html?.includes(`cid:${stripBrackets(att.content_id)}`);

export const emailFiles = (email: MailboxConversation) =>
  email.messages.flatMap((msg) =>
    msg.attachments.filter((att) => !isInlineImage(msg, att)),
  );

const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  bmp: "image/bmp",
  webp: "image/webp",
  txt: "text/plain",
  mp4: "video/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  doc: "application/msword",
  xls: "application/vnd.ms-excel",
  ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** Typed by extension, so HTML or SVG can't run scripts. */
export const toEmailFile = (blob: Blob, name: string) =>
  new File([blob], name, {
    type: MIME_TYPES[getFileExtension(name)] ?? "application/octet-stream",
  });

const BLOCKS =
  "address,article,blockquote,div,dl,dt,dd,h1,h2,h3,h4,h5,h6,hr,li,ol,p,pre,section,table,tr,ul";

const htmlToText = (html: string) => {
  const doc = new DOMParser().parseFromString(
    DOMPurify.sanitize(html, { FORBID_TAGS: ["style", "title"] }),
    "text/html",
  );
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    walker.currentNode.textContent = (
      walker.currentNode.textContent ?? ""
    ).replace(/[\s\u00a0]+/g, " ");
  }
  doc.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  doc.querySelectorAll("td,th").forEach((cell) => cell.append(" "));
  doc.querySelectorAll(BLOCKS).forEach((el) => {
    el.before("\n");
    el.after("\n");
  });
  return doc.body.textContent ?? "";
};

export const emailText = (email: MailboxConversation) =>
  email.messages
    .map((msg) =>
      (msg.body_text?.trim() ? msg.body_text : htmlToText(msg.body_html ?? ""))
        .replace(/\r\n?/g, "\n")
        .replace(/[ \t]*\n[ \t]*/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
    )
    .filter(Boolean)
    .join("\n\n");

/** `images`: content id to image URL. */
export const emailHtml = (html: string, images: Record<string, string>) => {
  const doc = new DOMParser().parseFromString(
    DOMPurify.sanitize(html, {
      FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"],
    }),
    "text/html",
  );
  doc.querySelectorAll<HTMLImageElement>('img[src^="cid:"]').forEach((img) => {
    const url = images[img.getAttribute("src")!.slice(4)];
    if (url) img.src = url;
    else img.remove();
  });
  doc.querySelectorAll("a[href]").forEach((a) => {
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  });
  return doc.body.innerHTML;
};

export const contentIdKey = (att: MailboxAttachment) =>
  stripBrackets(att.content_id ?? "");
