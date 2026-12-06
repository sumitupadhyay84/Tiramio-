'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquareQuote,
  Gift,
  Layers,
  ExternalLink,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
  Package,
  Users,
  Settings,
  ShoppingBag,
} from 'lucide-react';
import { getAdminSectionByPath, getAdminSectionsGrouped } from '@/lib/adminSections';

const api = process.env.NEXT_PUBLIC_API_URL || '';

const ICON_MAP = {
  overview: LayoutDashboard,
  reviews: MessageSquareQuote,
  campaigns: Gift,
  orders: ShoppingBag,
  products: Package,
  customers: Users,
  settings: Settings,
};

export function AdminSectionIcon({ icon, size = 17, className = '' }) {
  const IconComponent = ICON_MAP[icon] || Layers;
  return <IconComponent size={size} className={className} />;
}

const AdminSessionContext = createContext(null);

export function useAdminSession() {
  return useContext(AdminSessionContext);
}

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [token, setToken] = useState('');
  const [adminUser, setAdminUser] = useState({ username: 'admin', role: 'administrator' });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [badges, setBadges] = useState({ pendingReviews: null, activeCampaigns: null });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const activeSection = useMemo(() => getAdminSectionByPath(pathname), [pathname]);
  const sectionGroups = useMemo(() => getAdminSectionsGrouped(), []);

  const authHeaders = useCallback((overrideToken) => {
    const activeToken = overrideToken || tokenRef.current;
    return {
      'Authorization': `Bearer ${activeToken}`,
      'x-admin-status-secret': activeToken,
    };
  }, []);

  const clearSessionAndRedirect = useCallback((includeNext = true) => {
    sessionStorage.removeItem('dearmisu_admin_token');
    sessionStorage.removeItem('dearmisu_admin_role');
    setToken('');
    const currentPath = pathnameRef.current;
    const nextQuery = includeNext && currentPath && currentPath.startsWith('/admin') && currentPath !== '/admin/login'
      ? `?next=${encodeURIComponent(currentPath)}`
      : '';
    router.replace(`/admin/login${nextQuery}`);
  }, [router]);

  const logout = useCallback(() => {
    clearSessionAndRedirect(false);
  }, [clearSessionAndRedirect]);

  const handleUnauthorized = useCallback(() => {
    clearSessionAndRedirect(true);
  }, [clearSessionAndRedirect]);

  const updateBadges = useCallback((partial) => {
    setBadges(prev => ({ ...prev, ...partial }));
  }, []);

  const refreshBadges = useCallback(async (overrideToken) => {
    const activeToken = overrideToken || tokenRef.current;
    if (!activeToken) return;
    const hdrs = {
      'Authorization': `Bearer ${activeToken}`,
      'x-admin-status-secret': activeToken,
    };
    try {
      const [revRes, campRes] = await Promise.all([
        fetch(`${api}/api/admin/reviews/stats`, { headers: hdrs }).catch(() => null),
        fetch(`${api}/api/admin/campaigns`, { headers: hdrs }).catch(() => null),
      ]);
      const nextBadges = {};
      if (revRes?.ok) {
        const revData = await revRes.json().catch(() => null);
        if (typeof revData?.pending === 'number') {
          nextBadges.pendingReviews = revData.pending;
        }
      }
      if (campRes?.ok) {
        const campData = await campRes.json().catch(() => null);
        if (Array.isArray(campData?.campaigns)) {
          const now = Date.now();
          nextBadges.activeCampaigns = campData.campaigns.filter(
            c => c.is_active && new Date(c.start_at).getTime() <= now && new Date(c.end_at).getTime() >= now
          ).length;
        }
      }
      if (Object.keys(nextBadges).length > 0) {
        setBadges(prev => ({ ...prev, ...nextBadges }));
      }
    } catch {
      // Non-critical sidebar badge update
    }
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    const stored = sessionStorage.getItem('dearmisu_admin_token');
    if (!stored) {
      clearSessionAndRedirect(true);
      return;
    }

    fetch(`${api}/api/admin/verify`, {
      headers: { 'Authorization': `Bearer ${stored}` },
    })
      .then(async res => {
        if (!active) return;
        if (!res.ok) {
          clearSessionAndRedirect(true);
          return;
        }
        const data = await res.json().catch(() => ({}));
        setToken(stored);
        setAdminUser({
          username: data.user || 'admin',
          role: data.role || sessionStorage.getItem('dearmisu_admin_role') || 'administrator',
        });
        setCheckingAuth(false);
        refreshBadges(stored);
      })
      .catch(() => {
        if (!active) return;
        clearSessionAndRedirect(true);
      });

    return () => {
      active = false;
    };
  }, [clearSessionAndRedirect, refreshBadges]);

  const contextValue = useMemo(() => ({
    token,
    adminUser,
    authHeaders,
    logout,
    handleUnauthorized,
    badges,
    updateBadges,
    refreshBadges,
  }), [token, adminUser, authHeaders, logout, handleUnauthorized, badges, updateBadges, refreshBadges]);

  if (checkingAuth || !token) {
    return (
      <div className="admin-auth-screen">
        <div className="admin-auth-loading">
          <div
            className="review-spinner"
            style={{ width: 28, height: 28, borderColor: 'rgba(214, 173, 112, 0.3)', borderTopColor: '#c6a36a' }}
          />
          <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 12 }}>
            Verifying administrator session...
          </span>
        </div>
      </div>
    );
  }

  const renderSidebarNav = () => (
    <>
      <div className="admin-sidebar-brand">
        <Link href="/admin" className="admin-sidebar-brand-link">
          <img src="/images/dear-misu-badge.webp" alt="Dear Misu" width={40} height={40} />
          <div>
            <strong>Dear Misu</strong>
            <span>ADMIN PORTAL</span>
          </div>
        </Link>
        <button
          type="button"
          className="admin-sidebar-close-btn"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="admin-sidebar-nav" aria-label="Administrative sections">
        {sectionGroups.map(group => (
          <div key={group.name} className="admin-nav-group">
            <span className="admin-nav-group-label">{group.name}</span>
            <ul className="admin-nav-list">
              {group.items.map(section => {
                const isActive = activeSection.id === section.id;
                const badgeCount = section.badgeKey ? badges[section.badgeKey] : null;
                return (
                  <li key={section.id}>
                    <Link
                      href={section.href}
                      className={`admin-nav-item ${isActive ? 'active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <span className="admin-nav-item-main">
                        <AdminSectionIcon icon={section.icon} size={17} />
                        <span>{section.label}</span>
                      </span>
                      {typeof badgeCount === 'number' && badgeCount > 0 && (
                        <span
                          className={`admin-nav-badge ${section.id === 'reviews' ? 'is-warn' : 'is-success'}`}
                          title={`${badgeCount} ${section.badgeLabel || ''}`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="admin-sidebar-footer">
        <div className="admin-session-card">
          <div className="admin-session-avatar">
            <ShieldCheck size={16} />
          </div>
          <div className="admin-session-meta">
            <strong>{adminUser.username}</strong>
            <span>{adminUser.role}</span>
          </div>
        </div>

        <div className="admin-sidebar-footer-actions">
          <a href="/" target="_blank" rel="noreferrer" className="admin-sidebar-link-btn">
            <ExternalLink size={14} /> View Live Site
          </a>
          <button type="button" onClick={logout} className="admin-sidebar-logout-btn">
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </div>
    </>
  );

  return (
    <AdminSessionContext.Provider value={contextValue}>
      <div className="admin-shell">
        <aside className="admin-sidebar" aria-label="Primary admin sidebar">
          {renderSidebarNav()}
        </aside>

        {mobileNavOpen && (
          <div className="admin-mobile-drawer-backdrop" onClick={() => setMobileNavOpen(false)}>
            <aside
              className="admin-sidebar admin-sidebar-mobile"
              onClick={e => e.stopPropagation()}
              aria-label="Mobile admin sidebar"
            >
              {renderSidebarNav()}
            </aside>
          </div>
        )}

        <div className="admin-shell-main">
          <header className="admin-topbar">
            <div className="admin-topbar-left">
              <button
                type="button"
                className="admin-mobile-menu-btn"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open administrative navigation"
              >
                <Menu size={18} />
              </button>

              <div className="admin-topbar-heading">
                <div className="admin-breadcrumb">
                  <Link href="/admin">Admin Portal</Link>
                  {activeSection.id !== 'overview' && (
                    <>
                      <ChevronRight size={12} />
                      <span>{activeSection.label}</span>
                    </>
                  )}
                </div>
                <h1>{activeSection.id === 'overview' ? 'Administrative Portal' : activeSection.label}</h1>
                <p>{activeSection.description}</p>
              </div>
            </div>

            <div className="admin-topbar-right">
              <nav className="admin-quick-switcher" aria-label="Quick section switch">
                {sectionGroups.flatMap(g => g.items).map(section => {
                  const isActive = activeSection.id === section.id;
                  return (
                    <Link
                      key={section.id}
                      href={section.href}
                      className={`admin-quick-pill ${isActive ? 'active' : ''}`}
                    >
                      <AdminSectionIcon icon={section.icon} size={13} />
                      <span>{section.shortLabel}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </header>

          <main className="admin-shell-content">
            {children}
          </main>
        </div>
      </div>
    </AdminSessionContext.Provider>
  );
}
