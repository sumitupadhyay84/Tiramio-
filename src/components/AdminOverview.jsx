'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Gift,
  Layers,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { AdminSectionIcon, useAdminSession } from './AdminShell';
import { getManageableAdminSections } from '@/lib/adminSections';

const api = process.env.NEXT_PUBLIC_API_URL || '';

function getLiveCampaignCount(campaigns = []) {
  const now = Date.now();
  return campaigns.filter(
    c => c.is_active && new Date(c.start_at).getTime() <= now && new Date(c.end_at).getTime() >= now
  );
}

export default function AdminOverview() {
  const { token, adminUser, authHeaders, handleUnauthorized, updateBadges } = useAdminSession();
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [reviewStats, setReviewStats] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [products, setProducts] = useState(null);
  const [featuredAnalytics, setFeaturedAnalytics] = useState(null);
  const [error, setError] = useState('');

  const sections = getManageableAdminSections();

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const hdrs = authHeaders();
      const [revRes, campRes, prodRes] = await Promise.all([
        fetch(`${api}/api/admin/reviews/stats`, { headers: hdrs }),
        fetch('/api/admin/campaigns', { headers: hdrs }),
        fetch('/api/admin/products', { headers: hdrs, cache: 'no-store' }),
      ]);

      if (revRes.status === 401 || campRes.status === 401 || prodRes.status === 401) {
        handleUnauthorized();
        return;
      }

      const nextBadges = {};

      if (revRes.ok) {
        const revData = await revRes.json();
        setReviewStats(revData);
        if (typeof revData?.pending === 'number') {
          nextBadges.pendingReviews = revData.pending;
        }
      }

      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(Array.isArray(prodData.products) ? prodData.products : []);
      }

      if (campRes.ok) {
        const campData = await campRes.json();
        const list = Array.isArray(campData.campaigns) ? campData.campaigns : [];
        setCampaigns(list);

        const activeOnes = getLiveCampaignCount(list);
        nextBadges.activeCampaigns = activeOnes.length;

        const primaryCampaign = activeOnes[0] || list[0];
        if (primaryCampaign) {
          const analyticsRes = await fetch(`/api/admin/campaigns/${primaryCampaign.id}/analytics`, {
            headers: hdrs,
          });
          if (analyticsRes.ok) {
            setFeaturedAnalytics({
              campaign: primaryCampaign,
              data: await analyticsRes.json(),
            });
          } else {
            setFeaturedAnalytics(null);
          }
        } else {
          setFeaturedAnalytics(null);
        }
      }

      if (Object.keys(nextBadges).length > 0) {
        updateBadges(nextBadges);
      }
    } catch {
      setError('Some administrative metrics could not be loaded. Individual sections remain accessible below.');
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [token, authHeaders, handleUnauthorized, updateBadges]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const isInitialLoading = loading && !hasLoaded;
  const activeCampaigns = getLiveCampaignCount(campaigns);
  const primaryCampaign = activeCampaigns[0] || campaigns[0] || null;

  const getSectionMetrics = (sectionId) => {
    if (sectionId === 'reviews') {
      return [
        { label: 'Total Reviews', value: isInitialLoading ? null : (reviewStats?.total ?? '—') },
        {
          label: 'Pending',
          value: isInitialLoading ? null : (reviewStats?.pending ?? '—'),
          tone: !isInitialLoading && (reviewStats?.pending || 0) > 0 ? 'warn' : 'default',
        },
        { label: 'Published', value: isInitialLoading ? null : (reviewStats?.approved ?? '—'), tone: 'success' },
        {
          label: 'Avg Rating',
          value: isInitialLoading ? null : (reviewStats?.approved > 0 ? `${Number(reviewStats.averageRating).toFixed(1)} / 5` : '—'),
        },
      ];
    }

    if (sectionId === 'campaigns') {
      return [
        { label: 'Total Campaigns', value: isInitialLoading ? null : campaigns.length },
        {
          label: 'Live Now',
          value: isInitialLoading ? null : activeCampaigns.length,
          tone: !isInitialLoading && activeCampaigns.length > 0 ? 'success' : 'default',
        },
        {
          label: 'Spins (Primary)',
          value: isInitialLoading ? null : (featuredAnalytics?.data?.spins ?? '—'),
        },
        {
          label: 'Redeemed',
          value: isInitialLoading ? null : (featuredAnalytics?.data?.redeemed ?? '—'),
        },
      ];
    }

    if (sectionId === 'products') {
      const list = Array.isArray(products) ? products : [];
      const inStock = list.filter(item => item.isInStock).length;
      const outStock = list.length - inStock;
      return [
        { label: 'Products', value: isInitialLoading ? null : (products ? list.length : '—') },
        { label: 'In Stock', value: isInitialLoading ? null : (products ? inStock : '—'), tone: 'success' },
        { label: 'Out of Stock', value: isInitialLoading ? null : (products ? outStock : '—'), tone: outStock > 0 ? 'warn' : 'default' },
      ];
    }

    return [];
  };

  return (
    <div className="admin-overview">
      <div className="admin-section-toolbar">
        <div className="admin-overview-greeting">
          <span className="admin-overview-eyebrow">
            <ShieldCheck size={13} /> SIGNED IN AS {adminUser.username.toUpperCase()}
          </span>
          <h2>Unified Administrative Workspace</h2>
          <p>
            Select a management section below or use the sidebar to administer customer reviews, promotional campaigns, and future modules.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn admin-btn-ghost"
          onClick={loadOverview}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'spinning' : ''} />
          Refresh Overview
        </button>
      </div>

      {error && (
        <div className="admin-overview-notice" role="status">
          {error}
        </div>
      )}

      {/* Cross-Section Summary Strip */}
      <div className="admin-overview-kpis">
        <Link href="/admin/reviews" className="admin-overview-kpi-card is-interactive">
          <div className="admin-stat-header">
            <span>Pending Reviews</span>
            <Clock size={16} className="stat-icon-warn" />
          </div>
          {isInitialLoading ? (
            <>
              <span className="admin-skeleton-val" />
              <span className="admin-skeleton-line" />
            </>
          ) : (
            <>
              <strong className={(reviewStats?.pending || 0) > 0 ? 'stat-pending-val' : ''}>
                {reviewStats?.pending ?? 0}
              </strong>
              <small>
                {(reviewStats?.pending || 0) > 0
                  ? 'Awaiting moderation decision'
                  : 'Moderation queue is clear'}
              </small>
            </>
          )}
        </Link>

        <Link href="/admin/reviews" className="admin-overview-kpi-card is-interactive">
          <div className="admin-stat-header">
            <span>Storefront Rating</span>
            <Star size={16} fill="#c6a36a" stroke="#c6a36a" />
          </div>
          {isInitialLoading ? (
            <>
              <span className="admin-skeleton-val" />
              <span className="admin-skeleton-line" />
            </>
          ) : (
            <>
              <strong>
                {reviewStats?.approved > 0 ? Number(reviewStats.averageRating).toFixed(1) : '—'}
                <span className="stat-max"> / 5</span>
              </strong>
              <small>
                {reviewStats?.approved ?? 0} published · {reviewStats?.verifiedCount ?? 0} verified
              </small>
            </>
          )}
        </Link>

        <Link href="/admin/campaigns" className="admin-overview-kpi-card is-interactive">
          <div className="admin-stat-header">
            <span>Active Campaigns</span>
            <Gift size={16} className="stat-icon-green" />
          </div>
          {isInitialLoading ? (
            <>
              <span className="admin-skeleton-val" />
              <span className="admin-skeleton-line" />
            </>
          ) : (
            <>
              <strong className={activeCampaigns.length > 0 ? 'stat-approved-val' : ''}>
                {activeCampaigns.length}
              </strong>
              <small>
                {primaryCampaign
                  ? primaryCampaign.name
                  : 'No campaigns created yet'}
              </small>
            </>
          )}
        </Link>

        <Link href="/admin/campaigns" className="admin-overview-kpi-card is-interactive">
          <div className="admin-stat-header">
            <span>Campaign Engagement</span>
            <Sparkles size={16} className="stat-icon-gold" />
          </div>
          {isInitialLoading ? (
            <>
              <span className="admin-skeleton-val" />
              <span className="admin-skeleton-line" />
            </>
          ) : (
            <>
              <strong>{featuredAnalytics?.data?.spins ?? 0}</strong>
              <small>
                {featuredAnalytics
                  ? `${featuredAnalytics.data?.enquiries ?? 0} enquiries · ${featuredAnalytics.data?.verified_claims ?? 0} verified claims`
                  : `${campaigns.length} configured campaign${campaigns.length === 1 ? '' : 's'}`}
              </small>
            </>
          )}
        </Link>
      </div>

      {/* Extensible Administrative Sections Grid */}
      <section className="admin-modules-section" aria-labelledby="admin-modules-heading">
        <div className="admin-modules-header">
          <div>
            <h3 id="admin-modules-heading">Administrative Sections</h3>
            <p>All registered management modules are organized here for quick access and consistent control.</p>
          </div>
          <span className="admin-modules-count">
            <Layers size={13} /> {sections.length} Active {sections.length === 1 ? 'Section' : 'Sections'}
          </span>
        </div>

        <div className="admin-modules-grid">
          {sections.map((section, index) => {
            const metrics = getSectionMetrics(section.id);
            const stepNum = String(section.order || index + 1).padStart(2, '0');
            return (
              <article key={section.id} className="admin-module-card">
                <div className="admin-module-card-top">
                  <div className="admin-module-icon-wrap">
                    <AdminSectionIcon icon={section.icon} size={22} />
                  </div>
                  <div className="admin-module-badges">
                    <span className="admin-module-number">Section {stepNum}</span>
                    <span className="admin-module-group">{section.group}</span>
                  </div>
                </div>

                <div className="admin-module-body">
                  <h4>{section.label}</h4>
                  <p>{section.description}</p>
                </div>

                {metrics.length > 0 && (
                  <div className="admin-module-metrics">
                    {metrics.map(metric => (
                      <div key={metric.label} className="admin-module-metric">
                        {metric.value === null ? (
                          <span className="admin-skeleton-val is-compact" />
                        ) : (
                          <strong className={metric.tone ? `tone-${metric.tone}` : ''}>
                            {metric.value}
                          </strong>
                        )}
                        <span>{metric.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {section.capabilities?.length > 0 && (
                  <div className="admin-module-capabilities">
                    {section.capabilities.map(cap => (
                      <span key={cap} className="admin-capability-chip">
                        <CheckCircle2 size={11} /> {cap}
                      </span>
                    ))}
                  </div>
                )}

                <div className="admin-module-footer">
                  <Link href={section.href} className="admin-module-cta">
                    <span>{section.ctaLabel || `Open ${section.label}`}</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Quick Action Bar */}
      <section className="admin-quick-actions-strip" aria-label="Administrative status">
        <div className="admin-quick-actions-copy">
          <MessageSquare size={16} />
          <div>
            <strong>Scalable Portal Architecture</strong>
            <span>
              New administrative sections added to the portal registry automatically appear in the sidebar, quick switcher, and this directory.
            </span>
          </div>
        </div>
        <div className="admin-quick-actions-links">
          {sections.map(section => (
            <Link key={section.id} href={section.href} className="admin-btn admin-btn-ghost">
              {section.shortLabel} <ArrowRight size={13} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
