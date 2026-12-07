import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AlertCircle, Mic } from "lucide-react";
import { AudioPlayer } from "@/components/common/AudioPlayer";
import { callLogApi, callRecordingApi } from "@/api/admin";

interface IncidentCallRecordingProps {
  callUuid?: string;
  callLogId?: string;
  hasCallRecording?: boolean;
  callDuration?: number;
}

interface CallLogDetail {
  call_uuid?: string;
  start_at?: string;
  created_at?: string;
}

const formatDateTime = (dateStr?: string) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatDuration = (secs?: number) => {
  if (!secs || secs <= 0) return "—";
  const mins = Math.floor(secs / 60);
  return `${mins}:${(secs % 60).toString().padStart(2, "0")}`;
};

export function IncidentCallRecording({
  callUuid,
  callLogId,
  hasCallRecording,
  callDuration,
}: IncidentCallRecordingProps) {
  const { t } = useTranslation();
  const available = !!callLogId && !!hasCallRecording;
  // Cintrix's call duration until played, then the recording's real length.
  const [playedDuration, setPlayedDuration] = useState<number>();

  const { data: callLogData } = useQuery({
    queryKey: ["call-logs", "detail", callLogId ?? "none"],
    queryFn: () => callLogApi.getById(callLogId!),
    enabled: !!callLogId,
    staleTime: 5 * 60_000,
    retry: false,
  });

  // No linked call, or the user can't see it in Call History.
  if (!callUuid || !callLogId) return null;

  const callLog = callLogData?.data as CallLogDetail | undefined;

  return (
    <section className="space-y-2">
      <h4 className="flex items-center gap-2 text-sm font-semibold text-[hsl(var(--foreground))]">
        <Mic className="h-4 w-4 text-primary" />
        {t("incidents.callRecording.title")}
      </h4>
      <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 shadow-sm space-y-3">
        <dl className="flex flex-col gap-3 text-xs md:flex-row md:items-start md:gap-8">
          <div className="min-w-0 flex-1">
            <dt className="mb-0.5 text-[hsl(var(--muted-foreground))]">
              {t("incidents.callRecording.callId")}
            </dt>
            <dd className="break-all font-mono text-[hsl(var(--foreground))]">
              {callUuid}
            </dd>
          </div>
          <div className="shrink-0">
            <dt className="mb-0.5 text-[hsl(var(--muted-foreground))]">
              {t("incidents.callRecording.callDate")}
            </dt>
            <dd className="whitespace-nowrap text-[hsl(var(--foreground))]">
              {formatDateTime(callLog?.start_at || callLog?.created_at)}
            </dd>
          </div>
          <div className="shrink-0">
            <dt className="mb-0.5 text-[hsl(var(--muted-foreground))]">
              {t("incidents.callRecording.duration")}
            </dt>
            <dd className="whitespace-nowrap font-mono text-[hsl(var(--foreground))]">
              {formatDuration(playedDuration ?? callDuration)}
            </dd>
          </div>
        </dl>
        {available ? (
          <AudioPlayer
            getSrc={(activity) =>
              callRecordingApi.requestAccess(callLogId!, activity)
            }
            fileName={`recording-${callUuid}.mp3`}
            initialDuration={callDuration}
            onDurationChange={(secs) => setPlayedDuration(Math.floor(secs))}
          />
        ) : (
          <p className="flex items-center gap-2 text-xs text-[hsl(var(--muted-foreground))]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {t("incidents.callRecording.notAvailable")}
          </p>
        )}
      </div>
    </section>
  );
}
