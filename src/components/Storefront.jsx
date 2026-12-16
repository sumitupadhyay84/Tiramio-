'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Float } from '@react-three/drei';
import { motion, useReducedMotion } from 'motion/react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AlertCircle, ArrowLeft, ArrowUpRight, CakeSlice, Check, CheckCircle2, ChevronDown, Coffee, Copy, Gift, Heart, Info, Instagram, Leaf, Mail, MapPin, MessageCircle, Minus, Package, Phone, Plus, QrCode, ShoppingBag, Sparkles, Truck, X, Youtube } from 'lucide-react';
import CustomerReviews from './CustomerReviews';
import SiteHeader from './SiteHeader';
import { normalizeCampaignFlatNumber, normalizeIndianMobile } from '@/lib/campaignRules.mjs';
import {
  DELIVERY_CITY_OPTIONS,
  OTHER_DELIVERY_LOCATION,
  formatDeliveryAddress,
  sanitizePincode,
  suggestCityFromPincode,
  validateDeliveryLocation,
} from '@/lib/deliveryZones.mjs';

const productVisual = '/images/cocoa-dusted-tiramisu.webp';
const productImages = {
  mini: '/images/dearmisu-mini-real.png',
  classic: '/images/dearmisu-classic-real.png',
  share: '/images/dearmisu-share-real.png'
};
const productVolumes = {
  mini: '150–180 ML',
  classic: '250–300 ML',
  share: '350–400 ML'
};
const products = [
  { id: 'mini', name: 'Dear Misu Mini', price: 119, referencePrice: 129, saving: 10, description: 'Your personal pause. Just enough to make the day sweeter.', image: productImages.mini, volume: productVolumes.mini, tag: 'PERSONAL TREAT · SAVE ₹10', unitValue: '₹119', valueNote: 'Save ₹10 on your personal box' },
  { id: 'classic', name: 'Dear Misu Classic', price: 179, referencePrice: 190, saving: 11, description: 'The just-right box for your favourite dessert moment.', image: productImages.classic, volume: productVolumes.classic, tag: 'MOST LOVED · SAVE ₹11', unitValue: '₹179', valueNote: 'Save ₹59 compared with two Mini boxes' },
  { id: 'share', name: 'Dear Misu Share Box', price: 239, referencePrice: 250, saving: 21, description: 'More layers, more spoons, more reasons to gather.', image: productImages.share, volume: productVolumes.share, tag: 'BEST VALUE · SAVE ₹21', unitValue: '₹239', valueNote: 'Save ₹128 compared with three Mini boxes' }
];
const PICKUP_WINDOWS = ['Flexible / WhatsApp', 'Today · 12–4 PM', 'Today · 4–8 PM', 'Tomorrow'];
const api = process.env.NEXT_PUBLIC_API_URL || '';
const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '918433198122';
const merchantUpi = process.env.NEXT_PUBLIC_MERCHANT_UPI_ID || '8433198122@ptsbi';
const money = n => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const preciseMoney = n => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function sanitizeCampaignPhoneInput(raw) {
  const cleaned = String(raw || '').replace(/[^\d+\s-]/g, '');
  const hasLeadingPlus = cleaned.startsWith('+');
  const withoutExtraPlus = (hasLeadingPlus ? '+' : '') + cleaned.replace(/\+/g, '');
  const digits = withoutExtraPlus.replace(/\D/g, '');
  const maxDigits = hasLeadingPlus || (digits.startsWith('91') && digits.length > 10) ? 12 : 10;
  if (digits.length <= maxDigits) return withoutExtraPlus;

  let keptDigits = 0;
  let result = '';
  for (const ch of withoutExtraPlus) {
    if (/\d/.test(ch)) {
      if (keptDigits >= maxDigits) break;
      keptDigits += 1;
    }
    result += ch;
  }
  return result;
}

function Reveal({ children, className = '', delay = 0 }) {
  const reduce = useReducedMotion();
  return <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.16 }} transition={{ duration: reduce ? 0 : .7, delay, ease: [.2, .7, .25, 1] }}>{children}</motion.div>;
}

function TiramisuHeroModel() {
  const group = useRef(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (!group.current) return;
    group.current.rotation.y = t * 0.45;
    group.current.rotation.x = Math.sin(t * 0.7) * 0.22;
    group.current.position.y = Math.sin(t * 1.1) * 0.12;
  });

  return (
    <group ref={group} position={[0, -0.55, 0]}>
      <mesh position={[0, -1.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.85, 2.05, 0.45, 64]} />
        <meshStandardMaterial color="#5f3425" roughness={0.8} metalness={0.15} />
      </mesh>
      <mesh position={[0, -0.75, 0]} castShadow>
        <cylinderGeometry args={[1.7, 1.85, 0.3, 64]} />
        <meshStandardMaterial color="#c98d54" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.2, 0]} castShadow>
        <cylinderGeometry args={[1.62, 1.75, 0.36, 64]} />
        <meshStandardMaterial color="#f7f0dc" roughness={0.8} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[1.57, 1.7, 0.28, 64]} />
        <meshStandardMaterial color="#c79566" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <cylinderGeometry args={[1.35, 1.52, 0.26, 64]} />
        <meshStandardMaterial color="#f9f1e0" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[1.1, 1.35, 0.22, 64]} />
        <meshStandardMaterial color="#d8b98b" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.38, 0]} castShadow>
        <sphereGeometry args={[0.85, 48, 48]} />
        <meshStandardMaterial color="#f7ecdc" roughness={0.8} metalness={0.05} />
      </mesh>
      <mesh position={[0, 1.7, 0.08]} rotation={[0, 0, -0.2]} castShadow>
        <sphereGeometry args={[0.58, 32, 32]} />
        <meshStandardMaterial color="#d7a25c" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.95, 0.12]} rotation={[0, 0, 0.15]} castShadow>
        <sphereGeometry args={[0.38, 24, 24]} />
        <meshStandardMaterial color="#7b4a2d" roughness={1} />
      </mesh>
    </group>
  );
}

function TiramisuHeroCanvas() {
  return (
    <Canvas camera={{ position: [0, 0, 5.8], fov: 35 }} dpr={[1, 2]}>
      <color attach="background" args={['#24130E']} />
      <ambientLight intensity={1.35} />
      <directionalLight position={[3, 4, 5]} intensity={2.1} color="#ffe9c9" />
      <pointLight position={[-3, -2, 4]} intensity={18} color="#d69d56" />
      <Float speed={2.5} rotationIntensity={0.7} floatIntensity={1.2}>
        <TiramisuHeroModel />
      </Float>
      <ContactShadows position={[0, -2.2, 0]} opacity={0.65} scale={7} blur={2.5} far={5} />
    </Canvas>
  );
}

function CampaignSelect({
  label,
  value,
  options,
  onChange,
  placeholder = 'Choose an option',
  getOptionLabel = option => option,
  hasError = false,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = event => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const focusOption = index => optionRefs.current[Math.max(0, Math.min(index, options.length - 1))]?.focus();
  const selectedIndex = Math.max(0, options.indexOf(value));
  const displayValue = value ? getOptionLabel(value) : placeholder;

  return <div className={`campaign-select${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`} ref={rootRef}>
    <span className="campaign-select-label">{label}</span>
    <button
      ref={triggerRef}
      className={`campaign-select-trigger${!value ? ' is-placeholder' : ''}${hasError ? ' is-invalid' : ''}`}
      type="button"
      aria-label={`${label}: ${displayValue}`}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-required="true"
      aria-invalid={hasError}
      onClick={() => setOpen(current => !current)}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          setOpen(true);
          requestAnimationFrame(() => focusOption(selectedIndex));
        }
      }}
    >
      <span>{displayValue}</span><i aria-hidden="true" />
    </button>
    {open && <div className="campaign-select-options" role="listbox" aria-label={label}>
      {options.map((option, index) => <button
        key={option}
        ref={element => { optionRefs.current[index] = element; }}
        type="button"
        role="option"
        aria-selected={option === value}
        onClick={() => { onChange(option); setOpen(false); triggerRef.current?.focus(); }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown') { event.preventDefault(); focusOption(index + 1); }
          if (event.key === 'ArrowUp') { event.preventDefault(); focusOption(index - 1); }
          if (event.key === 'Home') { event.preventDefault(); focusOption(0); }
          if (event.key === 'End') { event.preventDefault(); focusOption(options.length - 1); }
        }}
      >{getOptionLabel(option)}</button>)}
    </div>}
  </div>;
}

