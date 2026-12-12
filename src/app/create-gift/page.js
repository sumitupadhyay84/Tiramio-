'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Frown, Handshake, Heart, Star } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Swiper, SwiperSlide } from 'swiper/react';
import { EffectCoverflow, Keyboard, Mousewheel } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/effect-coverflow';
import './gifting.css';

const emotions = [
  { id: 'happy', name: 'Happy', mark: '✦', line: 'Make someone smile.' },
  { id: 'thank-you', name: 'Thank You', mark: '♡', line: 'For all they do.' },
  { id: 'sorry', name: 'Sorry', mark: '…', line: 'A gentle way to begin.' },
  { id: 'proud', name: 'Proud Moment', mark: '✺', line: 'Celebrate their journey.' },
];

const boxes = [
  { id: 'classic', name: 'Classic Acrylic', capacity: '250 ml', note: 'Clear, minimal keepsake', image: '/images/classic-acrylic-250ml.webp' },
  { id: 'square', name: 'Square Acrylic', capacity: '350 ml', note: 'A contemporary silhouette', image: '/images/square-acrylic-container.png' },
];

const giftPackages = [
  { id: 'love', name: 'With Love', note: 'For someone cherished', image: '/images/gift-package-love.webp' },
  { id: 'celebrate', name: 'Celebrate', note: 'For joyful milestones', image: '/images/gift-package-celebrate.webp' },
  { id: 'gratitude', name: 'Deep Gratitude', note: 'A thoughtful thank you', image: '/images/gift-package-gratitude.webp' },
  { id: 'because', name: 'Just Because', note: 'A little surprise', image: '/images/gift-package-because.webp' },
];
const greetingCards = [
  { id: 'sorry', title: "I'm Sorry", image: '/images/dearmisu-greeting-sorry.webp' },
  { id: 'birthday', title: 'Happy Birthday', image: '/images/dearmisu-greeting-birthday.webp' },
  { id: 'love', title: 'With Love', image: '/images/dearmisu-greeting-love.webp' },
  { id: 'thank-you', title: 'Thank You', image: '/images/dearmisu-greeting-thank-you.webp' },
];

const greetingByEmotion = { happy: 'birthday', 'thank-you': 'thank-you', sorry: 'sorry', proud: 'birthday' };

const emptyAddress = { name: '', phone: '', address: '', city: '', state: '', pin: '' };

