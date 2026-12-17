import type { ElementType } from "react";
import {
  AlertTriangle,
  ClipboardList,
  Forward,
  Gavel,
  Inbox,
  LifeBuoy,
  ListChecks,
  Send,
  Users,
} from "lucide-react";

export const EO_TYPE_ICONS: Record<string, ElementType> = {
  eo_directive: Gavel,
  eo_execution_plan: ClipboardList,
  eo_assignment: Users,
  eo_task: ListChecks,
  eo_obstacle: AlertTriangle,
  eo_support_request: LifeBuoy,
  eo_incoming_correspondence: Inbox,
  eo_referral: Forward,
  eo_outgoing_reply: Send,
};