export default function Storefront() {
  const [catalogue, setCatalogue] = useState(products.map(product => ({ ...product, isInStock: true })));
  const [qty, setQty] = useState({ mini: 0, classic: 0, share: 0 });
  const [modal, setModal] = useState('');
  const [toast, setToast] = useState('');
  const [cartNotice, setCartNotice] = useState('');
  const [stockError, setStockError] = useState('');
  const [cartShake, setCartShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [tracking, setTracking] = useState(null);
  const [trackingError, setTrackingError] = useState('');
  const [checkoutStep, setCheckoutStep] = useState('details');
  const [currentOrderRef, setCurrentOrderRef] = useState('');
  const [paymentId, setPaymentId] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', fulfilment: 'Pickup', pickupSlot: PICKUP_WINDOWS[0], city: '', pincode: '', address: '', notes: '' });
  const [checkoutErrors, setCheckoutErrors] = useState({});
  const [trackingForm, setTrackingForm] = useState({ orderId: '', phone: '' });
  const [societyCampaign, setSocietyCampaign] = useState(null);
  const [campaignStep, setCampaignStep] = useState('');
  const [campaignPhone, setCampaignPhone] = useState('');
  const [campaignCouponCode, setCampaignCouponCode] = useState('');
  const [campaignUseCoupon, setCampaignUseCoupon] = useState(false);
  const [campaignMobile, setCampaignMobile] = useState('');
  const [campaignSociety, setCampaignSociety] = useState('');
  const [campaignEntry, setCampaignEntry] = useState(null);
  const [campaignError, setCampaignError] = useState('');
  const [campaignFieldErrors, setCampaignFieldErrors] = useState({});
  const [campaignBusy, setCampaignBusy] = useState(false);
  const [campaignWheelRotation, setCampaignWheelRotation] = useState(0);
  const [campaignProducts, setCampaignProducts] = useState([]);
  const [campaignQuantities, setCampaignQuantities] = useState({});
  const [campaignCustomer, setCampaignCustomer] = useState({ name: '', flatNumber: '', fulfilment: 'Pickup', address: '' });
  const headerRef = useRef(null);
  const heroRef = useRef(null);

  const refreshStockAvailability = useCallback(async () => {
    const response = await fetch(`${api}/api/products`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Current product availability could not be checked. Please try again.');
    const data = await response.json().catch(() => null);
    if (!Array.isArray(data?.products) || data.products.some(product => typeof product.isInStock !== 'boolean')) {
      throw new Error('Current product availability could not be checked. Please try again.');
    }
    const availability = new Map(data.products.map(product => [product.id, product.isInStock]));
    setCatalogue(current => current.map(product => ({ ...product, isInStock: availability.get(product.id) === true })));
    return availability;
  }, []);

  useEffect(() => {
    const refresh = () => refreshStockAvailability().catch(() => { /* Keep the last known menu while offline. */ });
    const onVisibilityChange = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [refreshStockAvailability]);

  useEffect(() => {
    if (typeof window === 'undefined' || new URLSearchParams(window.location.search).get('openCart') !== 'true') return;
    setModal('cart');
    window.history.replaceState(null, '', '/');
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/campaigns/active').then(response => response.json()).then(data => { if (active) setSocietyCampaign(data.campaign || null); }).catch(() => { });
    return () => { active = false; };
  }, []);

  const clearCampaignFieldError = field => {
    setCampaignFieldErrors(prev => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };
  const startSocietyCampaign = () => { setCampaignPhone(''); setCampaignCouponCode(''); setCampaignUseCoupon(false); setCampaignMobile(''); setCampaignSociety(societyCampaign?.societies?.[0] || ''); setCampaignEntry(null); setCampaignWheelRotation(0); setCampaignCustomer({ name: '', flatNumber: '', fulfilment: 'Pickup', address: '' }); setCampaignError(''); setCampaignFieldErrors({}); setCampaignStep('mobile'); };
  const checkCampaignMobile = async event => {
    event.preventDefault(); if (campaignBusy) return;
    const errs = {};
    if (campaignUseCoupon) {
      const code = campaignCouponCode.trim().toUpperCase();
      if (!/^MISU-[A-F0-9]{20}$/.test(code)) {
        errs.couponCode = 'Enter a valid coupon code (MISU- followed by 20 characters).';
      }
    } else {
      if (!normalizeIndianMobile(campaignPhone)) {
        errs.phone = 'Enter a valid 10-digit Indian mobile number starting with 6–9.';
      }
      if (!campaignSociety || !societyCampaign?.societies?.includes(campaignSociety)) {
        errs.society = 'Please select your society.';
      }
    }
    if (Object.keys(errs).length > 0) {
      setCampaignFieldErrors(errs);
      setCampaignError(Object.values(errs)[0]);
      return;
    }
    setCampaignFieldErrors({});
    setCampaignBusy(true); setCampaignError('');
    try {
      const response = await fetch(`/api/campaigns/${societyCampaign.id}/check`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(campaignUseCoupon ? { couponCode: campaignCouponCode.trim().toUpperCase() } : { mobile: campaignPhone }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Check your mobile number.');
      setCampaignMobile(data.mobile);
      if (campaignUseCoupon && data.entry) { setCampaignEntry(data.entry); setCampaignSociety(data.entry.society); setCampaignStep('result'); }
      else if (data.alreadyPlayed) {
        setCampaignUseCoupon(true);
        setCampaignError('A spin is already recorded for this number. Enter your coupon code to continue.');
      } else setCampaignStep('wheel');
    } catch (error) { setCampaignError(error.message); } finally { setCampaignBusy(false); }
  };
  const spinSocietyWheel = async () => {
    if (campaignBusy) return; setCampaignBusy(true); setCampaignError('');
    try {
      const response = await fetch(`/api/campaigns/${societyCampaign.id}/spin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mobile: campaignMobile, society: campaignSociety }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Unable to spin right now.');
      if (!data.entry) {
        setCampaignUseCoupon(true);
        setCampaignStep('mobile');
        setCampaignError('A spin is already recorded for this number. Enter your coupon code to continue.');
        setCampaignBusy(false);
        return;
      }
      const index = Math.max(0, societyCampaign.prizes.findIndex(item => Number(item.discountPercentage) === Number(data.entry.discountPercentage)));
      const offset = (360 - (index * 72 + 36) + 360) % 360;
      setCampaignWheelRotation(value => value - (value % 360) + 1800 + offset);
      window.setTimeout(() => { setCampaignEntry(data.entry); setCampaignStep('result'); setCampaignBusy(false); }, 3500);
    } catch (error) { setCampaignError(error.message); setCampaignBusy(false); }
  };
  const loadCampaignProducts = async () => {
    setCampaignBusy(true); setCampaignError('');
    try {
      const response = await fetch(`/api/campaigns/${societyCampaign.id}/products`); const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to load products.');
      setCampaignProducts(data.products); setCampaignQuantities({}); setCampaignStep('products');
    } catch (error) { setCampaignError(error.message); } finally { setCampaignBusy(false); }
  };
  const campaignQuantityTotal = Object.values(campaignQuantities).reduce((sum, value) => sum + Number(value || 0), 0);
  const campaignSubtotalPaise = campaignProducts.reduce((sum, product) => sum + Number(product.price_paise) * Number(campaignQuantities[product.id] || 0), 0);
  const campaignSubtotal = campaignSubtotalPaise / 100;
  const campaignDiscount = Math.min(Math.floor(campaignSubtotalPaise * Number(campaignEntry?.discountPercentage || 0) / 100), Number(societyCampaign?.maxDiscount || 0) * 100) / 100;
  const submitCampaignEnquiry = async event => {
    event.preventDefault(); if (campaignBusy) return;
    const errs = {};
    const cleanName = campaignCustomer.name.trim();
    if (cleanName.length < 2 || cleanName.length > 100 || /[\u0000-\u001f]/.test(cleanName) || !/[a-zA-Z\u00C0-\u024F\u0900-\u097F]/.test(cleanName)) {
      errs.name = 'Enter your full name (2–100 characters).';
    }
    if (!campaignSociety || !societyCampaign?.societies?.includes(campaignSociety)) {
      errs.society = 'Please choose a participating society.';
    }
    const cleanFlat = normalizeCampaignFlatNumber(campaignCustomer.flatNumber);
    if (!cleanFlat || !/[a-zA-Z0-9]/.test(cleanFlat)) {
      errs.flatNumber = 'Enter a valid flat or house number (e.g. A-1204).';
    }
    const cleanAddress = campaignCustomer.address.trim();
    if (campaignCustomer.fulfilment === 'Delivery' && (cleanAddress.length < 5 || cleanAddress.length > 500)) {
      errs.address = 'Enter a complete delivery address (5–500 characters).';
    }
    if (Object.keys(errs).length > 0) {
      setCampaignFieldErrors(errs);
      setCampaignError(Object.values(errs)[0]);
      return;
    }
    setCampaignFieldErrors({});
    setCampaignBusy(true); setCampaignError('');
    try {
      const response = await fetch(`/api/campaigns/${societyCampaign.id}/enquiry`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mobile: campaignMobile, society: campaignSociety, couponCode: campaignEntry.couponCode, customerName: cleanName, flatNumber: cleanFlat, fulfilment: campaignCustomer.fulfilment, address: campaignCustomer.fulfilment === 'Delivery' ? cleanAddress : '', items: campaignProducts.filter(product => campaignQuantities[product.id] > 0).map(product => ({ productId: product.id, quantity: campaignQuantities[product.id] })) }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Unable to save your request.');
      window.location.assign(data.whatsappUrl);
    } catch (error) { setCampaignError(error.message); } finally { setCampaignBusy(false); }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const lenis = new Lenis({
      duration: 0.7,
      smoothWheel: true,
      lerp: 0.12,
      wheelMultiplier: 1.1,
      touchMultiplier: 1.3
    });
    window.__lenis = lenis;
    let frameId = null;
    const raf = time => {
      lenis.raf(time);
      frameId = requestAnimationFrame(raf);
    };
    frameId = requestAnimationFrame(raf);

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        gsap.utils.toArray('.reveal-block').filter(el => !el.closest('.hero-copy')).forEach(el => {
          gsap.fromTo(el, { y: 38, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 82%' } });
        });
        gsap.to('.hero-visual-wrap', { yPercent: -9, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
        gsap.to('.progress-bar', { scaleX: 1, ease: 'none', transformOrigin: 'left center', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: true } });
      });

      return () => {
        ctx.revert();
        cancelAnimationFrame(frameId);
        lenis.destroy();
      };
    }

    cancelAnimationFrame(frameId);
    lenis.destroy();
    return undefined;
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const scrolled = window.scrollY > 18;
      if (headerRef.current) headerRef.current.classList.toggle('is-scrolled', scrolled);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${api}/api/products`).then(response => { if (!response.ok) throw new Error('Catalogue unavailable'); return response.json(); })
      .then(data => {
        if (!active || !Array.isArray(data.products)) return; setCatalogue(data.products.map(item => ({
          id: item.id, name: item.name, price: Number(item.price), isInStock: item.isInStock !== false, weightGrams: item.weightGrams ?? null,
          volume: productVolumes[item.id] || '',
          referencePrice: item.id === 'mini' ? 129 : item.id === 'classic' ? 190 : 250,
          saving: item.id === 'mini' ? 10 : item.id === 'classic' ? 11 : 21,
          description: item.shortDescription || 'A little dessert moment, made for you.',
          image: productImages[item.id] || productVisual,
          tag: item.badge || (item.id === 'share' ? 'BEST VALUE · SAVE ₹21' : item.id === 'classic' ? 'MOST LOVED · SAVE ₹11' : 'PERSONAL TREAT · SAVE ₹10'),
          unitValue: money(item.price),
          valueNote: item.id === 'share' ? 'Save ₹128 compared with three Mini boxes' : item.id === 'classic' ? 'Save ₹59 compared with two Mini boxes' : 'Save ₹10 on your personal box'
        })));
      })
      .catch(() => { /* Keep the bundled menu as a resilient fallback. */ });
    return () => { active = false; };
  }, []);

  const count = useMemo(() => Object.values(qty).reduce((sum, value) => sum + value, 0), [qty]);
  const total = useMemo(() => catalogue.reduce((sum, item) => sum + item.price * (qty[item.id] || 0), 0), [catalogue, qty]);
  const chosen = useMemo(() => catalogue.filter(item => (qty[item.id] || 0) > 0), [catalogue, qty]);
  const unavailableChosen = useMemo(() => chosen.filter(item => !item.isInStock), [chosen]);
  const allProductsOutOfStock = catalogue.length > 0 && catalogue.every(item => !item.isInStock);
  useEffect(() => {
    const availableIds = new Set(catalogue.map(item => item.id));
    setQty(current => Object.fromEntries(Object.entries(current).filter(([id]) => availableIds.has(id))));
  }, [catalogue]);
  const message = text => { setToast(text); window.clearTimeout(message.timer); message.timer = window.setTimeout(() => setToast(''), 2600); };
  const updateQty = (id, delta) => {
    if (delta > 0 && catalogue.find(item => item.id === id)?.isInStock === false) {
      message('Temporarily unavailable. We’ll be back soon!');
      return;
    }
    setStockError('');
    if (delta < 0) setCartNotice('');
    setQty(old => ({ ...old, [id]: Math.max(0, (old[id] || 0) + delta) }));
    if (delta > 0) {
      setCartNotice('');
      message(`${catalogue.find(p => p.id === id)?.name || 'Dessert'} added to your box.`);
    }
  };
  const open = id => setModal(id);
  const close = () => {
    setModal('');
    setCartNotice('');
    if (checkoutStep === 'confirmed') {
      setCheckoutStep('details');
      setPaymentId('');
    }
  };
  const openChat = text => { window.location.assign(`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`); };

  const routeToSelector = {
    '/': '#top',
    '/menu': '#menu',
    '/story': '#story',
    '/reviews': '#reviews',
    '/track': '#track',
    '/order-smile': '#scan',
    '/scan': '#scan',
  };

  const selectorToRoute = {
    '#top': '/',
    '#menu': '/menu',
    '#story': '/story',
    '#reviews': '/reviews',
    '#track': '/track',
    '#scan': '/order-smile',
    '#order-smile': '/order-smile',
  };

  const getTargetElement = (selector) => {
    const el = document.querySelector(selector);
    if (!el) return null;

    if (selector === '#menu') {
      // Pinpoint the menu content/heading to completely clear the hero section and wave divider
      return el.querySelector('.menu-content') || el.querySelector('.section-heading') || el;
    }
    if (selector === '#story') {
      // Pinpoint story inner content to completely clear top divider flourishes
      return el.querySelector('.story-inner') || el;
    }
    if (selector === '#reviews') {
      return el.querySelector('.rev-section-inner') || el;
    }
    if (selector === '#track') {
      // Pinpoint tracking card container
      return document.querySelector('#track') || el.querySelector('.experience-tracking') || el;
    }
    if (selector === '#scan') {
      // Pinpoint scan & order card
      return el.querySelector('.scan-card') || el.querySelector('.section-wrap') || el;
    }
    return el;
  };

  const scrollToRoute = (route, immediate = false) => {
    if (typeof window === 'undefined') return;

    if (route === '/' || route === '#top') {
      if (window.__lenis && !immediate) {
        window.__lenis.scrollTo(0, { duration: 0.55 });
      } else {
        window.scrollTo({ top: 0, behavior: immediate ? 'auto' : 'smooth' });
      }
      return;
    }

    const selector = routeToSelector[route] || (route.startsWith('#') ? route : `#${route}`);
    const targetEl = getTargetElement(selector);
    if (!targetEl) return;

    const header = headerRef.current || document.querySelector('.site-header');
    const isMobile = window.innerWidth <= 760;
    const headerH = header ? header.offsetHeight : (isMobile ? 68 : 78);
    // 20px clean clearance below header (14px on mobile)
    const breathingRoom = selector === '#track' ? (isMobile ? 16 : 24) : (isMobile ? 14 : 20);
    const dynamicOffset = -(headerH + breathingRoom);

    if (window.__lenis && !immediate) {
      window.__lenis.scrollTo(targetEl, {
        offset: dynamicOffset,
        duration: 0.55,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
      });
    } else {
      const top = targetEl.getBoundingClientRect().top + window.scrollY + dynamicOffset;
      window.scrollTo({ top, behavior: immediate ? 'auto' : 'smooth' });
    }
  };

  const navigateToRoute = (e, route) => {
    if (e && e.preventDefault) e.preventDefault();
    setMobileNav(false);

    const cleanRoute = route.startsWith('/') ? route : (selectorToRoute[route] || '/');

    if (typeof window !== 'undefined' && window.history && window.history.pushState) {
      if (window.location.pathname !== cleanRoute || window.location.hash) {
        window.history.pushState(null, '', cleanRoute);
      }
    }

    scrollToRoute(cleanRoute);
  };

  const scrollToSection = (e, target) => navigateToRoute(e, selectorToRoute[target] || target);

  // Sync scroll position on initial load and when navigating via browser back / forward
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (window.location.hash) {
      const mapped = selectorToRoute[window.location.hash];
      if (mapped) {
        window.history.replaceState(null, '', mapped);
        const timer = setTimeout(() => scrollToRoute(mapped, false), 140);
        return () => clearTimeout(timer);
      }
    }

    const path = window.location.pathname;
    if (path && path !== '/' && routeToSelector[path]) {
      const timer = setTimeout(() => {
        scrollToRoute(path, false);
      }, 140);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      const path = window.location.pathname;
      scrollToRoute(path || '/', false);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const getNextOrderRef = async () => {
    try {
      const response = await fetch(`${api}/api/orders/next-ref`);
      if (response.ok) {
        const data = await response.json();
        if (data.orderRef) return data.orderRef;
      }
    } catch {
      // Fallback to client sequence
    }
    try {
      const stored = parseInt(localStorage.getItem('dearmisu_order_seq') || '1000', 10);
      const next = stored + 1;
      localStorage.setItem('dearmisu_order_seq', String(next));
      return `DEAR-${String(next).padStart(4, '0')}`;
    } catch {
      return `DEAR-${Math.floor(1001 + Math.random() * 8999)}`;
    }
  };

  const showCheckout = () => {
    if (!count) {
      setCartNotice('You need to add to cart first');
      setCartShake(false);
      requestAnimationFrame(() => {
        setCartShake(true);
      });
      setTimeout(() => setCartShake(false), 500);
      return message('You need to add to cart first');
    }
    if (unavailableChosen.length) {
      const names = unavailableChosen.map(item => item.name).join(', ');
      setCartNotice(`${names} ${unavailableChosen.length === 1 ? 'is' : 'are'} no longer available. Remove ${unavailableChosen.length === 1 ? 'it' : 'them'} to continue.`);
      return;
    }
    setCartNotice('');
    setStockError('');
    setCheckoutStep('details');
    setCheckoutErrors({});
    setPaymentId('');
    setPaymentError('');
    setCopiedUpi(false);
    open('checkout');
  };

  const clearCheckoutError = field => {
    setCheckoutErrors(prev => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const deliveryLocationCheck = useMemo(() => {
    if (form.fulfilment !== 'Delivery') return { ok: true };
    return validateDeliveryLocation({ city: form.city, pincode: form.pincode });
  }, [form.fulfilment, form.city, form.pincode]);

  const isDeliveryComingSoon = form.fulfilment === 'Delivery' && deliveryLocationCheck.reason === 'coming_soon';
  const isDeliveryMismatch = form.fulfilment === 'Delivery' && deliveryLocationCheck.reason === 'city_pincode_mismatch';
  const isDeliveryReady = form.fulfilment === 'Delivery' && deliveryLocationCheck.ok;

  const handleProceedToPayment = async (e) => {
    e.preventDefault();
    if (!count || busy) return;
    const errors = {};
    const cleanName = form.name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      errors.name = 'Please enter your name (at least 2 characters).';
    }
    if (!/^[6-9]\d{9}$/.test(form.phone)) {
      errors.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (form.fulfilment === 'Delivery') {
      if (!deliveryLocationCheck.ok) {
        if (deliveryLocationCheck.reason === 'missing_city') errors.city = deliveryLocationCheck.message;
        if (deliveryLocationCheck.reason === 'missing_pincode' || deliveryLocationCheck.reason === 'invalid_pincode') {
          errors.pincode = deliveryLocationCheck.message;
        }
      }
      if (!isDeliveryComingSoon && form.address.trim().length < 5) {
        errors.address = 'Enter house / flat no., street, and landmark (at least 5 characters).';
      }
    }

    if (Object.keys(errors).length > 0 || (form.fulfilment === 'Delivery' && !deliveryLocationCheck.ok)) {
      setCheckoutErrors(errors);
      const firstError = Object.values(errors)[0] || deliveryLocationCheck.message;
      return message(firstError);
    }

    setCheckoutErrors({});

    setBusy(true);
    try {
      const availability = await refreshStockAvailability();
      const unavailable = chosen.filter(item => availability.get(item.id) !== true);
      if (unavailable.length) {
        setStockError(`${unavailable.map(item => item.name).join(', ')} ${unavailable.length === 1 ? 'is' : 'are'} temporarily unavailable. Return to your box and remove ${unavailable.length === 1 ? 'it' : 'them'} to continue.`);
        return;
      }
      setStockError('');
      const ref = await getNextOrderRef();
      setCurrentOrderRef(ref);
      setCheckoutStep('payment');
    } catch {
      message('Unable to initialize order. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const copyUpiId = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(merchantUpi);
    }
    setCopiedUpi(true);
    message('UPI ID copied to clipboard!');
    setTimeout(() => setCopiedUpi(false), 2500);
  };

  const handleVerifyAndSendOrder = async (e) => {
    e.preventDefault();
    if (busy) return;
    const cleanPaymentId = paymentId.trim();
    if (!cleanPaymentId) {
      setPaymentError('Please enter your 12-digit UPI / UTR Transaction ID from the receipt.');
      return;
    }
    if (cleanPaymentId.length < 6) {
      setPaymentError('Please enter a valid UPI / UTR Transaction ID (at least 6 characters).');
      return;
    }
    setPaymentError('');
    setBusy(true);

    const formattedDeliveryAddress = form.fulfilment === 'Delivery'
      ? formatDeliveryAddress({ address: form.address, city: form.city, pincode: form.pincode })
      : null;

    const cleanNotes = form.notes.trim();
    const combinedNotes = form.fulfilment === 'Pickup'
      ? [form.pickupSlot ? `Pickup window: ${form.pickupSlot}` : '', cleanNotes].filter(Boolean).join(' · ').slice(0, 1000) || null
      : cleanNotes || null;

    const payload = {
      orderRef: currentOrderRef,
      customerName: form.name.trim(),
      phone: form.phone,
      fulfilment: form.fulfilment,
      deliveryCity: form.fulfilment === 'Delivery' ? form.city : null,
      pincode: form.fulfilment === 'Delivery' ? sanitizePincode(form.pincode) : null,
      address: formattedDeliveryAddress,
      notes: combinedNotes,
      payment: 'UPI payment',
      paymentId: cleanPaymentId,
      items: chosen.map(item => ({ productId: item.id, quantity: qty[item.id] }))
    };

    try {
      const availability = await refreshStockAvailability();
      const unavailable = chosen.filter(item => availability.get(item.id) !== true);
      if (unavailable.length) {
        setPaymentError(`${unavailable.map(item => item.name).join(', ')} became unavailable during checkout. The order was not placed. If you have already paid, contact us on WhatsApp so we can help with your refund.`);
        return;
      }

      const response = await fetch(`${api}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const orderError = new Error(data.message || 'Could not register order with server.');
        orderError.statusCode = response.status;
        throw orderError;
      }

      const lines = chosen.map(item => `• ${item.name} × ${qty[item.id]} = ${money(item.price * qty[item.id])}`).join('\n');
      const text = `Hi Dear Misu! I have made a UPI payment for my order. Please verify the transaction.\n\n` +
        `✅ *PAYMENT CONFIRMED VIA UPI*\n` +
        `💳 *Payment ID / UTR:* ${cleanPaymentId}\n` +
        `🧾 *Order ID:* ${currentOrderRef}\n` +
        `💰 *Amount Paid:* ${money(total)}\n\n` +
        `👤 *Customer Details:*\n` +
        `• Name: ${form.name.trim()}\n` +
        `• Mobile: ${form.phone}\n` +
        `• Fulfilment: ${form.fulfilment}` +
        (form.fulfilment === 'Pickup' && form.pickupSlot ? `\n• Pickup Window: ${form.pickupSlot}` : '') +
        (form.fulfilment === 'Delivery' && formattedDeliveryAddress ? `\n• Address: ${formattedDeliveryAddress}` : '') +
        (cleanNotes ? `\n• Notes: ${cleanNotes}` : '') +
        `\n\n📦 *Items:*\n${lines}\n\n` +
        `Please confirm receipt and dispatch schedule. Thank you!`;

      openChat(text.replace('PAYMENT CONFIRMED VIA UPI', 'UPI PAYMENT DETAILS - PLEASE VERIFY').replace('Amount Paid:', 'Amount Submitted:'));
      setQty(Object.fromEntries(catalogue.map(item => [item.id, 0])));
      setCheckoutStep('confirmed');
      message(`Order ${currentOrderRef} sent to WhatsApp for payment confirmation.`);
    } catch (error) {
      if (error.statusCode === 409) {
        setPaymentError(`${error.message} If you have already paid, contact us on WhatsApp so we can help with your refund.`);
      } else {
        setPaymentError(error.message || 'Could not submit order. Please retry.');
      }
      message(error.message || 'Could not submit order. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  async function trackOrder(event) {
    event.preventDefault(); setTracking(null); setTrackingError('');
    const cleanRef = trackingForm.orderId.trim().toUpperCase();
    if (!cleanRef || cleanRef.length < 4) return setTrackingError('Enter a valid order reference (e.g. DEAR-2048).');
    if (!/^[6-9]\d{9}$/.test(trackingForm.phone)) return setTrackingError('Enter the 10-digit mobile number used for the order.');
    try {
      const response = await fetch(`${api}/api/orders/${encodeURIComponent(cleanRef)}/track?phone=${encodeURIComponent(trackingForm.phone)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'We could not find that order.');
      setTracking(data);
    } catch (error) { setTrackingError(error.message); }
  }

  const timeline = ['placed', 'confirmed', 'preparing', 'out_for_delivery', 'delivered'];
  const stageLabels = ['Order placed', 'Confirmed', 'Preparing', 'On the way', 'Delivered'];
  const stageDescriptions = ['Your request has reached Dear Misu.', 'Your order is confirmed.', 'Your dessert is being prepared.', 'Your box is on its way.', 'Time for your first spoonful!'];
  const currentStage = tracking ? Math.max(0, timeline.indexOf(tracking.status)) : 0;

  return (
    <>
      <div className="scroll-progress"><span className="progress-bar" /></div>
      <a className="announcement" href="https://play.google.com/store/apps/details?id=com.ownly.customer" target="_blank" rel="noreferrer" aria-label="Order Dear Misu on OWNLY by Rapido">✦ NOW AVAILABLE ON OWNLY BY RAPIDO ✦</a>
      <SiteHeader count={count} onOpenCart={() => open('cart')} onNavigate={navigateToRoute} headerRef={headerRef} mobileNav={mobileNav} setMobileNav={setMobileNav} renderMobileNav={false} />
      {mobileNav && (
        <nav className="mobile-nav open">
          <a href="/create-gift">Create Gift</a>
          <a onClick={e => navigateToRoute(e, '/menu')} href="/menu">Our Menu</a>
          <a onClick={e => navigateToRoute(e, '/story')} href="/story">Our Story</a>
          <a onClick={e => navigateToRoute(e, '/reviews')} href="/reviews">Customer Love</a>
          <a onClick={e => navigateToRoute(e, '/track')} href="/track">Track Order</a>
          <a href="/review" style={{ color: 'var(--gold)' }}>Share Your Review ♡</a>
        </nav>
      )}
      <main>
        <section ref={heroRef} className="hero section-wrap" aria-label="Welcome to Dear Misu">
          <div className="hero-ambient" aria-hidden="true">
            <span className="orb orb-one" />
            <span className="orb orb-two" />
            <span className="orb orb-three" />
            <span className="hero-gold-dust dust-1" />
            <span className="hero-gold-dust dust-2" />
            <span className="hero-gold-dust dust-3" />
            <span className="hero-gold-dust dust-4" />
            <span className="hero-gold-dust dust-5" />
            <span className="hero-gold-dust dust-6" />
          </div>
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="eyebrow reveal-block"><span className="eyebrow-line" /> A LITTLE MOMENT OF INDULGENCE <span className="eyebrow-line" /></div>
              <h1 className="hero-title reveal-block">
                <span className="hero-word-line"><span className="hero-word">Some</span> <span className="hero-word">moments</span></span>
                <span className="hero-word-line"><span className="hero-word">deserve</span> <span className="hero-word">an</span> <span className="hero-word hero-word-accent">extra</span></span>
                <span className="hero-word-line"><span className="hero-word hero-word-accent">spoonful.</span></span>
              </h1>
              <p className="hero-tagline reveal-block">Layers of Love, in Every Bite.</p>
              <p className="hero-desc reveal-block"><span className="hero-desc-desktop">Meet your new little indulgence: soft coffee-kissed layers, dreamy cream and a generous snowfall of cocoa.</span><span className="hero-desc-mobile">Meet your new little indulgence — soft coffee-kissed layers, dreamy cream and a generous snowfall of cocoa.</span></p>
              <div className="hero-actions reveal-block">
                <a className="button button-light" href="/create-gift">Create Gift <Gift size={16} /></a>
                <a className="button button-dark" href="/menu" onClick={e => navigateToRoute(e, '/menu')}>Explore Our Desserts <ArrowUpRight size={16} /></a>
              </div>
              <div className="hero-proof reveal-block"><span className="proof-stars">♥</span><span>MADE WITH LOVE · CREATED FOR YOU</span></div>
            </div>
          </div>
          <div className="hero-art hero-visual-wrap">

            <div className="hero-note" aria-hidden="true">Made with<br /><em>love ♡</em></div>
            <div className="hero-badge"><span>THE</span><strong>Little<br />Luxury</strong><em>You Deserve</em></div>
          </div>
          {societyCampaign && <section className="society-offer-banner" aria-label="Society Special Spin and Win"><div className="society-offer-wheel" aria-hidden="true"><div><Gift size={19} /></div></div><div className="society-offer-copy"><span>Society Special Offer</span><h2>Spin the Wheel. <em>Win Your Misu Surprise!</em></h2></div><p className="society-offer-description">Get a chance to win up to<br /><strong>50% off</strong> on your next Dear Misu order.</p><button type="button" onClick={startSocietyCampaign}>SPIN &amp; WIN NOW <ArrowUpRight size={17} /></button></section>}
          <div className="hero-scroll"><span>Scroll to explore</span><span className="scroll-arrow"><ChevronDown size={16} strokeWidth={1.5} /></span></div>
          <WaveDivider variant="hero" fill="var(--paper)" underFill="rgba(198, 163, 106, 0.16)" stroke="rgba(198, 163, 106, 0.55)" />
        </section>
        <div className="mobile-benefits" aria-label="Premium ingredients, freshly handcrafted, made with love">
          <div className="mobile-benefit"><Leaf aria-hidden="true" /><span>Premium<br />Ingredients</span></div>
          <div className="mobile-benefit"><CakeSlice aria-hidden="true" /><span>Freshly<br />Handcrafted</span></div>
          <div className="mobile-benefit"><Heart aria-hidden="true" /><span>Made<br />with Love</span></div>
        </div>
        <section className="menu-section section-wrap" id="menu">
          <div className="menu-content">
            <Reveal className="section-heading">
              <div>
                <div className="eyebrow left"><span className="desktop-menu-eyebrow">THE MENU</span><span className="mobile-menu-eyebrow">OUR TIRAMISU</span> <span className="eyebrow-line" /></div>
                <h2><span className="desktop-menu-title">Pick your <em>happy.</em></span><span className="mobile-menu-title">Explore Our Desserts</span></h2>
                <p>Three sizes. One very good decision. Made for a little treat or a lot of sharing.</p>
              </div>
            </Reveal>
            {allProductsOutOfStock && <p className="menu-sold-out-message" role="status">All our little indulgences are sold out for now. Fresh layers of happiness are coming soon!</p>}
            <div className="product-grid">{catalogue.map((item, index) => (
              <Reveal key={item.id} delay={index * .1} className={`product-card ${item.id === 'classic' ? 'featured' : ''} ${item.id === 'share' ? 'best-value' : ''} ${item.isInStock ? '' : 'is-sold-out'}`}>
                <div className={`product-photo photo-${item.id}`}>
                  <img className="product-open-gif" src={item.image} alt={`${item.name} packaged tiramisu`} width={712} height={515} loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : undefined} decoding="async" />
                  {!item.isInStock && <span className="sold-out-badge">Sold Out</span>}
                  <span className={`photo-tag ${item.saving > 0 ? 'featured-tag' : ''}`}>
                    {item.id === 'mini' ? <Sparkles size={15} fill="currentColor" /> : item.id === 'classic' ? <Heart size={16} fill="currentColor" /> : <Package size={15} />}
                    {item.tag}
                  </span>
                </div>
                <div className="product-info">
                  <div className="product-meta"><span>0{index + 1} / {item.id.toUpperCase()}</span>{item.volume && <span className="product-capacity">{item.volume}</span>}</div>
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                  {!item.isInStock && <small className="product-stock-message">Temporarily unavailable. We’ll be back soon!</small>}
                  <div className="product-buy">
                    <div className="listing-price">
                      <div className="listing-price-line">
                        <strong>{item.unitValue}</strong>
                        {item.saving > 0 && <del>{money(item.referencePrice)}</del>}
                      </div>
                    </div>
                    {(qty[item.id] || 0) > 0 ? (
                      <div className="add-button listing-add quantity-control" role="group" aria-label={`${item.name} quantity`}>
                        <button type="button" className="quantity-step" onClick={() => updateQty(item.id, -1)} aria-label={`Decrease ${item.name} quantity`}><Minus size={13} /></button>
                        <span className="quantity-value" aria-live="polite" aria-atomic="true">{qty[item.id]}</span>
                        <button type="button" className="quantity-step" onClick={() => updateQty(item.id, 1)} aria-label={`Increase ${item.name} quantity`} disabled={!item.isInStock}><Plus size={13} /></button>
                      </div>
                    ) : (
                      <button className="add-button listing-add" disabled={!item.isInStock} onClick={() => updateQty(item.id, 1)}>{item.isInStock ? 'Add to box' : 'Sold Out'} <span>＋</span></button>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}</div>
          </div>
        </section>
        <CustomerReviews />
        <WaveDivider variant="to-dark" bg="var(--paper)" fill="#241108" underFill="rgba(198, 163, 106, 0.22)" stroke="rgba(214, 173, 112, 0.55)" />
        <section className="story-section" id="story">
          <div className="story-corner-flourish story-flourish-tl" aria-hidden="true">
            <svg viewBox="0 0 320 220" preserveAspectRatio="none" fill="none">
              <path d="M0,0 C120,40 190,120 180,220 L0,220 Z" fill="rgba(240, 218, 186, 0.42)" />
            </svg>
          </div>
          <div className="story-corner-flourish story-flourish-tr" aria-hidden="true">
            <svg viewBox="0 0 340 240" preserveAspectRatio="none" fill="none">
              <path d="M340,0 C220,30 140,110 170,240 L340,240 Z" fill="rgba(240, 218, 186, 0.42)" />
            </svg>
          </div>
          <div className="story-cocoa-dust" aria-hidden="true">

          </div>

          <div className="story-inner section-wrap">
            <Reveal className="story-visual">
              <div className="story-visual-wrap">
                <div className="story-card-backdrop" aria-hidden="true" />
                <div className="story-card-cushion" aria-hidden="true" />

                <div className="story-photo-card">
                  <img src="/images/cocoa-dusted-tiramisu.webp" alt="Cocoa-dusted tiramisu layered with cream in a serving box" width="1200" height="800" loading="lazy" decoding="async" />
                  <div className="story-photo-script" aria-hidden="true">
                    <span>Big<br />happiness.</span>
                    <svg viewBox="0 0 160 12" fill="none">
                      <path d="M4,7 C45,1 115,1 156,6" stroke="#f6dfb7" strokeWidth="2.5" strokeLinecap="round" />
                    </svg>
                  </div>
                </div>

                <div className="story-badge-wrap">
                  <ScallopedBadge />
                </div>
              </div>
            </Reveal>

            <Reveal className="story-copy" delay={0.12}>
              <div className="story-eyebrow-container">
                <div className="story-eyebrow-emblem" aria-hidden="true">
                  <span className="eyebrow-cake-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="17" height="17">
                      <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
                      <path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />
                      <path d="M2 21h20" />
                      <path d="M7 8v2" />
                      <path d="M12 8v2" />
                      <path d="M17 8v2" />
                      <path d="M7 4h.01" />
                      <path d="M12 4h.01" />
                      <path d="M17 4h.01" />
                    </svg>
                  </span>
                </div>
                <div className="story-eyebrow-label">A SWEET LITTLE STORY</div>
              </div>

              <h2 className="story-heading">
                <span>Not just dessert.</span>
                <span className="story-heading-accent">
                  A feeling.
                  <svg className="story-heading-underline" viewBox="0 0 210 14" fill="none" aria-hidden="true">
                    <path d="M2,4 C60,13 140,13 204,5" stroke="#e5a759" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                </span>
              </h2>

              <p className="story-lead">Dear Misu is our love letter to the little moments that deserve something special.</p>

              <p className="story-desc">
                Inspired by the classic Italian favourite, every box brings together coffee-kissed sponge, soft cream and cocoa in a few perfectly indulgent layers. Made to be opened, shared, savoured — and remembered.
              </p>

              <div className="story-features-row">
                <div className="story-feature-pill">
                  <span className="story-feature-icon">
                    <Package size={17} />
                  </span>
                  <div className="story-feature-text">
                    <strong>Layered</strong>
                    <small>with love</small>
                  </div>
                </div>

                <div className="story-feature-pill">
                  <span className="story-feature-icon">
                    <Coffee size={17} />
                  </span>
                  <div className="story-feature-text">
                    <strong>Real</strong>
                    <small>coffee notes</small>
                  </div>
                </div>

                <div className="story-feature-pill">
                  <span className="story-feature-icon">
                    <Sparkles size={17} />
                  </span>
                  <div className="story-feature-text">
                    <strong>Rich &</strong>
                    <small>creamy</small>
                  </div>
                </div>
              </div>

              <div className="story-action-row">
                <a className="story-cta-btn" href="/menu" onClick={e => navigateToRoute(e, '/menu')}>
                  Find your favourite <ArrowUpRight size={15} />
                </a>
                <span className="story-signoff-copy">
                  Made with love <span className="story-heart">♥</span>
                </span>
              </div>
            </Reveal>
          </div>
        </section>
        <WaveDivider variant="to-light" bg="#241108" fill="var(--paper)" underFill="rgba(198, 163, 106, 0.22)" stroke="rgba(214, 173, 112, 0.55)" />
        <ExperienceSection onTrackOrder={() => open('track')} tracking={tracking} />
        <CurveDivider />
        <section className="scan-section" id="scan"><div className="section-wrap"><Reveal className="scan-card"><div className="scan-copy"><div className="eyebrow left">QUICK AS A SCAN <span className="eyebrow-line" /></div><h2>Craving? <em>Scan.</em><br />Order. Smile.</h2><p>Scan to open a WhatsApp chat with Dear Misu. No long forms, no fuss — just your next favourite dessert.</p><a className="underlined-link" href={`https://wa.me/${whatsapp}?text=Hi%20Dear%20Misu!%20I%27d%20like%20to%20order%20tiramisu.`} target="_blank" rel="noreferrer">Chat with us <ArrowUpRight size={15} /></a></div><div className="scan-code-wrap"><div className="scan-qr-frame"><img src="/images/order-qr.png" alt="QR code to order Dear Misu on WhatsApp" width={470} height={470} loading="lazy" /></div><span>SCAN TO ORDER</span><small>WhatsApp · 8433198122</small></div></Reveal></div></section>
        <WaveDivider variant="to-dark" bg="var(--paper)" fill="var(--espresso)" underFill="rgba(198, 163, 106, 0.22)" stroke="rgba(214, 173, 112, 0.55)" />
        <section className="closing-section"><div className="closing-inner section-wrap"><div className="closing-emblem" aria-hidden="true"><span /><span className="closing-cake"><i /><i /><i /></span><span /></div><p>One last spoon?</p><h2>Make room for <em>sweet things.</em></h2><a className="button button-cream" href="/menu" onClick={e => navigateToRoute(e, '/menu')}>Order your Dear Misu <ArrowUpRight size={16} /></a></div></section>
      </main>
      <CurveDivider />
      <footer className="site-footer">
        <div className="footer-divider section-wrap" aria-hidden="true"><span>✦</span></div>
        <div className="footer-main section-wrap">
          <div className="footer-brand">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="brand brand-footer" href="/" onClick={e => navigateToRoute(e, '/')}><span className="brand-mark brand-image-mark"><img src="/images/dear-misu-badge.webp" alt="" width={48} height={48} /></span><span className="brand-copy"><strong>Dear Misu</strong><small>T I R A M I S U</small></span></a>
            <p>Layers of Love, in Every Bite.</p>
            <div className="footer-socials" aria-label="Social media">
              <a href="https://www.instagram.com/dearmisutiramisu" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={20} /></a>
              <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={20} /></a>
              <a href="https://www.youtube.com/" target="_blank" rel="noreferrer" aria-label="YouTube"><Youtube size={20} /></a>
            </div>
          </div>
          <div className="footer-links">
            <div className="footer-col"><b>EXPLORE</b><a href="/create-gift">Create Gift</a><a href="/menu" onClick={e => navigateToRoute(e, '/menu')}>Our Menu</a><a href="/story" onClick={e => navigateToRoute(e, '/story')}>Our Story</a><a href="/reviews" onClick={e => navigateToRoute(e, '/reviews')}>Customer Love</a><a href="/review">Leave a Review</a><a href="/track" onClick={e => navigateToRoute(e, '/track')}>Track Order</a></div>
            <div className="footer-col"><b>GOOD TO KNOW</b><span><Package size={20} />Dessert made with care</span><span><Truck size={20} />Pickup / Delivery Confirmation</span><div className="footer-fssai"><span className="footer-fssai-logo"><img src="/images/fssai-logo.png" alt="" width="96" height="48" /></span><span className="footer-fssai-number"><small>FSSAI Registration No.</small><strong>22726922001763</strong></span></div></div>
            <div className="footer-col footer-support">
              <b>CUSTOMER CARE</b>
              <h3 className="footer-care-heading">Need a little help?</h3>
              <p className="footer-care-desc">Have questions about your order, desserts, delivery, or customer reviews? We&apos;re happy to help.</p>
              <a
                className="footer-care-email"
                href="mailto:dearmisu054@gmail.com?subject=Dear%20Misu%20Customer%20Support"
                aria-label="Email Dear Misu Customer Support at dearmisu054@gmail.com"
              >
                <span className="footer-care-icon" aria-hidden="true"><Mail size={16} strokeWidth={1.9} /></span>
                <span className="footer-care-email-text">dearmisu054@gmail.com</span>
              </a>
            </div>
          </div>
        </div>
        <div className="footer-bottom section-wrap"><span>© {new Date().getFullYear()} Dear Misu Tiramisu. All rights reserved.</span><span>Made with a little extra love <b><Heart size={20} /></b></span>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" onClick={e => navigateToRoute(e, '/')}>Back to top <ArrowUpRight size={17} /></a></div>
      </footer>

      <div className="floating-order"><button className="floating-whatsapp" onClick={() => open('qr')}><QrCode size={13} /> Scan & order</button><button className="floating-cart" onClick={() => open('cart')}>Box <b>{count}</b><strong>{money(total)}</strong></button></div>

      {campaignStep && societyCampaign && <div className="campaign-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !campaignBusy) setCampaignStep(''); }}>
        <section className="campaign-dialog" role="dialog" aria-modal="true" aria-labelledby="campaign-dialog-title">
          <button className="campaign-close" type="button" onClick={() => !campaignBusy && setCampaignStep('')} aria-label="Close">×</button>
          <div className="campaign-dialog-kicker">DEAR MISU · SOCIETY SPECIAL</div>
          {campaignStep === 'mobile' && (
            <>
              <h2 id="campaign-dialog-title">{campaignUseCoupon ? 'Use your Misu coupon' : 'Your Little Misu Surprise Awaits!'}</h2>
              <p>{campaignUseCoupon ? 'Enter your coupon code to retrieve your reward.' : 'Enter your mobile number to unlock your surprise.'}</p>
              <form onSubmit={checkCampaignMobile} className="campaign-form" noValidate>
                {campaignUseCoupon ? (
                  <label>
                    Coupon code
                    <input
                      type="text"
                      autoComplete="off"
                      maxLength={25}
                      placeholder="MISU-…"
                      className={campaignFieldErrors.couponCode ? 'is-invalid' : ''}
                      aria-invalid={Boolean(campaignFieldErrors.couponCode)}
                      value={campaignCouponCode}
                      onChange={event => {
                        const sanitized = event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 25);
                        setCampaignCouponCode(sanitized);
                        clearCampaignFieldError('couponCode');
                        if (campaignError) setCampaignError('');
                      }}
                      required
                    />
                    {campaignFieldErrors.couponCode && <span className="campaign-field-error">{campaignFieldErrors.couponCode}</span>}
                  </label>
                ) : (
                  <>
                    <label>
                      Mobile number
                      <input
                        type="tel"
                        autoComplete="tel-national"
                        inputMode="tel"
                        maxLength={14}
                        placeholder="98765 43210"
                        className={campaignFieldErrors.phone ? 'is-invalid' : ''}
                        aria-invalid={Boolean(campaignFieldErrors.phone)}
                        value={campaignPhone}
                        onChange={event => {
                          setCampaignPhone(sanitizeCampaignPhoneInput(event.target.value));
                          clearCampaignFieldError('phone');
                          if (campaignError) setCampaignError('');
                        }}
                        required
                      />
                      {campaignFieldErrors.phone ? (
                        <span className="campaign-field-error">{campaignFieldErrors.phone}</span>
                      ) : (
                        <span className="campaign-field-hint">10-digit Indian mobile number starting with 6–9</span>
                      )}
                    </label>
                    <CampaignSelect
                      label="Your society"
                      value={campaignSociety}
                      options={societyCampaign.societies}
                      onChange={value => {
                        setCampaignSociety(value);
                        clearCampaignFieldError('society');
                        if (campaignError) setCampaignError('');
                      }}
                    />
                  </>
                )}
                <button type="submit" className="campaign-primary" disabled={campaignBusy}>
                  {campaignBusy ? 'Checking…' : campaignUseCoupon ? 'USE MY COUPON' : 'CONTINUE TO SPIN'}
                </button>
                <button
                  type="button"
                  className="campaign-mode-toggle"
                  onClick={() => {
                    setCampaignUseCoupon(value => !value);
                    setCampaignError('');
                    setCampaignFieldErrors({});
                  }}
                >
                  {campaignUseCoupon ? 'Want to spin instead?' : 'Already have a coupon?'}
                </button>
              </form>
            </>
          )}
          {campaignStep === 'wheel' && <><h2 id="campaign-dialog-title">Spin for your surprise!</h2><p>One spin per mobile number for this campaign.</p><div className="campaign-wheel-wrap"><span className="campaign-pointer" /><div className="campaign-wheel" style={{ transform: `rotate(${campaignWheelRotation}deg)` }}>{(societyCampaign.prizes || []).map((prize, index) => <span key={prize.discountPercentage} style={{ transform: `rotate(${index * 72 + 36}deg) translateY(-102px) rotate(${-index * 72 - 36}deg)` }}>{prize.discountPercentage}%</span>)}</div><button className="campaign-spin-button" type="button" onClick={spinSocietyWheel} disabled={campaignBusy}>{campaignBusy ? '…' : 'SPIN'}</button></div></>}
          {campaignStep === 'result' && campaignEntry && <><div className="campaign-confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, index) => <i key={index} />)}</div><div className="campaign-result-sparkle">✦</div><h2 id="campaign-dialog-title">{campaignEntry.claimStatus !== 'NOT_CLAIMED' || campaignEntry.redemptionStatus !== 'AVAILABLE' ? 'Your Misu surprise' : 'CONGRATULATIONS!'}</h2><p>You just won <strong>{campaignEntry.discountPercentage}% OFF!</strong></p><p>Your next Misu moment just got sweeter!</p><div className="campaign-coupon-card"><span>YOUR REWARD CODE</span><strong>{campaignEntry.couponCode}</strong><small>Valid until {new Date(campaignEntry.expiresAt).toLocaleDateString('en-IN')}</small></div>{campaignEntry.redemptionStatus !== 'AVAILABLE' ? <p className="campaign-error">This reward is {campaignEntry.redemptionStatus.toLowerCase()}.</p> : <button className="campaign-primary" type="button" onClick={loadCampaignProducts} disabled={campaignBusy}>{campaignBusy ? 'Loading…' : 'CLAIM MY REWARD'}</button>}</>}
          {campaignStep === 'products' && <><h2 id="campaign-dialog-title">Make Your Misu Moment Special!</h2><p>Choose your favourite Misu box to claim your reward.</p><div className="campaign-product-list">{campaignProducts.map(product => <article key={product.id}><img src={product.imageUrl} alt={product.name} /><div><strong>{product.name}</strong><span>{preciseMoney(product.price)}</span><small>{product.shortDescription}</small></div><div className="campaign-quantity">{campaignQuantities[product.id] ? <><button type="button" aria-label={`Remove one ${product.name}`} onClick={() => setCampaignQuantities(old => ({ ...old, [product.id]: Math.max(0, (old[product.id] || 0) - 1) }))}>−</button><span>{campaignQuantities[product.id]}</span><button type="button" aria-label={`Add one ${product.name}`} onClick={() => setCampaignQuantities(old => ({ ...old, [product.id]: Math.min(30, (old[product.id] || 0) + 1) }))}>+</button></> : <button className="campaign-add-item" type="button" aria-label={`Add ${product.name} to reward order`} onClick={() => setCampaignQuantities(old => ({ ...old, [product.id]: 1 }))}>Add</button>}</div></article>)}</div>{!campaignProducts.length && <p className="campaign-error">Dessert boxes are temporarily unavailable. Please try again shortly.</p>}<p className="campaign-minimum">Minimum order: {societyCampaign.minQuantity} boxes. Selected: {campaignQuantityTotal}</p><button className="campaign-primary" type="button" disabled={!campaignProducts.length || campaignQuantityTotal < societyCampaign.minQuantity} onClick={() => setCampaignStep('details')}>CONTINUE · {preciseMoney(campaignSubtotal)}</button></>}
          {campaignStep === 'details' && (
            <>
              <h2 id="campaign-dialog-title">Your reward order</h2>
              <div className="campaign-reward-pill">
                <span><Gift size={13} /> {campaignEntry.discountPercentage}% OFF</span>
                <i aria-hidden="true">·</i>
                <span>{campaignQuantityTotal} {campaignQuantityTotal === 1 ? 'box' : 'boxes'}</span>
                <i aria-hidden="true">·</i>
                <span>{campaignMobile}</span>
              </div>
              <form className="campaign-form campaign-details-form" onSubmit={submitCampaignEnquiry} noValidate>
                <div className="campaign-form-row">
                  <label>
                    Your name
                    <input
                      required
                      minLength={2}
                      maxLength={100}
                      placeholder="Enter your full name"
                      className={campaignFieldErrors.name ? 'is-invalid' : ''}
                      aria-invalid={Boolean(campaignFieldErrors.name)}
                      value={campaignCustomer.name}
                      onChange={event => {
                        setCampaignCustomer({ ...campaignCustomer, name: event.target.value });
                        clearCampaignFieldError('name');
                        if (campaignError) setCampaignError('');
                      }}
                    />
                    {campaignFieldErrors.name && <span className="campaign-field-error">{campaignFieldErrors.name}</span>}
                  </label>
                  <label>
                    Mobile number
                    <input
                      className="campaign-readonly-input"
                      value={campaignMobile}
                      readOnly
                      tabIndex={-1}
                      aria-label="Verified mobile number"
                    />
                  </label>
                </div>

                <div className="campaign-form-row">
                  <CampaignSelect
                    label="Society"
                    value={campaignSociety}
                    options={societyCampaign.societies}
                    onChange={value => {
                      setCampaignSociety(value);
                      clearCampaignFieldError('society');
                      if (campaignError) setCampaignError('');
                    }}
                  />
                  <label>
                    Flat number
                    <input
                      required
                      maxLength={30}
                      autoComplete="off"
                      className={campaignFieldErrors.flatNumber ? 'is-invalid' : ''}
                      aria-invalid={Boolean(campaignFieldErrors.flatNumber)}
                      value={campaignCustomer.flatNumber}
                      onChange={event => {
                        setCampaignCustomer({ ...campaignCustomer, flatNumber: event.target.value });
                        clearCampaignFieldError('flatNumber');
                        if (campaignError) setCampaignError('');
                      }}
                      placeholder="e.g. A-1204"
                    />
                    {campaignFieldErrors.flatNumber && <span className="campaign-field-error">{campaignFieldErrors.flatNumber}</span>}
                  </label>
                </div>

                <div className="campaign-field-group">
                  <span className="campaign-select-label">Pickup or delivery</span>
                  <div className="campaign-fulfilment-toggle" role="radiogroup" aria-label="Pickup or delivery">
                    {[
                      { value: 'Pickup', label: 'Pickup', icon: Package },
                      { value: 'Delivery', label: 'Delivery', icon: Truck },
                    ].map(opt => {
                      const Icon = opt.icon;
                      const active = campaignCustomer.fulfilment === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`campaign-fulfilment-option ${active ? 'is-active' : ''}`}
                          onClick={() => {
                            setCampaignCustomer(current => ({ ...current, fulfilment: opt.value }));
                            clearCampaignFieldError('address');
                            if (campaignError) setCampaignError('');
                          }}
                        >
                          <Icon size={14} />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {campaignCustomer.fulfilment === 'Delivery' && (
                  <label>
                    Delivery address
                    <textarea
                      required
                      minLength={5}
                      maxLength={500}
                      rows={2}
                      placeholder="Tower / wing, landmark, or gate instructions"
                      className={campaignFieldErrors.address ? 'is-invalid' : ''}
                      aria-invalid={Boolean(campaignFieldErrors.address)}
                      value={campaignCustomer.address}
                      onChange={event => {
                        setCampaignCustomer({ ...campaignCustomer, address: event.target.value });
                        clearCampaignFieldError('address');
                        if (campaignError) setCampaignError('');
                      }}
                    />
                    {campaignFieldErrors.address && <span className="campaign-field-error">{campaignFieldErrors.address}</span>}
                  </label>
                )}

                <div className="campaign-price-summary">
                  <span>Subtotal <b>{preciseMoney(campaignSubtotal)}</b></span>
                  <span className="campaign-price-discount">
                    {campaignEntry.discountPercentage}% reward discount <b>−{preciseMoney(campaignDiscount)}</b>
                  </span>
                  <strong>
                    Estimated total <b>{preciseMoney(campaignSubtotal - campaignDiscount)}</b>
                  </strong>
                </div>

                <div className="campaign-details-actions">
                  <button
                    type="button"
                    className="campaign-edit-order"
                    onClick={() => { setCampaignError(''); setCampaignStep('products'); }}
                    disabled={campaignBusy}
                  >
                    <ArrowLeft size={14} /> Change boxes
                  </button>
                  <button
                    className="campaign-primary campaign-whatsapp-cta"
                    disabled={campaignBusy || campaignQuantityTotal < societyCampaign.minQuantity}
                  >
                    <MessageCircle size={15} />
                    {campaignBusy ? 'Saving…' : 'CONTINUE TO WHATSAPP'}
                  </button>
                </div>
              </form>
            </>
          )}
          {campaignError && <p className="campaign-error" role="alert">{campaignError}</p>}
          <p className="campaign-privacy-note">{campaignUseCoupon ? 'We use the mobile number linked to your coupon to prepare your order. No OTP is sent.' : 'Your number is used to prevent duplicate spins and prepare your order request. No OTP is sent.'}</p>
        </section>
      </div>}

      {modal === 'cart' && (
        <Modal onClose={close} className="cart-modal" showHeader={false}>
          <div className="cart-modal-art">
            <img src={productVisual} alt="Cocoa-dusted tiramisu in a glass dessert cup" width={1200} height={800} loading="lazy" decoding="async" />
          </div>
          <div className="cart-modal-copy">
            <div className="eyebrow left">YOUR LITTLE BOX <span className="eyebrow-line" /></div>
            <h2>A Good Choice.</h2>
            {chosen.length ? (
              <div className="cart-lines">
                {chosen.map(item => (
                  <div className="cart-line" key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <small>{money(item.price)} each</small>
                      {!item.isInStock && <small className="cart-stock-message">Sold out · remove this item to continue</small>}
                    </div>
                    <div className="cart-line-actions">
                      <button onClick={() => updateQty(item.id, -1)} aria-label={`Remove one ${item.name}`}><Minus size={11} /></button>
                      <b>{qty[item.id]}</b>
                      <button onClick={() => updateQty(item.id, 1)} aria-label={`Add one ${item.name}`} disabled={!item.isInStock}><Plus size={11} /></button>
                    </div>
                    <strong>{money(item.price * qty[item.id])}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-cart-wrap">
                <p className="empty-cart">Your box is waiting for something delicious.</p>
                <button
                  type="button"
                  className="button button-dark empty-cart-browse"
                  onClick={() => { close(); window.location.hash = '#menu'; }}
                >
                  <Sparkles size={13} /> Browse Our Desserts
                </button>
              </div>
            )}
            <div className="cart-footer">
              {cartNotice && (
                <div className="cart-pop-notice" role="alert">
                  <AlertCircle size={15} />
                  <span>{cartNotice}</span>
                </div>
              )}
              <div className="cart-summary">
                <span><ShoppingBag size={15} />Subtotal</span>
                <strong>{money(total)}</strong>
              </div>
              <button
                className={`button button-dark button-full ${cartShake ? 'cart-button-shake' : ''}`}
                onClick={showCheckout}
              >
                <ShoppingBag size={16} />Continue to Details <ArrowUpRight size={17} />
              </button>
            </div>
          </div>
        </Modal>
      )}

      {modal === 'checkout' && (
        <Modal
          title={
            checkoutStep === 'confirmed' ? (
              <>Order <em>Confirmed!</em></>
            ) : checkoutStep === 'payment' ? (
              <>Pay via <em>UPI.</em></>
            ) : (
              <>Let’s get you <em>your Dear Misu.</em></>
            )
          }
          eyebrow={
            checkoutStep === 'confirmed'
              ? 'ORDER PLACED'
              : checkoutStep === 'payment'
                ? `STEP 2 OF 2 · ORDER ${currentOrderRef}`
                : 'STEP 1 OF 2 · YOUR DETAILS'
          }
          onClose={close}
          wide
        >
          {checkoutStep === 'details' && (
            <form className="checkout-form" onSubmit={handleProceedToPayment} noValidate>
              {stockError && <p className="stock-checkout-error" role="alert">{stockError}</p>}
              <div className="form-grid">
                <label>
                  Your name
                  <input
                    maxLength={80}
                    className={checkoutErrors.name ? 'is-invalid' : ''}
                    aria-invalid={Boolean(checkoutErrors.name)}
                    value={form.name}
                    onChange={e => {
                      setForm({ ...form, name: e.target.value });
                      clearCheckoutError('name');
                    }}
                    placeholder="How should we call you?"
                  />
                  {checkoutErrors.name && <span className="checkout-field-error">{checkoutErrors.name}</span>}
                </label>
                <label>
                  Mobile number (WhatsApp)
                  <div className={`checkout-phone-input${checkoutErrors.phone ? ' is-invalid' : ''}`}>
                    <span className="checkout-phone-prefix" aria-hidden="true">+91</span>
                    <input
                      inputMode="numeric"
                      maxLength={10}
                      aria-invalid={Boolean(checkoutErrors.phone)}
                      value={form.phone}
                      onChange={e => {
                        setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) });
                        clearCheckoutError('phone');
                      }}
                      placeholder="10-digit mobile number"
                    />
                  </div>
                  {checkoutErrors.phone && <span className="checkout-field-error">{checkoutErrors.phone}</span>}
                </label>
                <div className="full-span">
                  <span className="field-title">How would you like it?</span>
                  <div className="fulfilment-pills">
                    <button
                      type="button"
                      className={`pill-btn ${form.fulfilment === 'Pickup' ? 'active' : ''}`}
                      onClick={() => {
                        setForm({ ...form, fulfilment: 'Pickup' });
                        setCheckoutErrors(prev => ({ name: prev.name, phone: prev.phone }));
                      }}
                    >
                      <Package size={15} /> Pickup
                    </button>
                    <button
                      type="button"
                      className={`pill-btn ${form.fulfilment === 'Delivery' ? 'active' : ''}`}
                      onClick={() => setForm({ ...form, fulfilment: 'Delivery' })}
                    >
                      <Truck size={15} /> Delivery
                    </button>
                  </div>
                </div>
                {form.fulfilment === 'Pickup' && (
                  <div className="pickup-info-card full-span">
                    <div className="delivery-zone-header">
                      <span className="delivery-zone-title">
                        <Package size={13} /> Self-Pickup Details
                      </span>
                      <span className="delivery-status-pill is-ready">
                        <Check size={12} /> Made Freshly With Love
                      </span>
                    </div>

                    <div className="pickup-slot-group">
                      <span className="pickup-slot-label">Preferred Pickup Window</span>
                      <div className="pickup-slot-pills" role="radiogroup" aria-label="Preferred Pickup Window">
                        {PICKUP_WINDOWS.map(slot => {
                          const active = form.pickupSlot === slot;
                          return (
                            <button
                              key={slot}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              className={`pickup-slot-pill${active ? ' is-active' : ''}`}
                              onClick={() => setForm(current => ({ ...current, pickupSlot: slot }))}
                            >
                              {slot}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pickup-guide-note">
                      <MessageCircle size={15} />
                      <span>
                        Exact pickup location &amp; collection readiness are confirmed on WhatsApp right after UPI verification.
                      </span>
                    </div>
                  </div>
                )}
                {form.fulfilment === 'Delivery' && (
                  <div className="delivery-zone-card full-span">
                    <div className="delivery-zone-header">
                      <span className="delivery-zone-title">
                        <MapPin size={13} /> Delivery Location
                      </span>
                      <span
                        className={`delivery-status-pill ${isDeliveryComingSoon
                          ? 'is-coming-soon'
                          : isDeliveryMismatch
                            ? 'is-warning'
                            : isDeliveryReady
                              ? 'is-ready'
                              : 'is-neutral'
                          }`}
                      >
                        {isDeliveryReady ? (
                          <><Check size={12} /> Available · {form.city}</>
                        ) : isDeliveryComingSoon ? (
                          'Coming Soon'
                        ) : isDeliveryMismatch ? (
                          'Check City & PIN'
                        ) : (
                          'Delhi NCR · 6-digit PIN'
                        )}
                      </span>
                    </div>

                    <div className="delivery-zone-grid">
                      <div className="delivery-city-field">
                        <CampaignSelect
                          label="Delivery City / Area"
                          value={form.city}
                          options={DELIVERY_CITY_OPTIONS}
                          placeholder="Select city / area"
                          getOptionLabel={option => option === OTHER_DELIVERY_LOCATION ? 'Other Location (Outside above)' : option}
                          hasError={Boolean(checkoutErrors.city)}
                          onChange={city => {
                            setForm(current => ({ ...current, city }));
                            clearCheckoutError('city');
                          }}
                        />
                        {checkoutErrors.city && <span className="checkout-field-error">{checkoutErrors.city}</span>}
                      </div>

                      <label>
                        6-digit PIN code
                        <div className={`pincode-input-wrap${checkoutErrors.pincode ? ' is-invalid' : isDeliveryReady ? ' is-valid' : ''}`}>
                          <input
                            inputMode="numeric"
                            maxLength={6}
                            aria-invalid={Boolean(checkoutErrors.pincode)}
                            value={form.pincode}
                            onChange={e => {
                              const nextPin = sanitizePincode(e.target.value);
                              const suggestedCity = nextPin.length === 6 ? suggestCityFromPincode(nextPin) : '';
                              setForm(current => ({
                                ...current,
                                pincode: nextPin,
                                city: !current.city && suggestedCity ? suggestedCity : current.city,
                              }));
                              clearCheckoutError('pincode');
                              if (suggestedCity) clearCheckoutError('city');
                            }}
                            placeholder="e.g. 110001"
                          />
                          {isDeliveryReady && <Check size={14} className="pincode-valid-icon" aria-hidden="true" />}
                        </div>
                        {checkoutErrors.pincode && <span className="checkout-field-error">{checkoutErrors.pincode}</span>}
                      </label>
                    </div>

                    {isDeliveryComingSoon && (
                      <div className="delivery-location-notice is-coming-soon" role="alert">
                        <AlertCircle size={17} />
                        <div className="delivery-location-notice-copy">
                          <strong>Coming Soon in this Location</strong>
                          <span>
                            We currently deliver only in Delhi, Noida, Greater Noida West, Greater Noida &amp; Ghaziabad.
                            You can still place a Pickup order today.
                          </span>
                        </div>
                        <button
                          type="button"
                          className="delivery-switch-pickup"
                          onClick={() => setForm({ ...form, fulfilment: 'Pickup' })}
                        >
                          <Package size={13} /> Switch to Pickup
                        </button>
                      </div>
                    )}

                    {isDeliveryMismatch && (
                      <div className="delivery-location-notice is-warning" role="alert">
                        <AlertCircle size={17} />
                        <div className="delivery-location-notice-copy">
                          <strong>Check City &amp; PIN Code</strong>
                          <span>{deliveryLocationCheck.message}</span>
                        </div>
                      </div>
                    )}

                    <label className="delivery-address-field">
                      Delivery address
                      <textarea
                        rows={2}
                        className={checkoutErrors.address ? 'is-invalid' : ''}
                        aria-invalid={Boolean(checkoutErrors.address)}
                        value={form.address}
                        onChange={e => {
                          setForm({ ...form, address: e.target.value });
                          clearCheckoutError('address');
                        }}
                        placeholder="Flat / house no., tower / street, area, landmark"
                      />
                      {checkoutErrors.address ? (
                        <span className="checkout-field-error">{checkoutErrors.address}</span>
                      ) : !isDeliveryComingSoon ? (
                        <small className="delivery-zone-hint">
                          Delivering across Delhi, Noida, Greater Noida West, Greater Noida &amp; Ghaziabad.
                        </small>
                      ) : null}
                    </label>
                  </div>
                )}
                <label className="full-span">
                  <span className="checkout-label-row">
                    Anything we should know? <small className="opt-label">(Optional)</small>
                  </span>
                  <textarea
                    rows={1}
                    maxLength={900}
                    value={form.notes}
                    onChange={e => setForm({ ...form, notes: e.target.value })}
                    placeholder={
                      form.fulfilment === 'Pickup'
                        ? 'Special box note, preferred pickup time details…'
                        : 'Gate code, call on arrival, delivery instructions…'
                    }
                  />
                </label>
              </div>

              <div className="checkout-summary">
                <div className="checkout-summary-copy">
                  <span>Your box · {count} item{count === 1 ? '' : 's'}</span>
                  <small className="upi-ready-tag">🔒 Payment via Instant UPI (GPay / PhonePe / Paytm / QR)</small>
                </div>
                <strong>{money(total)}</strong>
              </div>

              <button
                className="button button-dark button-full"
                type="submit"
                disabled={busy || isDeliveryComingSoon || isDeliveryMismatch}
              >
                {isDeliveryComingSoon
                  ? 'Coming Soon in this Location'
                  : busy
                    ? 'Preparing order…'
                    : `Proceed to Pay ${money(total)} via UPI`} {!isDeliveryComingSoon && <ArrowUpRight size={16} />}
              </button>
            </form>
          )}

          {checkoutStep === 'payment' && (
            <div className="upi-payment-view">
              <div className="upi-order-meta">
                <span className="meta-badge order-badge">Order: <b>{currentOrderRef}</b></span>
                <span className="meta-badge amount-badge">Payable: <b>{money(total)}</b></span>
              </div>

              <div className="upi-payment-card">
                <div className="upi-vpa-row">
                  <div>
                    <span className="upi-vpa-label">OFFICIAL STORE UPI ID</span>
                    <strong className="upi-vpa-value">{merchantUpi}</strong>
                  </div>
                  <button type="button" className="copy-btn" onClick={copyUpiId}>
                    {copiedUpi ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                  </button>
                </div>

                <div className="upi-qr-box">
                  <div className="qr-image-wrapper">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                        `upi://pay?pa=${merchantUpi}&pn=Dear Misu%20Tiramisu&am=${total}&cu=INR&tn=Order%20${currentOrderRef}`
                      )}`}
                      alt="UPI QR Code"
                      width={180}
                      height={180}
                    />
                  </div>
                  <p className="qr-guide-text">Scan with Google Pay, PhonePe, Paytm, or any UPI app</p>
                </div>

                <div className="upi-intent-action">
                  {/* Primary: Generic UPI intent - opens app chooser on Android / passes to iOS UPI apps */}
                  <a
                    className="button button-dark button-full upi-app-launch upi-primary-btn"
                    href={`upi://pay?pa=${encodeURIComponent(merchantUpi)}&pn=${encodeURIComponent('Dear Misu Tiramisu')}&am=${total}&cu=INR&tn=${encodeURIComponent('Order ' + currentOrderRef)}&tr=${encodeURIComponent(currentOrderRef)}`}
                    onClick={e => {
                      // On desktop/unsupported: fallback to copying UPI ID
                      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
                      if (!isMobile) {
                        e.preventDefault();
                        copyUpiId();
                        message('UPI ID copied! Open your UPI app and pay manually.');
                      }
                    }}
                  >
                    📱 Open UPI App to Pay {money(total)}
                  </a>

                  {/* Per-app deep links with official brand logos */}
                  <div className="upi-apps-grid">

                    {/* Google Pay */}
                    <a className="upi-app-pill" href={`gpay://upi/pay?pa=${encodeURIComponent(merchantUpi)}&pn=${encodeURIComponent('Dear Misu Tiramisu')}&am=${total}&cu=INR&tn=${encodeURIComponent('Order ' + currentOrderRef)}`} title="Pay with Google Pay">
                      <img src="/images/upi/gpay.webp" alt="Google Pay" className="upi-app-logo-img" width={40} height={40} loading="eager" />
                      <span>GPay</span>
                    </a>

                    {/* PhonePe */}
                    <a className="upi-app-pill" href={`phonepe://pay?pa=${encodeURIComponent(merchantUpi)}&pn=${encodeURIComponent('Dear Misu Tiramisu')}&am=${total}&cu=INR&tn=${encodeURIComponent('Order ' + currentOrderRef)}`} title="Pay with PhonePe">
                      <img src="/images/upi/phonepe.webp" alt="PhonePe" className="upi-app-logo-img" width={40} height={40} loading="eager" />
                      <span>PhonePe</span>
                    </a>

                    {/* Paytm */}
                    <a className="upi-app-pill" href={`paytmmp://pay?pa=${encodeURIComponent(merchantUpi)}&pn=${encodeURIComponent('Dear Misu Tiramisu')}&am=${total}&cu=INR&tn=${encodeURIComponent('Order ' + currentOrderRef)}`} title="Pay with Paytm">
                      <img src="/images/upi/paytm.webp" alt="Paytm" className="upi-app-logo-img" width={40} height={40} loading="eager" />
                      <span>Paytm</span>
                    </a>

                    {/* CRED */}
                    <a className="upi-app-pill" href={`credpay://upi/pay?pa=${encodeURIComponent(merchantUpi)}&pn=${encodeURIComponent('Dear Misu Tiramisu')}&am=${total}&cu=INR&tn=${encodeURIComponent('Order ' + currentOrderRef)}`} title="Pay with CRED">
                      <img src="/images/upi/cred.webp" alt="CRED" className="upi-app-logo-img" width={40} height={40} loading="eager" />
                      <span>CRED</span>
                    </a>

                    {/* Amazon Pay */}
                    <a className="upi-app-pill" href={`upi://pay?pa=${encodeURIComponent(merchantUpi)}&pn=${encodeURIComponent('Dear Misu Tiramisu')}&am=${total}&cu=INR&tn=${encodeURIComponent('Order ' + currentOrderRef)}&app=amazon`} title="Pay with Amazon Pay">
                      <img src="/images/upi/amazonpay.webp" alt="Amazon Pay" className="upi-app-logo-img" width={40} height={40} loading="eager" />
                      <span>Amazon</span>
                    </a>

                    {/* BHIM UPI */}
                    <a className="upi-app-pill" href={`upi://pay?pa=${encodeURIComponent(merchantUpi)}&pn=${encodeURIComponent('Dear Misu Tiramisu')}&am=${total}&cu=INR&tn=${encodeURIComponent('Order ' + currentOrderRef)}`} title="Pay with BHIM or any UPI bank app">
                      <img src="/images/upi/bhim.webp" alt="BHIM UPI" className="upi-app-logo-img" width={40} height={40} loading="eager" />
                      <span>BHIM / Other</span>
                    </a>

                  </div>

                  <p className="upi-apps-hint">↑ Tap to open your preferred UPI app directly</p>
                </div>
              </div>

              <form onSubmit={handleVerifyAndSendOrder} className="utr-confirmation-form">
                <div className="utr-field">
                  <label htmlFor="utr-input-field">
                    <strong>Enter 12-digit UPI / UTR Transaction ID *</strong>
                    <span>Complete payment above, then copy the 12-digit UTR/Ref ID from your UPI app receipt</span>
                  </label>
                  <input
                    id="utr-input-field"
                    required
                    value={paymentId}
                    onChange={e => {
                      setPaymentId(e.target.value.trim());
                      if (paymentError) setPaymentError('');
                    }}
                    placeholder="e.g. 431289567123"
                    className={paymentError ? 'input-error' : ''}
                  />
                  {paymentError && <span className="field-error-text" role="alert">{paymentError}</span>}
                </div>

                <p className="order-whatsapp-notice">
                  ⚠️ Your order and official receipt will be sent to WhatsApp only after you enter the Payment ID above.
                </p>

                <div className="modal-dual-actions">
                  <button
                    type="button"
                    className="button button-light btn-back-step"
                    onClick={() => setCheckoutStep('details')}
                    disabled={busy}
                  >
                    <ArrowLeft size={16} /> Edit Details
                  </button>
                  <button
                    type="submit"
                    className="button button-dark btn-confirm-pay"
                    disabled={busy || !paymentId.trim()}
                  >
                    {busy ? 'Registering Order…' : 'Submit UTR & Send to WhatsApp'} <ArrowUpRight size={16} />
                  </button>
                </div>
              </form>
            </div>
          )}

          {checkoutStep === 'confirmed' && (
            <div className="confirmed-view">
              <div className="confirmed-celebration">
                <div className="check-ring">
                  <CheckCircle2 size={44} />
                </div>
                <h3>Order Sent for Confirmation</h3>
                <p>
                  Order <strong>{currentOrderRef}</strong> and UTR <code>{paymentId}</code> were sent to WhatsApp. We’ll confirm the payment shortly.
                </p>
              </div>

              <div className="confirmed-summary-card">
                <div className="summary-item"><span>Order ID</span><strong>{currentOrderRef}</strong></div>
                <div className="summary-item"><span>Payment UTR</span><strong>{paymentId}</strong></div>
                <div className="summary-item"><span>Customer</span><strong>{form.name} ({form.phone})</strong></div>
                <div className="summary-item"><span>Fulfilment</span><strong>{form.fulfilment}</strong></div>
                <div className="summary-item"><span>Order total</span><strong>{money(total)}</strong></div>
              </div>

              <div className="confirmed-review-callout">
                <span>♡ Loved your experience?</span>
                <p>After your first spoonful, share your taste feedback with us!</p>
                <a href="/review" className="button button-light" style={{ width: '100%', minHeight: '42px', fontSize: '12px' }}>
                  Leave a Review Later <ArrowUpRight size={14} />
                </a>
              </div>

              <div className="confirmed-footer-actions">
                <button
                  type="button"
                  className="button button-dark button-full"
                  onClick={() => {
                    close();
                    setCheckoutStep('details');
                  }}
                >
                  Done, Enjoy Your Dear Misu!
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}

      {modal === 'track' && <Modal title={<>Track your <em>box.</em></>} eyebrow="ORDER UPDATES" onClose={close}><form className="track-form" onSubmit={trackOrder}><label>Order reference<input required value={trackingForm.orderId} onChange={e => setTrackingForm({ ...trackingForm, orderId: e.target.value })} placeholder="e.g. DEAR-2048" /></label><label>Mobile number<input required inputMode="numeric" maxLength={10} value={trackingForm.phone} onChange={e => setTrackingForm({ ...trackingForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} placeholder="Phone used for order" /></label><button className="button button-dark button-full" type="submit">Find my order <ArrowUpRight size={16} /></button></form>{trackingError && <div className="track-result"><p>{trackingError}</p></div>}{tracking && <div className="track-result"><h3>{tracking.orderRef} · {String(tracking.status).replaceAll('_', ' ')}</h3><p>{tracking.customerName} · {tracking.fulfilment} · {money(tracking.total)}</p>{stageLabels.map((label, i) => <div className="status-line" key={label}><span className={`status-dot ${i <= currentStage ? 'complete' : ''}`} /><div className="status-copy"><b>{label}</b><small>{stageDescriptions[i]}</small></div></div>)}{tracking.events?.length > 0 && <div className="tracking-events"><b>Latest updates</b>{tracking.events.map((event, i) => <p key={i}>{String(event.status).replaceAll('_', ' ')} · {new Date(event.created_at).toLocaleString()}</p>)}</div>}</div>}<p className="form-disclaimer">Live order status appears after the Express API and PostgreSQL database are connected.</p></Modal>}

      {modal === 'qr' && <Modal onClose={close} className="qr-order-modal" showHeader={false}>
        <div className="qr-order-layout">
          <div className="qr-order-panel">
            <div className="eyebrow left">THE FASTEST WAY TO DEAR MISU <span className="eyebrow-line" /></div>
            <h2>Scan. Order. <em>Smile.</em></h2>
            <div className="qr-code-decoration">
              <span className="qr-ray qr-ray-left" aria-hidden="true" />
              <div className="qr-code-frame"><img src="/images/order-qr.png" alt="Scan to start a Dear Misu WhatsApp order" width={470} height={470} loading="lazy" /></div>
              <span className="qr-ray qr-ray-right" aria-hidden="true" />
            </div>
            <p className="qr-caption">Point your camera here to start a WhatsApp order.</p>
            <a className="qr-whatsapp-cta" href={`https://wa.me/${whatsapp}?text=Hi%20Dear%20Misu!%20I%27d%20like%20to%20order%20tiramisu.`} target="_blank" rel="noreferrer"><span className="whatsapp-mark"><MessageCircle /><Phone /></span> Open WhatsApp <ArrowUpRight size={17} /></a>
            <div className="qr-phone"><span /><Phone size={15} /><a href={`tel:${whatsapp}`}>8433198122</a><span /></div>
          </div>
        </div>
      </Modal>}

      {toast && (() => {
        const isAlertToast = /first|please|unable|valid|enter|coming soon/i.test(toast);
        return (
          <div
            className={`toast show ${isAlertToast ? 'toast-alert' : 'toast-success'}`}
            role="status"
          >
            {isAlertToast ? (
              <AlertCircle size={15} className="toast-icon-svg" />
            ) : (
              <Sparkles size={14} className="toast-icon-svg" />
            )}
            <span>{toast}</span>
          </div>
        );
      })()}
    </>
  );
}

const experienceHighlights = [
  { icon: Coffee, title: 'Coffee-kissed', description: 'A gentle coffee note in every soft layer.' },
  { icon: Sparkles, title: 'Cloud-soft cream', description: 'Silky, smooth and made for slow spoonfuls.' },
  { icon: Package, title: 'Cocoa finish', description: 'A final dusting of chocolatey goodness.' },
  { icon: Heart, title: 'Made to share', description: 'Little boxes for moments worth keeping.' }
];

const trackingStages = ['Placed', 'Preparing', 'On the way', 'Delivered'];
const trackingStageByStatus = {
  placed: 0,
  confirmed: 0,
  preparing: 1,
  out_for_delivery: 2,
  delivered: 3
};

function ExperienceSection({ onTrackOrder, tracking }) {
  const activeStage = tracking ? trackingStageByStatus[tracking.status] ?? -1 : -1;
  const timelineLabel = tracking
    ? `Current order status: ${String(tracking.status).replaceAll('_', ' ')}. Stages: ${trackingStages.join(', ')}.`
    : `Order stages: ${trackingStages.join(', ')}. Track an order to see its current status.`;

  return (
    <section className="experience-section" id="moments">
      <div className="experience-layout">
        <figure className="experience-photo">
          <span className="experience-photo-shadow" aria-hidden="true" />
          <img
            src={productImages.mini}
            alt="Dear Misu Mini tiramisu in a round branded tub on a wooden board"
            width="1200"
            height="800"
            loading="lazy"
            decoding="async"
          />
        </figure>

        <div className="experience-content">
          <Reveal className="experience-intro">
            <div className="eyebrow left">THE DEAR MISU FEELING <span className="eyebrow-line" /></div>
            <h2>A little joy, <em>layer by layer.</em></h2>
            <p>For the coffee lover. For the sweet tooth. For the “just one more spoon” person.</p>
          </Reveal>

          <div className="experience-highlights">
            {experienceHighlights.map(({ icon: Icon, title, description }) => (
              <Reveal className="experience-highlight" key={title}>
                <span className="experience-highlight-icon"><Icon size={25} strokeWidth={1.8} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </Reveal>
            ))}
          </div>

          <Reveal className="experience-tracking-wrap" delay={0.1}>
            <div className="experience-tracking" id="track" aria-labelledby="experience-tracking-title">
              <div className="experience-tracking-copy">
                <h3 id="experience-tracking-title">Where’s my <em>Dear Misu?</em></h3>
                <p>Have an order reference? Follow your order from confirmation to the first spoonful.</p>
                <button className="experience-tracking-button" onClick={onTrackOrder}>
                  Track my order <ArrowUpRight size={17} />
                </button>
              </div>
              <div className="experience-timeline" role="img" aria-label={timelineLabel}>
                <div className="experience-timeline-line" aria-hidden="true" />
                {trackingStages.map((stage, index) => (
                  <div className="experience-timeline-stage" key={stage}>
                    <span
                      className={`experience-timeline-dot${index === activeStage ? ' is-active' : index < activeStage ? ' is-complete' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{stage}</span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function WaveDivider({ variant = 'to-light', bg = 'transparent', fill = 'var(--paper)', underFill = 'rgba(198, 163, 106, 0.16)', stroke = 'rgba(198, 163, 106, 0.55)', className = '' }) {
  const isTypeA = variant === 'hero' || variant === 'to-light';
  return (
    <div className={`section-wave-divider wave-${variant} ${className}`} style={{ backgroundColor: bg }} aria-hidden="true">
      <svg viewBox="0 0 1440 64" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        {isTypeA ? (
          <>
            <path d="M0,38 C280,60 500,14 760,36 C1020,58 1240,16 1440,32 L1440,66 L0,66 Z" fill={underFill} />
            <path d="M0,32 C260,54 480,8 760,30 C1040,52 1260,10 1440,26 L1440,66 L0,66 Z" fill={fill} />
            <path d="M0,32 C260,54 480,8 760,30 C1040,52 1260,10 1440,26" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M0,22 C220,0 440,42 720,20 C1000,-2 1220,44 1440,24 L1440,66 L0,66 Z" fill={underFill} />
            <path d="M0,28 C220,6 440,48 720,26 C1000,4 1220,50 1440,30 L1440,66 L0,66 Z" fill={fill} />
            <path d="M0,28 C220,6 440,48 720,26 C1000,4 1220,50 1440,30" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
}

function CurveDivider({ className = '' }) {
  return (
    <div className={`section-curve-divider ${className}`} aria-hidden="true">
      <svg viewBox="0 0 1440 40" preserveAspectRatio="none">
        <path className="curve-divider-shadow" d="M0 20 C240 2 480 38 720 20 S1200 2 1440 20" />
        <path className="curve-divider-line" d="M0 15 C240 -3 480 33 720 15 S1200 -3 1440 15" />
      </svg>
    </div>
  );
}

function ScallopedBadge() {
  return (
    <svg className="scallop-badge-svg" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="rosette-grad" cx="45%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#fae5c3" />
          <stop offset="65%" stopColor="#f3c98b" />
          <stop offset="100%" stopColor="#dca766" />
        </radialGradient>
        <filter id="rosette-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#35160b" floodOpacity="0.28" />
        </filter>
      </defs>
      <path
        d="M 92.00 50.00 Q 97.08 59.36 88.80 66.07 Q 89.91 76.67 79.70 79.70 Q 76.67 89.91 66.07 88.80 Q 59.36 97.08 50.00 92.00 Q 40.64 97.08 33.93 88.80 Q 23.33 89.91 20.30 79.70 Q 10.09 76.67 11.20 66.07 Q 2.92 59.36 8.00 50.00 Q 2.92 40.64 11.20 33.93 Q 10.09 23.33 20.30 20.30 Q 23.33 10.09 33.93 11.20 Q 40.64 2.92 50.00 8.00 Q 59.36 2.92 66.07 11.20 Q 76.67 10.09 79.70 20.30 Q 89.91 23.33 88.80 33.93 Q 97.08 40.64 92.00 50.00 Z"
        fill="url(#rosette-grad)"
        filter="url(#rosette-shadow)"
        stroke="#c99557"
        strokeWidth="1.2"
      />
      <circle cx="50" cy="50" r="34" stroke="#c08c4e" strokeWidth="0.8" strokeDasharray="2 2" fill="none" opacity="0.6" />
      <g transform="translate(42.5, 23) scale(0.65)" fill="#4e2413">
        <path d="M2 14h20v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4zM2 9h20v3H2V9zm3-5h14a1 1 0 0 1 1 1v2H4V5a1 1 0 0 1 1-1z" />
        <circle cx="12" cy="2" r="1.5" />
      </g>
      <text x="50" y="52" textAnchor="middle" fill="#4a2213" fontSize="7" fontWeight="800" letterSpacing="0.16em" fontFamily="'DM Sans', Arial, sans-serif">MADE</text>
      <text x="50" y="61" textAnchor="middle" fill="#4a2213" fontSize="7" fontWeight="800" letterSpacing="0.16em" fontFamily="'DM Sans', Arial, sans-serif">WITH</text>
      <text x="50" y="70" textAnchor="middle" fill="#4a2213" fontSize="7" fontWeight="800" letterSpacing="0.16em" fontFamily="'DM Sans', Arial, sans-serif">CARE</text>
    </svg>
  );
}

function Modal({ children, title = '', eyebrow = '', onClose = () => { }, wide = false, className = '', showHeader = true }) {
  useEffect(() => {
    document.documentElement.classList.add('has-modal');
    document.body.classList.add('has-modal');
    const lenisInstance = window.__lenis;
    if (lenisInstance) lenisInstance.stop();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.documentElement.classList.remove('has-modal');
      document.body.classList.remove('has-modal');
      if (lenisInstance) lenisInstance.start();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className={`modal-backdrop open${className ? ` ${className}-backdrop` : ''}`}
      role="presentation"
      data-lenis-prevent="true"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      onWheel={e => e.stopPropagation()}
      onTouchMove={e => e.stopPropagation()}
    >
      <div
        className={`modal ${wide ? 'modal-checkout' : ''} ${className}`}
        role="dialog"
        aria-modal="true"
        data-lenis-prevent="true"
        onClick={e => e.stopPropagation()}
        onWheel={e => e.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <X size={22} />
        </button>
        {showHeader && (
          <>
            <div className="eyebrow left">{eyebrow} <span className="eyebrow-line" /></div>
            <h2>{title}</h2>
          </>
        )}
        {children}
      </div>
    </div>
  );
}
