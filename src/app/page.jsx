// language: JSX, file: src/app/page.jsx, runtime: Node.js, target: Vercel + GitHub
'use client';

import { useEffect, useState } from 'react';

export default function HomePage() {
  const [phone, setPhone] = useState('');
  const [giftLink, setGiftLink] = useState('');
  const [angpaoBusy, setAngpaoBusy] = useState(false);
  const [angpaoRes, setAngpaoRes] = useState(null);

  const [models, setModels] = useState([]);
  const [modelId, setModelId] = useState('');
  const [duration, setDuration] = useState('30d');
  const [subdomain, setSubdomain] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [siteTitle, setSiteTitle] = useState('');
  const [checkMsg, setCheckMsg] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createRes, setCreateRes] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/reseller?action=models', { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (!alive || !json.success || !Array.isArray(json.data)) return;
        setModels(json.data);
        if (json.data.length > 0) setModelId(String(json.data[0].id));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function onSubmitAngpao(e) {
    e.preventDefault();
    if (angpaoBusy) return;
    setAngpaoBusy(true);
    setAngpaoRes(null);

    try {
      const r = await fetch('/api/angpao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, gift_link: giftLink })
      });
      const json = await r.json();
      setAngpaoRes(json);
      if (json.success) setGiftLink('');
    } catch {
      setAngpaoRes({
        success: false,
        code: 'NETWORK_ERROR',
        message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่'
      });
    } finally {
      setAngpaoBusy(false);
    }
  }

  async function onCheckSubdomain() {
    const clean = subdomain.trim().toLowerCase();
    if (!clean) return;
    setCheckMsg('กำลังตรวจสอบชื่อเว็บ...');
    try {
      const r = await fetch(`/api/reseller?action=check&subdomain=${encodeURIComponent(clean)}`);
      const json = await r.json();
      setCheckMsg(json.message || 'ตรวจสอบเสร็จสิ้น');
    } catch {
      setCheckMsg('ตรวจสอบชื่อเว็บไม่สำเร็จ');
    }
  }

  async function onCreateShop(e) {
    e.preventDefault();
    if (createBusy) return;
    setCreateBusy(true);
    setCreateRes(null);

    try {
      const r = await fetch('/api/reseller', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          model_id: Number(modelId),
          duration,
          subdomain: subdomain.trim().toLowerCase(),
          admin_username: adminUsername.trim(),
          admin_password: adminPassword,
          site_title: siteTitle.trim()
        })
      });
      const json = await r.json();
      setCreateRes(json);
    } catch {
      setCreateRes({
        success: false,
        code: 'NETWORK_ERROR',
        message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่'
      });
    } finally {
      setCreateBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 860, margin: '28px auto', padding: '0 16px' }}>
      <h1>เช่าเว็บขายไอดี & รับซองอั่งเปา TrueMoney</h1>

      <section style={{ border: '1px solid #d4d4d8', borderRadius: 8, padding: 16, marginBottom: 24 }}>
        <h2>รับซองอั่งเปา TrueMoney</h2>
        <form onSubmit={onSubmitAngpao} style={{ display: 'grid', gap: 10 }}>
          <input
            type="text"
            placeholder="เบอร์ TrueMoney 10 หลัก (เว้นว่างได้ถ้าตั้งเบอร์เริ่มต้นที่คีย์)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={angpaoBusy}
          />
          <input
            type="url"
            placeholder="https://gift.truemoney.com/campaign/?v=xxxx"
            value={giftLink}
            onChange={(e) => setGiftLink(e.target.value)}
            required
            disabled={angpaoBusy}
          />
          <button type="submit" disabled={angpaoBusy}>
            {angpaoBusy ? 'กำลังรับซอง...' : 'รับซองอั่งเปา'}
          </button>
        </form>

        {angpaoRes && (
          <div style={{ marginTop: 12, padding: 10, background: '#f4f4f5', borderRadius: 6 }}>
            <div>สถานะ: {angpaoRes.success ? 'สำเร็จ' : `ไม่สำเร็จ (${angpaoRes.code})`}</div>
            <div>{angpaoRes.message}</div>
            {angpaoRes.success && angpaoRes.data && (
              <div>
                ยอดเงิน: <strong>฿{angpaoRes.data.amount}</strong> | voucher: {angpaoRes.data.voucher}
              </div>
            )}
          </div>
        )}
      </section>

      <section style={{ border: '1px solid #d4d4d8', borderRadius: 8, padding: 16 }}>
        <h2>เปิดเว็บเช่าขายไอดีให้ลูกค้า</h2>
        <form onSubmit={onCreateShop} style={{ display: 'grid', gap: 10 }}>
          <select value={modelId} onChange={(e) => setModelId(e.target.value)} disabled={createBusy}>
            {models.length === 0 ? (
              <option value="">กำลังโหลดโมเดล...</option>
            ) : (
              models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} (#{m.id})
                </option>
              ))
            )}
          </select>

          <select value={duration} onChange={(e) => setDuration(e.target.value)} disabled={createBusy}>
            <option value="30d">30 วัน (30d)</option>
            <option value="90d">90 วัน (90d)</option>
            <option value="365d">365 วัน (365d)</option>
            <option value="lifetime">ถาวร (lifetime)</option>
          </select>

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              placeholder="ชื่อเว็บ (a-z, 0-9, -) เช่น myshop"
              value={subdomain}
              onChange={(e) => setSubdomain(e.target.value)}
              required
              disabled={createBusy}
              style={{ flex: 1 }}
            />
            <button type="button" onClick={onCheckSubdomain} disabled={createBusy}>
              เช็กชื่อเว็บว่าง
            </button>
          </div>
          {checkMsg && <small>{checkMsg}</small>}

          <input
            type="text"
            placeholder="ชื่อแอดมินร้านที่ลูกค้าใช้เข้าหลังบ้าน (3-32 ตัว)"
            value={adminUsername}
            onChange={(e) => setAdminUsername(e.target.value)}
            required
            disabled={createBusy}
          />
          <input
            type="password"
            placeholder="รหัสผ่านแอดมินร้านที่ลูกค้าใช้เข้าหลังบ้าน (อย่างน้อย 6 ตัว)"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            required
            disabled={createBusy}
          />
          <input
            type="text"
            placeholder="ชื่อร้าน (ไม่บังคับ)"
            value={siteTitle}
            onChange={(e) => setSiteTitle(e.target.value)}
            disabled={createBusy}
          />

          <button type="submit" disabled={createBusy}>
            {createBusy ? 'กำลังเปิดเว็บ...' : 'เปิดเว็บให้ลูกค้า'}
          </button>
        </form>

        {createRes && (
          <div style={{ marginTop: 12, padding: 10, background: '#f4f4f5', borderRadius: 6 }}>
            <div>สถานะ: {createRes.success ? 'สำเร็จ' : `ไม่สำเร็จ (${createRes.code})`}</div>
            <div>{createRes.message}</div>
            {createRes.success && createRes.data && (
              <div>
                <div>เว็บลูกค้า: {createRes.data.site_url}</div>
                <div>หลังบ้านร้าน: {createRes.data.admin_url}</div>
                <div>หมดอายุ: {createRes.data.expires_at}</div>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
