import type { Metadata } from 'next';
import Image from 'next/image';
import { Amiri, Tajawal } from 'next/font/google';
import styles from './ishq.module.css';
import OrderForm from './OrderForm';
import VisitTracker from './VisitTracker';

const display = Amiri({ subsets: ['arabic'], weight: ['400', '700'], variable: '--font-display' });
const body = Tajawal({ subsets: ['arabic'], weight: ['400', '500', '700'], variable: '--font-body' });

export const metadata: Metadata = {
  title: 'عشق — زيت الجسم بالفيرومونات | ATYR',
  description:
    'زيت جسم طبيعي 100% بالياسمين والأوركيد والعنبر الأسود، مصنوع يدويًا في المغرب. توصيل مجاني والدفع عند الاستلام.',
};

// Product photos from the main ATYR store (allowed in next.config.mjs).
const IMG_BASE = 'https://www.atyr.ma/assets/products/ishq';
const IMAGES = {
  hero: `${IMG_BASE}/ishq-ecommerce-hero.png`,
  onSkin: `${IMG_BASE}/ishq-on-skin.png`,
  sizes: `${IMG_BASE}/ishq-size-lineup.png`,
};

const NOTES = [
  { name: 'الياسمين', text: 'نفحة زهرية دافئة تفتتح العطر.' },
  { name: 'الأوركيد', text: 'نعومة زهرية تمنح العطر عمقًا.' },
  { name: 'العنبر الأسود', text: 'قاعدة دافئة تدوم على البشرة.' },
  { name: 'الورد والقنطريون', text: 'بتلات مجففة حقيقية داخل كل قارورة.' },
  { name: 'زيت جوز الهند المجزّأ', text: 'زيت خفيف يمتصه الجلد بسرعة.' },
  { name: 'الفيرومونات', text: 'المزيج الذي يميّز عشق.' },
];

export default function IshqLandingPage() {
  return (
    <div dir="rtl" lang="ar" className={`${styles.page} ${display.variable} ${body.variable}`}>
      <VisitTracker path="/ishq" />

      <header className={styles.topbar}>
        <span className={styles.brand}>ATYR</span>
        <a href="#order" className={styles.topCta}>
          اطلب الآن
        </a>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>زيت الجسم بالفيرومونات · مصنوع يدويًا في المغرب</p>
          <h1 className={styles.title}>عشق</h1>
          <p className={styles.lead}>
            ياسمين وأوركيد وعنبر أسود في زيت جوز الهند المجزّأ، مع بتلات ورد وزهرة القنطريون المجففة في كل قارورة.
            تركيبة نباتية طبيعية 100%.
          </p>
          <div className={styles.heroActions}>
            <a href="#order" className={styles.cta}>
              اطلب الآن — ابتداءً من 69 درهم
            </a>
          </div>
        </div>
        <div className={styles.heroMedia}>
          <Image src={IMAGES.hero} alt="قارورة زيت عشق من ATYR" fill priority sizes="(max-width: 860px) 100vw, 50vw" />
        </div>
      </section>

      <ul className={styles.perks}>
        <li>توصيل مجاني لجميع المدن</li>
        <li>الدفع عند الاستلام</li>
        <li>هدية مفاجأة مع كل طلب</li>
      </ul>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>ماذا يوجد في عشق؟</h2>
        <div className={styles.notes}>
          {NOTES.map((n) => (
            <div key={n.name} className={styles.note}>
              <h3>{n.name}</h3>
              <p>{n.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={`${styles.section} ${styles.split}`}>
        <div className={styles.splitMedia}>
          <Image src={IMAGES.onSkin} alt="زيت عشق على البشرة" fill sizes="(max-width: 860px) 100vw, 45vw" />
        </div>
        <div>
          <h2 className={styles.sectionTitle}>طريقة الاستعمال</h2>
          <ol className={styles.steps}>
            <li>بعد الاستحمام، على بشرة نظيفة وجافة.</li>
            <li>ضع بضع قطرات على المعصمين والعنق وخلف الأذنين.</li>
            <li>دلّك بلطف واترك العطر يتفاعل مع بشرتك.</li>
          </ol>
          <p className={styles.small}>يُنصح بتجربته أولًا على جزء صغير من البشرة.</p>
        </div>
      </section>

      <section id="order" className={`${styles.section} ${styles.orderSection}`}>
        <div className={styles.orderIntro}>
          <h2 className={styles.sectionTitle}>اطلب عشق الآن</h2>
          <p>املأ المعلومات وسنتصل بك لتأكيد الطلب قبل الإرسال.</p>
          <div className={styles.sizesMedia}>
            <Image src={IMAGES.sizes} alt="أحجام زيت عشق: 15 و30 و118 مل" fill sizes="(max-width: 860px) 100vw, 40vw" />
          </div>
        </div>
        <OrderForm />
      </section>

      <footer className={styles.footer}>
        <p className={styles.privacy}>
          نسجّل عنوان IP ونوع الجهاز ومصدر الزيارة عند فتح هذه الصفحة وعند الطلب، لأغراض الإحصاء ومنع الطلبات الوهمية
          والمكررة فقط، ولا نشارك هذه المعلومات مع أي طرف آخر. وفقًا للقانون 09-08، يمكنك طلب الاطلاع على بياناتك أو
          حذفها بالتواصل معنا.
        </p>
        <p>© ATYR — atyr.ma</p>
      </footer>
    </div>
  );
}
