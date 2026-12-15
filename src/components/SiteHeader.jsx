'use client';

import { Menu, ShoppingBag, X } from 'lucide-react';
import Link from 'next/link';

const navItems = [
  ['Create Gift', '/create-gift'],
  ['Our Menu', '/menu'],
  ['Our Story', '/story'],
  ['Customer Love', '/reviews'],
  ['Track Order', '/track'],
];

export default function SiteHeader({ count = 0, onOpenCart, onNavigate, routeHref = route => route, headerRef, mobileNav = false, setMobileNav = () => { }, renderMobileNav = true, activeRoute = '' }) {
  const navigate = (event, route) => {
    setMobileNav(false);
    if (route !== '/create-gift') onNavigate?.(event, route);
  };

  return (
    <>
      <header ref={headerRef} className="site-header" id="top">
        <Link className="brand" href="/" onClick={event => navigate(event, '/')} aria-label="Dear Misu home">
          <span className="brand-mark brand-image-mark"><img src="/images/dear-misu-badge.webp" alt="" width="48" height="48" /></span>
          <span className="brand-copy"><strong>Dear Misu</strong><small>T I R A M I S U</small></span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.map(([label, route]) => <a key={route} href={routeHref(route)} aria-current={route === activeRoute ? 'page' : undefined} onClick={event => navigate(event, route)}>{label}</a>)}
        </nav>
        <div className="header-actions">
          <a className="ownly-header-link" href="https://play.google.com/store/apps/details?id=com.ownly.customer" target="_blank" rel="noopener noreferrer" aria-label="Order Dear Misu on OWNLY by Rapido">
            <img src="/images/ownly-hot-pink-icon.png" alt="" width="36" height="36" />
            <span className="ownly-header-label"><strong>Order on OWNLY</strong><small>BY RAPIDO</small></span>
          </a>

          {onOpenCart ? <button className="cart-trigger" type="button" onClick={onOpenCart}><ShoppingBag size={16} /><span>Your Box</span><b>{count}</b></button> : <Link className="cart-trigger" href="/?openCart=true"><ShoppingBag size={16} /><span>Your Box</span><b>{count}</b></Link>}
          <button className="menu-toggle" type="button" onClick={() => setMobileNav(value => !value)} aria-label={mobileNav ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileNav}>{mobileNav ? <X /> : <Menu />}</button>
        </div>
      </header>
      {renderMobileNav && mobileNav && <nav className="mobile-nav open" aria-label="Mobile navigation">
        {navItems.map(([label, route]) => <a key={route} href={routeHref(route)} onClick={event => navigate(event, route)}>{label}</a>)}
        <a href="/review" style={{ color: 'var(--gold)' }}>Share Your Review</a>
      </nav>}
    </>
  );
}
