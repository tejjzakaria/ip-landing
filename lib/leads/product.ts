// Product data shared by the landing page and the order API.
// Prices are checked on the server, so the browser can't change them.

export type SizeId = '15ml' | '30ml' | '118ml';

export type Size = {
  id: SizeId;
  label: string;
  price: number; // MAD
  was?: number; // struck-through price
  badge?: string;
};

export const SIZES: Size[] = [
  { id: '15ml', label: '15 مل', price: 69 },
  { id: '30ml', label: '30 مل', price: 89, was: 138, badge: 'الأكثر توفيرًا' },
  { id: '118ml', label: '118 مل', price: 139, was: 350 },
];

export const MAX_QTY = 5;

export function findSize(id: string): Size | undefined {
  return SIZES.find((s) => s.id === id);
}

export const CITIES = [
  'الدار البيضاء',
  'الرباط',
  'سلا',
  'تمارة',
  'المحمدية',
  'مراكش',
  'فاس',
  'مكناس',
  'طنجة',
  'تطوان',
  'أكادير',
  'القنيطرة',
  'وجدة',
  'الناظور',
  'الجديدة',
  'آسفي',
  'بني ملال',
  'خريبكة',
  'سطات',
  'العيون',
  'مدينة أخرى',
];
