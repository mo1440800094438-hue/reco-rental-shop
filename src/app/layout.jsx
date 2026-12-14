// language: JSX, file: src/app/layout.jsx, runtime: Node.js, target: Vercel + GitHub
import Link from 'next/link';

export const metadata = {
  title: 'ระบบเช่าเว็บขายไอดี & รับซองอั่งเปา TrueMoney',
  description: 'เชื่อมต่อ RECO API ผ่าน Server Route บน Vercel'
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body style={{ margin: 0, fontFamily: 'sans-serif' }}>
        <nav style={{ borderBottom: '1px solid #e4e4e7', padding: '12px 16px', display: 'flex', gap: 16 }}>
          <Link href="/">หน้าลูกค้า (เช่าเว็บ / รับซอง)</Link>
          <Link href="/admin">หน้าแอดมินหลัก</Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
