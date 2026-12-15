'use client';

import { ArrowUpRight, Heart, Instagram, Mail, MessageCircle, Package, Truck, Youtube } from 'lucide-react';
import Link from 'next/link';

export default function SiteFooter({ onNavigate, routeHref = route => route, whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '918433198122' }) {
  const navigate = (event, route) => onNavigate?.(event, route);

  return (
    <footer className="site-footer">
      <div className="footer-divider section-wrap" aria-hidden="true"><span>✦</span></div>
      <div className="footer-main section-wrap">
        <div className="footer-brand">
          <Link className="brand brand-footer" href="/" onClick={event => navigate(event, '/')}>
            <span className="brand-mark brand-image-mark"><img src="/images/dear-misu-badge.webp" alt="" width="48" height="48" /></span>
            <span className="brand-copy"><strong>Dear Misu</strong><small>T I R A M I S U</small></span>
          </Link>
          <p>Layers of Love, in Every Bite.</p>
          <div className="footer-socials" aria-label="Social media">
            <a href="https://www.instagram.com/dearmisutiramisu" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={20} /></a>
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={20} /></a>
            <a href="https://www.youtube.com/" target="_blank" rel="noreferrer" aria-label="YouTube"><Youtube size={20} /></a>
          </div>
        </div>
        <div className="footer-links">
          <div className="footer-col"><b>EXPLORE</b><Link href="/create-gift">Create Gift</Link><a href={routeHref('/menu')} onClick={event => navigate(event, '/menu')}>Our Menu</a><a href={routeHref('/story')} onClick={event => navigate(event, '/story')}>Our Story</a><a href={routeHref('/reviews')} onClick={event => navigate(event, '/reviews')}>Customer Love</a><Link href="/review">Leave a Review</Link><a href={routeHref('/track')} onClick={event => navigate(event, '/track')}>Track Order</a></div>
          <div className="footer-col"><b>GOOD TO KNOW</b><span><Package size={20} />Dessert made with care</span><span><Truck size={20} />Pickup / Delivery Confirmation</span><div className="footer-fssai"><span className="footer-fssai-logo"><img src="/images/fssai-logo.png" alt="" width="96" height="48" /></span><span className="footer-fssai-number"><small>FSSAI Registration No.</small><strong>22726922001763</strong></span></div></div>
          <div className="footer-col footer-support">
            <b>CUSTOMER CARE</b>
            <h3 className="footer-care-heading">Need a little help?</h3>
            <p className="footer-care-desc">Have questions about your order, desserts, delivery, or customer reviews? We&apos;re happy to help.</p>
            <a className="footer-care-email" href="mailto:dearmisu054@gmail.com?subject=Dear%20Misu%20Customer%20Support" aria-label="Email Dear Misu Customer Support at dearmisu054@gmail.com">
              <span className="footer-care-icon" aria-hidden="true"><Mail size={16} strokeWidth={1.9} /></span>
              <span className="footer-care-email-text">dearmisu054@gmail.com</span>
            </a>
          </div>
        </div>
      </div>
      <div className="footer-bottom section-wrap">
        <span>© {new Date().getFullYear()} Dear Misu Tiramisu. All rights reserved.</span>
        <span>Made with a little extra love <b><Heart size={20} /></b></span>
        <a href="#top">Back to top <ArrowUpRight size={17} /></a>
      </div>
    </footer>
  );
}
