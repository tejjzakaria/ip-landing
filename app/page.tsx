import { redirect } from 'next/navigation';

// The site's home page sends visitors to the Ishq landing page.
export default function Home() {
  redirect('/ishq');
}
