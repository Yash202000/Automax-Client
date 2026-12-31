import React from "react";
import { useTranslation } from "react-i18next";
import { ContactsList } from "./components/ContactsList";
import { PageHeader } from "@/components/common/PageHeader";

export const CallCentrePage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title={t("callCentre.title", "Call Centre")}
        subtitle={t("callCentre.subtitle", "Manage calls and view contacts")}
      />

      <div className="mt-6">
        <ContactsList variant="call-centre" />
      </div>
    </div>
  );
};
