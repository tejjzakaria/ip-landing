'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import styles from './ishq.module.css';
import { CITIES, MAX_QTY, SIZES, type SizeId } from '../../lib/leads/product';

type Status = 'idle' | 'sending' | 'done' | 'error';

export default function OrderForm() {
  const [size, setSize] = useState<SizeId>('30ml');
  const [qty, setQty] = useState(1);
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const startedAt = useRef(0);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const selected = SIZES.find((s) => s.id === size) ?? SIZES[1];
  const total = selected.price * qty;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === 'sending') return; // stops double-click duplicates
    const fd = new FormData(e.currentTarget);
    setStatus('sending');
    setErrors({});
    setMessage('');

    const utm: Record<string, string> = {};
    new URLSearchParams(window.location.search).forEach((v, k) => {
      utm[k] = v;
    });

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fd.get('name'),
          phone: fd.get('phone'),
          city: fd.get('city'),
          address: fd.get('address'),
          website: fd.get('website'), // honeypot: real people leave it empty
          size,
          qty,
          startedAt: startedAt.current,
          referrer: document.referrer,
          utm,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatus('done');
        setMessage(data.message);
        return;
      }
      if (data.errors) setErrors(data.errors);
      setMessage(data.error || 'المرجو التحقق من المعلومات والمحاولة مرة أخرى.');
      setStatus('error');
    } catch {
      setMessage('تعذّر إرسال الطلب، تحقق من الاتصال وحاول مجددًا.');
      setStatus('error');
    }
  }

  if (status === 'done') {
    return (
      <div className={styles.success} role="status">
        <h3>شكرًا لك!</h3>
        <p>{message}</p>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <fieldset className={styles.sizeOptions}>
        <legend className={styles.label}>اختر الحجم</legend>
        {SIZES.map((s) => (
          <label key={s.id} className={`${styles.sizeOption} ${s.id === size ? styles.sizeActive : ''}`}>
            <input
              type="radio"
              name="size"
              value={s.id}
              checked={s.id === size}
              onChange={() => setSize(s.id)}
            />
            {s.badge && <span className={styles.badge}>{s.badge}</span>}
            <span className={styles.sizeLabel}>{s.label}</span>
            <span className={styles.sizePrice}>
              {s.price} درهم
              {s.was && <s className={styles.was}>{s.was} درهم</s>}
            </span>
          </label>
        ))}
      </fieldset>

      <div className={styles.qtyRow}>
        <span className={styles.label}>الكمية</span>
        <div className={styles.qty}>
          <button type="button" aria-label="زيادة" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}>
            +
          </button>
          <span aria-live="polite">{qty}</span>
          <button type="button" aria-label="نقصان" onClick={() => setQty((q) => Math.max(1, q - 1))}>
            −
          </button>
        </div>
      </div>

      <label className={styles.field}>
        <span className={styles.label}>الاسم الكامل</span>
        <input name="name" autoComplete="name" required minLength={3} maxLength={80} />
        {errors.name && <span className={styles.error}>{errors.name}</span>}
      </label>

      <label className={styles.field}>
        <span className={styles.label}>رقم الهاتف</span>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="06XXXXXXXX"
          dir="ltr"
          required
          maxLength={20}
        />
        {errors.phone && <span className={styles.error}>{errors.phone}</span>}
      </label>

      <label className={styles.field}>
        <span className={styles.label}>المدينة</span>
        <select name="city" required defaultValue="">
          <option value="" disabled>
            اختر مدينتك
          </option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {errors.city && <span className={styles.error}>{errors.city}</span>}
      </label>

      <label className={styles.field}>
        <span className={styles.label}>العنوان بالتفصيل</span>
        <textarea name="address" rows={2} autoComplete="street-address" required maxLength={300} />
        {errors.address && <span className={styles.error}>{errors.address}</span>}
      </label>

      {/* Honeypot: hidden from people, bots fill it in */}
      <div className={styles.hp} aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {status === 'error' && message && (
        <p className={styles.formError} role="alert">
          {message}
        </p>
      )}

      <button className={styles.submit} type="submit" disabled={status === 'sending'}>
        {status === 'sending' ? 'جارٍ الإرسال…' : `تأكيد الطلب — ${total} درهم`}
      </button>
      <p className={styles.formNote}>الدفع عند الاستلام · توصيل مجاني · هدية مفاجأة</p>
    </form>
  );
}
