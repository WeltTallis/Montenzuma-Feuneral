/* Main dashboard navigation - redesigned collapsible sidebar. */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Ic } from "../opsIcons";
export const NAV_ITEMS = [
  { id: "overview", group: "Workspace", label: "Overview", icon: "home", full: "Overview" },
  { id: "release-calendar", group: "Workspace", label: "Morgue", icon: "cal", full: "Morgue" },
  { id: "fleet", group: "Workspace", label: "Fleet", icon: "truck", full: "Fleet" },
  { id: "store", group: "Management", label: "Store", icon: "store", full: "Store" },
  { id: "coffin-store", group: "Management", label: "Coffins", icon: "store", full: "Coffins" },
  { id: "chemicals", group: "Management", label: "Chemicals", icon: "vial", full: "Chemicals dashboard" },
  { id: "chemicals-staff", group: "Management", label: "Chemicals M", icon: "users", full: "Chemicals for workers" },
  { id: "flowers", group: "Management", label: "Florist", icon: "flower", full: "Florist" },
];

export default function DashSidebar({
  active,
  collapsed,
  onNavigate,
  onToggleCollapse,
  onOpenMobile,
  onCloseMobile,
  mobileNavOpen,
  tenantSlug,
  itemBadges = {},
}) {
  const navigate = useNavigate();
  const siteHref = "/all-deceased";

  const [isMobile, setIsMobile] = useState(() => {
    try { return window.innerWidth <= 1024; } catch { return false; }
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 1024);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && typeof onCloseMobile === "function") onCloseMobile();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCloseMobile]);

  const handleLogout = () => {
    try {
      localStorage.removeItem("authToken");
      localStorage.removeItem("users");
      sessionStorage.clear();
    } catch { /* storage blocked */ }
    navigate("/login");
  };

  const collapsedMode = Boolean(collapsed) && !isMobile;

  return (
    <>
      <button
        type="button"
        className="rpd-nav-open-trigger"
        onClick={onOpenMobile}
        aria-label="Open dashboard navigation"
        aria-controls="dashboard-navigation"
        aria-expanded={mobileNavOpen}
      >
        <Ic n="menu" s={22} />
      </button>
      <div className="rpd-nav-scrim" onClick={onCloseMobile} aria-hidden="true" />
      <aside id="dashboard-navigation" className={`rpd-nav${collapsed ? " is-collapsed" : ""}`} aria-label="Dashboard navigation">
        <button
          type="button"
          className="rpd-nav-burger"
          onClick={onCloseMobile}
          aria-label="Close navigation"
        >
          <Ic n="x" s={20} />
        </button>

        <div className="rpd-nav-brand">
          <button type="button" className="rpd-nav-logo" onClick={() => onNavigate("overview")}>
            <span className="rpd-nav-logo-mark">RP</span>
            <span className="rpd-nav-logo-txt">
              <b>RestPoint</b>
              <small>Operations workspace</small>
            </span>
          </button>
        </div>

        <nav className="rpd-nav-list" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item, index) => {
            const isActive = active === item.id;
            const isFirst = index === 0;
            const groupChanged =
              !isFirst && NAV_ITEMS[index - 1].group !== item.group;
            const showCaption = isFirst || groupChanged;
            const badge = Number(itemBadges?.[item.id] || 0);

            return (
              <div className="rpd-nav-entry" key={item.id}>
                {showCaption && (
                  <div className="rpd-nav-caption">{item.group}</div>
                )}
                <button
                  type="button"
                  className={`rpd-nav-item${isActive ? " on" : ""}`}
                  onClick={() => onNavigate(item.id)}
                  title={collapsedMode ? item.full : undefined}
                  aria-label={item.full}
                  aria-current={isActive ? "page" : undefined}
                >
                  <span className="rpd-nav-ico">
                    <Ic n={item.icon} s={20} />
                  </span>
                  <span className="rpd-nav-txt">
                    <b>{item.label}</b>
                  </span>
                  {badge > 0 && <span className="rpd-nav-badge">{badge}</span>}
                </button>
              </div>
            );
          })}
        </nav>

        <div className="rpd-nav-foot">
          <div className="rpd-nav-workspace">
            <span className="rpd-workspace-dot" />
            <span>Workspace active</span>
          </div>
          <button
            type="button"
            className="rpd-nav-ghost"
            onClick={() => navigate(siteHref)}
            title="Back to main site"
          >
            <Ic n="arrowL" s={16} />
            <span className="rpd-nav-foot-label">Back to main site</span>
          </button>

          <button
            type="button"
            className="rpd-nav-ghost rpd-nav-signout"
            onClick={handleLogout}
            title="Sign out"
          >
            <Ic n="logout" s={18} />
            <span className="rpd-nav-foot-label">Sign out</span>
          </button>

          {!isMobile && (
            <button
              type="button"
              className="rpd-nav-collapse"
              onClick={() => onToggleCollapse()}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <Ic n={collapsed ? "chevR" : "chevL"} s={16} />
              <span className="rpd-nav-foot-label">{collapsed ? "Expand" : "Collapse"}</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

