import { Geist, Geist_Mono } from 'next/font/google';
import { Providers } from '@/components/Providers';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const viewport = {
  themeColor: '#0755E9',
};

export const metadata = {
  title: 'CASHFLOW — Personal Finance Management',
  description:
    'Manage multi-currency accounts, income, expenses, budgets, savings goals, recurring bills, and lending/borrowing globally.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/cashflow-icon.svg', type: 'image/svg+xml' },
      { url: '/icons/cashflow-icon-1024.png', sizes: '1024x1024', type: 'image/png' },
    ],
    shortcut: '/icons/cashflow-icon.svg',
    apple: '/icons/cashflow-icon-1024.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
