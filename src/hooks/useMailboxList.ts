import { useQuery } from "@tanstack/react-query";
import {
  EMAIL_INTAKE_QUERY_KEY,
  emailIntakeApi,
  type MailboxScope,
} from "@/api/emailIntake";

export const useMailboxList = (scope: MailboxScope, enabled = true) =>
  useQuery({
    queryKey: [...EMAIL_INTAKE_QUERY_KEY, "list", scope],
    queryFn: () => emailIntakeApi.list(scope),
    enabled,
    retry: false,
  });