export default function CreateGiftPage() {
  const [mobileNav, setMobileNav] = useState(false);
  const [emotionId, setEmotionId] = useState('happy');
  const [boxId, setBoxId] = useState('classic');
  const [giftPackageId, setGiftPackageId] = useState('');
  const [card, setCard] = useState('Happy Birthday');
  const [wordsStep, setWordsStep] = useState(false);
  const [cardPreview, setCardPreview] = useState(null);
  const [address, setAddress] = useState(emptyAddress);
  const deliveryFieldsRef = useRef(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const emotion = emotions.find(item => item.id === emotionId);

  useEffect(() => {
    if (!cardPreview) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = event => {
      if (event.key === 'Escape') setCardPreview(null);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [cardPreview]);

  const selectEmotion = id => {
    setEmotionId(id);
    const suggestedCard = greetingCards.find(item => item.id === greetingByEmotion[id]);
    setCard(suggestedCard?.title || greetingCards[0].title);
    setReady(false);
    setError('');
  };

  const updateAddress = event => {
    const { name, value } = event.target;
    setAddress(current => ({ ...current, [name]: name === 'phone' ? value.replace(/\D/g, '').slice(0, 10) : name === 'pin' ? value.replace(/\D/g, '').slice(0, 6) : value }));
    setReady(false);
    setError('');
  };

  const continueToDelivery = () => {
    setWordsStep(true);
    setError('');
  };

  const customizeOrder = async () => {
    const readField = name => {
      const control = deliveryFieldsRef.current?.querySelector(`[name="${name}"]`);
      return control ? control.value : address[name];
    };
    const phoneDigits = String(readField('phone') || '').replace(/\D/g, '');
    const phone = phoneDigits.length === 12 && phoneDigits.startsWith('91') ? phoneDigits.slice(2) : phoneDigits;
    const submittedAddress = {
      name: String(readField('name') || '').trim(),
      phone,
      address: String(readField('address') || '').trim(),
      city: String(readField('city') || '').trim(),
      state: String(readField('state') || '').trim(),
      pin: String(readField('pin') || '').replace(/\D/g, ''),
    };
    setAddress(submittedAddress);
    if (!giftPackageId) return setError('Choose a gift packaging box.');
    if (submittedAddress.name.length < 2) return setError('Enter your name.');
    if (!/^[6-9]\d{9}$/.test(submittedAddress.phone)) return setError('Enter a valid 10-digit mobile number.');
    if (submittedAddress.address.length < 5) return setError('Enter your delivery address.');
    if (submittedAddress.city.length < 2 || submittedAddress.state.length < 2) return setError('Enter your city and state.');
    if (!/^\d{6}$/.test(submittedAddress.pin)) return setError('Enter a valid 6-digit PIN code.');
    setError('');
    setSubmitting(true);
    try {
      const response = await fetch('/api/gifts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          emotion: emotionId,
          boxId,
          giftPackageId,
          card,
          recipientName: submittedAddress.name,
          phone: submittedAddress.phone,
          address: submittedAddress.address,
          city: submittedAddress.city,
          state: submittedAddress.state,
          pin: submittedAddress.pin,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Unable to prepare your gift request.');
      if (typeof result.whatsappUrl !== 'string' || !result.whatsappUrl.startsWith('https://wa.me/')) {
        throw new Error('The WhatsApp link could not be prepared. Please try again.');
      }
      setReady(true);
      window.location.assign(result.whatsappUrl);
    } catch (submitError) {
      setError(submitError.message || 'Unable to prepare your gift request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="gift-page">
      <div className="gift-chrome">
        <div className="gift-announcement"><span aria-hidden="true">✦</span> A LITTLE BOX OF HAPPINESS · HANDCRAFTED WITH CARE <span aria-hidden="true">✦</span></div>
        <SiteHeader count={0} mobileNav={mobileNav} setMobileNav={setMobileNav} activeRoute="/create-gift" routeHref={route => route === '/create-gift' ? route : `/#${route.slice(1)}`} />
      </div>

      <div className={`gift-layout ${wordsStep ? 'words-mode' : ''}`}>
        <aside className="gift-preview" aria-label="Live gift preview">
          <div className="preview-sentiment-heading"><span>✦ &nbsp; OUR 4 GIFTING SENTIMENTS &nbsp; ✦</span><p>Choose a sentiment to express what words cannot.</p></div>
          <div className="preview-photo"><img src="/images/dearmisu-gift-preview-mobile.webp" alt="Four Dear Misu gift boxes in blush, gold, sage, and lilac" /></div>
          <div className="preview-info-panel">
            <section className="meaningful-boxes"><h2>4 Meaningful Gift Boxes</h2><ul><li><i className="sentiment-dot dot-love" /><span><strong>With Love</strong> — Anniversaries, apologies, heartfelt devotion</span></li><li><i className="sentiment-dot dot-celebrate" /><span><strong>Celebrate</strong> — Birthdays, congratulations, proud moments</span></li><li><i className="sentiment-dot dot-gratitude" /><span><strong>Deep Gratitude</strong> — Thank you, well wishes, gentle support</span></li><li><i className="sentiment-dot dot-because" /><span><strong>Just Because</strong> — Thinking of you, sweet surprises</span></li></ul></section>
            <section className="preview-summary"><h2>Your Gift in the Making</h2><p><strong>Packaging:</strong> {giftPackages.find(item => item.id === giftPackageId)?.name || 'Choose a box'}</p><p><strong>{emotion?.name || 'Happy'}</strong> · {card || 'Selected card'}</p><small>Handcrafted, personalized, and wrapped with care.</small></section>
          </div>
        </aside>

        <section className="gift-editor">
          <div className={`editor-heading ${wordsStep ? 'words-heading' : ''}`}><div className="editor-heading-copy"><p className="gift-kicker">A GIFT, WITH FEELING</p><h1>{wordsStep ? <>Gift & Delivery Details</> : <>Make it personal. <em>Make it theirs.</em></>}</h1>{wordsStep && <p>Choose packaging and add a delivery address to complete your gift.</p>}</div>{wordsStep && <button type="button" className="back-to-gift" onClick={() => { setWordsStep(false); setError(''); }}><ArrowLeft size={14} /> Back to gift choices</button>}</div>

          {!wordsStep ? <div className="customization-steps">
            <section className="custom-step">
              <h2><span>01</span> Choose a Feeling</h2>
              <div className="emotion-row">{emotions.map(item => { const Icon = { happy: Heart, 'thank-you': Handshake, sorry: Frown, proud: Star }[item.id]; return <button type="button" key={item.id} aria-pressed={emotionId === item.id} className={`emotion-choice ${emotionId === item.id ? 'selected' : ''}`} onClick={() => selectEmotion(item.id)}><span className="choice-mark"><Icon size={29} strokeWidth={1.9} /></span><strong>{item.name}</strong>{emotionId === item.id && <Check size={13} className="choice-check" />}</button>; })}</div>
            </section>

            <section className="custom-step">
              <h2><span>02</span> Acrylic Box</h2>
              <div className="box-row">{boxes.map(item => <button type="button" key={item.id} aria-pressed={boxId === item.id} className={`box-choice ${boxId === item.id ? 'selected' : ''}`} onClick={() => { setBoxId(item.id); setReady(false); }}><img src={item.image} alt="Dear Misu box styling concept" /><span className="box-choice-copy"><span className="box-choice-heading"><strong>Acrylic Box</strong><b>{item.capacity}</b></span><small>{item.name} · {item.note}</small></span>{boxId === item.id && <Check size={13} className="choice-check" />}</button>)}</div>
            </section>

            <section className="custom-step">
              <h2><span>03</span> Greeting Card</h2>
              <div className="card-row">{greetingCards.map(item => <button type="button" key={item.id} aria-label={`Choose ${item.title} greeting card`} aria-pressed={card === item.title} className={card === item.title ? 'greeting-choice selected' : 'greeting-choice'} onClick={() => { setCard(item.title); setReady(false); setError(''); }}><img className="greeting-card-image" src={item.image} alt={item.title} onClick={event => { event.stopPropagation(); setCard(item.title); setReady(false); setError(''); setCardPreview({ title: item.title, image: item.image }); }} />{card === item.title && <Check size={14} className="choice-check" />}</button>)}</div>
            </section>
          </div> : <div className="words-step-panel">
            <section className="custom-step gift-package-step">
              <h2><span>04</span> Choose Gift Packaging</h2>
              <div className="gift-package-row">{giftPackages.map(item => <button type="button" key={item.id} aria-label={`Choose ${item.name} gift packaging`} aria-pressed={giftPackageId === item.id} className={`gift-package-choice ${giftPackageId === item.id ? 'selected' : ''}`} onClick={() => { setGiftPackageId(item.id); setReady(false); setError(''); }}><span className="gift-package-crop"><img src={item.image} alt="" aria-hidden="true" /></span><span className="gift-package-copy"><strong>{item.name}</strong><small>{item.note}</small></span>{giftPackageId === item.id && <Check size={14} className="choice-check" />}</button>)}</div>
            </section>
            <section className="custom-step delivery-step">
              <h2><span>05</span> Delivery Address</h2>
              <div className="delivery-fields" ref={deliveryFieldsRef}><label>Recipient name<input name="name" value={address.name} onChange={updateAddress} autoComplete="name" placeholder="Full name" /></label><label>Mobile number<input name="phone" value={address.phone} onChange={updateAddress} inputMode="numeric" autoComplete="tel-national" placeholder="10-digit mobile number" /></label><label className="address-wide">Delivery address<textarea name="address" value={address.address} onChange={updateAddress} autoComplete="street-address" placeholder="House, street, area" /></label><label>City<input name="city" value={address.city} onChange={updateAddress} autoComplete="address-level2" placeholder="City" /></label><label>State<input name="state" value={address.state} onChange={updateAddress} autoComplete="address-level1" placeholder="State" /></label><label>PIN code<input name="pin" value={address.pin} onChange={updateAddress} inputMode="numeric" autoComplete="postal-code" placeholder="6 digits" /></label></div>
            </section>
          </div>}

          <div className="editor-footer">{error && <p className="gift-form-error" role="alert">{error}</p>}{ready && <p className="gift-success" role="status"><Check size={15} /> Opening WhatsApp with your gift details…</p>}<button type="button" className="editor-cta" disabled={wordsStep && submitting} onClick={wordsStep ? customizeOrder : continueToDelivery}>{wordsStep ? (submitting ? 'Preparing WhatsApp…' : 'Continue on WhatsApp') : 'Next: Packaging & Delivery'} <ArrowRight size={16} /></button>{wordsStep && <small>Delivered fresh in temperature-controlled luxury keepsake packaging.</small>}</div>
        </section>
      </div>
      {cardPreview && <div className="greeting-card-overlay" role="presentation" onClick={event => { if (!event.target.closest('.greeting-carousel-card')) setCardPreview(null); }}><section className="greeting-card-dialog card-coverflow-dialog" role="dialog" aria-modal="true" aria-label="Dear Misu greeting card carousel"><div className="card-coverflow-stage"><Swiper className="card-coverflow" modules={[EffectCoverflow, Keyboard, Mousewheel]} effect="coverflow" centeredSlides slidesPerView="auto" grabCursor slideToClickedSlide keyboard={{ enabled: true, onlyInViewport: true }} mousewheel={{ forceToAxis: true, sensitivity: 0.7 }} coverflowEffect={{ rotate: 20, stretch: 0, depth: 180, modifier: 1.2, slideShadows: false }} initialSlide={Math.max(0, greetingCards.findIndex(item => item.title === cardPreview.title))} onSlideChange={swiper => { const activeCard = greetingCards[swiper.realIndex]; if (!activeCard) return; setCard(activeCard.title); setReady(false); setError(''); setCardPreview(current => current ? { title: activeCard.title, image: activeCard.image } : null); }}>{greetingCards.map(item => <SwiperSlide key={item.id}><div className="greeting-carousel-card"><img src={item.image} alt={`${item.title} Dear Misu greeting card`} /><p>{item.title}</p></div></SwiperSlide>)}</Swiper></div></section></div>}
      <div className="gift-footer-wrap"><SiteFooter routeHref={route => route === '/create-gift' ? route : `/#${route.slice(1)}`} /></div>
    </main>
  );
}
