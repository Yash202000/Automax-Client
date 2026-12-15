import React, { useState, useRef, useEffect, useMemo } from "react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Outlet, NavLink, Navigate, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ClipboardList,
  FileText,
  Forward,
  Gavel,
  Inbox,
  LifeBuoy,
  ListChecks,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  Users,
  Home,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Briefcase,
  UserCircle,
  Languages,
  Layers,
  LineChart,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { authApi } from "../../api/auth";
import { setLoggingOut } from "../../api/client";
import {
  setLanguage,
  getCurrentLanguage,
  supportedLanguages,
} from "../../i18n";
import { usePermissions } from "../../hooks/usePermissions";
import { useLicense, useLicenseInfo } from "../../hooks/useLicense";
import { useEoRecordTypes } from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import ThemeToggle from "../common/ThemeToggle";
import { NotificationBell } from "../common/NotificationBell";

const COLLAPSED_KEY = "eo_sidebar_collapsed";

const REGISTER_ICONS: Record<string, React.ElementType> = {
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

const CORRESPONDENCE_KEYS = new Set([
  "eo_incoming_correspondence",
  "eo_referral",
  "eo_outgoing_reply",
]);

const REGISTER_ORDER = Object.keys(REGISTER_ICONS);

const registerRank = (key: string): number => {
  const i = REGISTER_ORDER.indexOf(key);
  return i === -1 ? REGISTER_ORDER.length : i;
};

/**
 * Shell for the Executive Office module, modelled on GoalLayout.
 *
 * It also carries the module's LICENCE guard. There is no license-aware route
 * component in this app — isFeatureLicensed is consulted only by DashboardPage
 * and AdminLayout — so without the check below a user holding `eo:view` but no
 * `eo_platform` licence could deep-link to /eo and sit in front of a shell
 * whose every API call 403s. The check waits for `hasLicense` so it cannot
 * bounce a legitimate user during the licence store's first load.
 */
export const EoLayout: React.FC = () => {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSED_KEY) === "1",
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState(getCurrentLanguage());
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const langRef = useRef<HTMLDivElement>(null);
  const { canEoRecordType, isSuperAdmin } = usePermissions();
  // AdminProtectedRoute does NOT bootstrap the licence store — only
  // ProtectedRoute does, and that wraps /dashboard, /profile and /settings
  // alone. A deep link straight to /eo would therefore reach the guard below
  // with hasLicense === false forever, and the guard would never fire. Fetch
  // it here; react-query dedupes against the dashboard's own call.
  useLicenseInfo();
  const { isFeatureLicensed, hasLicense } = useLicense();
  const localize = useLocalizedField();

  const typesQuery = useEoRecordTypes();

  /**
   * The registers this user can ACTUALLY READ, not the ones the catalogue
   * lists.
   *
   * GET /admin/eo-record-types is NOT filtered per caller: it answers with
   * every concrete type in the deployment. The register's rows are filtered
   * (repository.applyEORecordTypePermissions), so a type the caller holds no
   * eo:<key>:view on yields an empty list rather than a refusal — which, if
   * it were linked here, would read as "this register is empty" instead of
   * "this register is not yours". Deriving the nav from canEoRecordType is
   * what keeps the two statements apart.
   */
  const navTypes = useMemo(
    () =>
      (typesQuery.data?.data ?? [])
        .filter((rt) => !rt.is_abstract && rt.is_active)
        .filter((rt) => canEoRecordType(rt.key, "view"))
        .sort(
          (a, b) =>
            registerRank(a.key) - registerRank(b.key) ||
            a.name.localeCompare(b.name),
        ),
    [typesQuery.data, canEoRecordType],
  );

  /**
   * Nothing to show, and the catalogue has answered. Distinguished from "still
   * loading" so the sidebar does not accuse a legitimate user of holding no
   * registers for the length of one request.
   */
  const noRegisters = !typesQuery.isLoading && navTypes.length === 0;

  const handleLanguageChange = async (langCode: string) => {
    if (langCode === currentLang) {
      setIsLangOpen(false);
      return;
    }
    await setLanguage(langCode);
    setCurrentLang(langCode);
    setIsLangOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    logout();
    try {
      await authApi.logout();
    } catch {
      // Continue with logout even if the API call fails.
    } finally {
      setLoggingOut(false);
    }
    navigate("/login");
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
  };

  const navItem = (
    to: string,
    label: string,
    Icon: React.ElementType,
    compact: boolean,
  ) => (
    <NavLink
      key={to}
      to={to}
      title={compact ? label : undefined}
      aria-label={compact ? label : undefined}
      onClick={() => setMobileMenuOpen(false)}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-blue-400 ${
          compact ? "justify-center" : ""
        } ${
          isActive
            ? "bg-white/10 font-medium text-white"
            : "text-slate-300 hover:bg-white/5 hover:text-white"
        }`
      }
    >
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      {!compact && <span className="truncate">{label}</span>}
    </NavLink>
  );

  const navGroups = [
    {
      key: "registers",
      label: t("eo.nav.recordTypes", "Registers"),
      types: navTypes.filter((rt) => !CORRESPONDENCE_KEYS.has(rt.key)),
    },
    {
      key: "correspondence",
      label: t("eo.nav.correspondence", "Correspondence"),
      types: navTypes.filter((rt) => CORRESPONDENCE_KEYS.has(rt.key)),
    },
  ].filter((group) => group.types.length > 0);

  const toggleLabel = collapsed
    ? t("eo.nav.expand", "Expand menu")
    : t("eo.nav.collapse", "Collapse menu");
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  const renderSidebar = (compact: boolean, withToggle: boolean) => (
    <div className="flex h-full flex-col">
      <div
        className={`flex h-14 shrink-0 items-center border-b border-white/10 ${compact ? "justify-center px-2" : "px-5"}`}
      >
        <BrandLogo className={compact ? "h-8 w-auto" : "h-9 w-auto"} />
      </div>

      <nav
        aria-label={t("eo.nav.section", "Executive Office")}
        className="flex-1 overflow-y-auto px-2 py-3"
      >
        <div className="space-y-0.5">
          {navItem(
            "/eo/my-assigned",
            t("eo.nav.myAssigned", "My assigned"),
            UserCircle,
            compact,
          )}
          {navItem(
            "/eo/records",
            t("eo.nav.allRecords", "All records"),
            Layers,
            compact,
          )}
          {navItem(
            "/eo/executive-tracker",
            t("eo.nav.executiveTracker", "Executive Tracker"),
            LineChart,
            compact,
          )}
        </div>

        {navGroups.map((group) => (
          <div key={group.key} className="mt-3 border-t border-white/10 pt-3">
            {!compact && (
              <p className="px-3 pb-1.5 text-xs text-slate-400">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.types.map((rt) =>
                navItem(
                  `/eo/${rt.key}`,
                  localize(rt as unknown as Record<string, unknown>, "name") ||
                    rt.name,
                  REGISTER_ICONS[rt.key] ?? FileText,
                  compact,
                ),
              )}
            </div>
          </div>
        ))}
        {noRegisters && !compact && (
          <p className="mt-3 border-t border-white/10 px-3 pt-3 text-xs leading-relaxed text-slate-400">
            {t(
              "eo.nav.noRegisters",
              "No registers have been granted to you. Ask an administrator for access to a record type.",
            )}
          </p>
        )}
      </nav>

      {withToggle && (
        <div className="shrink-0 border-t border-white/10 p-2">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={toggleLabel}
            title={compact ? toggleLabel : undefined}
            className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400 ${compact ? "justify-center" : ""}`}
          >
            <ToggleIcon
              className="h-[18px] w-[18px] shrink-0 rtl:-scale-x-100"
              aria-hidden="true"
            />
            {!compact && <span className="truncate">{toggleLabel}</span>}
          </button>
        </div>
      )}
    </div>
  );

  // Licence guard — see the component doc comment.
  if (hasLicense && !isSuperAdmin && !isFeatureLicensed("eo_platform")) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="flex h-screen bg-background">
      {/* Desktop sidebar */}
      <aside
        className={`${collapsed ? "w-16" : "w-60"} shrink-0 bg-sidebar transition-[width] duration-200 flex-col hidden lg:flex`}
      >
        {renderSidebar(collapsed, true)}
      </aside>

      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={`fixed inset-y-0 start-0 w-60 bg-sidebar z-50 transform transition-transform duration-300 lg:hidden overflow-y-auto ${mobileMenuOpen ? "translate-x-0" : "ltr:-translate-x-full rtl:translate-x-full"}`}
      >
        <button
          onClick={() => setMobileMenuOpen(false)}
          aria-label={t("common.close", "Close")}
          className="absolute top-2.5 end-3 p-2 text-slate-400 hover:text-white"
        >
          <X size={20} />
        </button>
        {renderSidebar(false, false)}
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 bg-white dark:bg-sidebar border-b border-slate-200/80 dark:border-white/5 flex items-center justify-between px-4 lg:px-6 sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2.5 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl lg:hidden transition-colors"
            >
              <Menu className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </button>
            <Link
              to="/dashboard"
              aria-label={t("workflows.backToHome")}
              title={t("workflows.backToHome")}
              data-testid="eo-back-home"
              className="flex items-center gap-2 p-2.5 sm:px-3 sm:py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <Home className="w-5 h-5 sm:w-4 sm:h-4 flex-shrink-0" />
              <span className="hidden sm:inline">
                {t("workflows.backToHome")}
              </span>
            </Link>
            <Link
              to="/eo/records"
              className="hidden sm:flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              <Briefcase className="w-4 h-4" />
              {t("eo.nav.section", "Executive Office")}
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setIsLangOpen(!isLangOpen)}
                className="flex items-center gap-1.5 p-2 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors"
              >
                <Languages className="w-5 h-5" />
                <span className="text-xs font-medium uppercase">
                  {currentLang}
                </span>
              </button>
              {isLangOpen && (
                <div className="absolute ltr:right-0 rtl:left-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-2 z-50">
                  {supportedLanguages.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageChange(lang.code)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                        currentLang === lang.code
                          ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                      }`}
                    >
                      <div className="text-start">
                        <p className="font-medium">{lang.nativeName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {lang.name}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <NotificationBell />
            <ThemeToggle />

            <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-muted" />

            {/* User menu */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-3 p-1.5 pe-3 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-colors cursor-pointer group"
              >
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.username}
                    className="w-9 h-9 rounded-xl object-cover"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-linear-to-br from-primary to-accent flex items-center justify-center">
                    <span className="text-white text-sm font-bold">
                      {user?.first_name?.[0] || user?.username?.[0] || "U"}
                    </span>
                  </div>
                )}
                <div className="hidden sm:block text-start">
                  <p className="text-sm font-semibold leading-tight text-slate-800 dark:text-slate-100">
                    {user?.first_name || user?.username}
                  </p>
                  <p className="text-xs text-slate-400 leading-tight flex items-center gap-1">
                    {user?.is_super_admin && (
                      <Sparkles className="w-3 h-3 text-amber-500" />
                    )}
                    {user?.is_super_admin
                      ? t("profile.superAdmin")
                      : user?.roles?.[0]?.name || t("sidebar.user")}
                  </p>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${userMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute ltr:right-0 rtl:left-0 mt-2 w-56 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 py-2 z-50">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        {user?.email}
                      </p>
                    </div>
                    <div className="py-2">
                      <NavLink
                        to="/dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors"
                      >
                        <Home className="w-4 h-4" />
                        {t("workflows.backToHome")}
                      </NavLink>
                    </div>
                    <div className="border-t border-slate-100 dark:border-slate-700 pt-2">
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          handleLogout();
                        }}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        {t("workflows.signOut")}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-background">
          <div className="p-4 lg:px-6 lg:py-5">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default EoLayout;
