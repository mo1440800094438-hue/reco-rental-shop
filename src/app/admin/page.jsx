// language: JSX, file: src/app/admin/page.jsx, runtime: Node.js, target: Vercel + GitHub
'use client';

import { useState } from 'react';

export default function AdminDashboardPage() {
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [wallet, setWallet] = useState(null);
  const [models, setModels] = useState([]);
  const [summary, setSummary] = useState({ vouchers: [], orders: [], issuedKeys: [] });

  const [direction, setDirection] = useState('in');
  const [amount, setAmount] = useState('');

  const [renewDomain, setRenewDomain] = useState('');
  const [renewDuration, setRenewDuration] = useState('30d');

  const [keyModelId, setKeyModelId] = useState('');
  const [keyDuration, setKeyDuration] = useState('30d');
  const [keyQty, setKeyQty] = useState('1');
  const [keyNote, setKeyNote] = useState('');

  const [actionResult, setActionResult] = useState(null);

  async function loadDashboard(userVal = adminUser, passVal = adminPass) {
    setLoading(true);
    setAuthError('');
    try {
      const r = await fetch('/api/reseller?action=admin_dashboard', {
        headers: {
          'x-admin-username': userVal.trim(),
          'x-admin-password': passVal
        },
        cache: 'no-store'
      });
      const json = await r.json();
      if (!json.success) {
        setAuthenticated(false);
        setAuthError(json.message || 'ชื่อแอดมินหรือรหัสผ่านไม่ถูกต้อง');
        return;
      }
      setAuthenticated(true);
      setWallet(json.data.wallet);
      const list = Array.isArray(json.data.models) ? json.data.models : [];
      setModels(list);
      if (list.length > 0 && !keyModelId) setKeyModelId(String(list[0].id));
      setSummary(json.data.summary || { vouchers: [], orders: [], issuedKeys: [] });
    } catch {
      setAuthError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    } finally {
      setLoading(false);
    }
  }

  async function onLogin(e) {
    e.preventDefault();
    if (!adminUser.trim() || !adminPass || loading) return;
    await loadDashboard(adminUser, adminPass);
  }

  async function postAdminAction(payload) {
    if (loading) return;
    setLoading(true);
    setActionResult(null);
    try {
      const r = await fetch('/api/reseller', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-username': adminUser.trim(),
          'x-admin-password': adminPass
        },
        body: JSON.stringify(payload)
      });
      const json = await r.json();
      setActionResult(json);
      if (json.success) {
        await loadDashboard(adminUser, adminPass);
      }
    } catch {
      setActionResult({ success: false, code: 'NETWORK_ERROR', message: 'ทำรายการไม่สำเร็จ' });
    } finally {
      setLoading(false);
    }
  }

  if (!authenticated) {
    return (
      <main style={{ maxWidth: 460, margin: '48px auto', padding: '0 16px' }}>
        <h1>เข้าสู่ระบบหน้าแอดมินหลัก</h1>
        <p>กรอกชื่อแอดมินและรหัสผ่านแอดมินหลัก (ตรงกับ <code>ADMIN_USERNAME</code> และ <code>ADMIN_PASSWORD</code>)</p>
        <form onSubmit={onLogin} style={{ display: 'grid', gap: 10 }}>
          <input
            type="text"
            placeholder="ชื่อแอดมินหลัก"
            value={adminUser}
            onChange={(e) => setAdminUser(e.target.value)}
            required
            disabled={loading}
          />
          <input
            type="password"
            placeholder="รหัสผ่านแอดมินหลัก"
            value={adminPass}
            onChange={(e) => setAdminPass(e.target.value)}
            required
            disabled={loading}
          />
          <button type="submit" disabled={loading}>
            {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>
        {authError && <p style={{ color: '#b91c1c', marginTop: 10 }}>{authError}</p>}
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 960, margin: '28px auto', padding: '0 16px' }}>
      <h1>แผงควบคุมแอดมินหลัก</h1>

      <section style={{ border: '1px solid #d4d4d8', borderRadius: 8, padding: 16, marginBottom: 20 }}>
        <h2>กระเป๋าตัวแทน</h2>
        <div>เครดิตเว็บ (balance): <strong>฿{wallet?.balance ?? '-'}</strong></div>
        <div>กระเป๋าตัวแทน (agent_balance): <strong>฿{wallet?.agent_balance ?? '-'}</strong></div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            postAdminAction({ action: 'wallet', direction, amount: Number(amount) });
          }}
          style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}
        >
          <select value={direction} onChange={(e) => setDirection(e.target.value)} disabled={loading}>
            <option value="in">ย้ายเข้ากระเป๋าตัวแทน (in)</option>
            <option value="out">ย้ายออกกลับเครดิตเว็บ (out)</option>
          </select>
          <input
            type="number"
            step="0.01"
            min="1"
            placeholder="จำนวนเงิน (บาท)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            disabled={loading}
          />
          <button type="submit" disabled={loading}>ย้ายเงิน</button>
        </form>
      </section>

      <section style={{ border: '1px solid #d4d4d8', borderRadius: 8, padding: 16, marginBottom: 20 }}>
        <h2>ต่ออายุเว็บลูกค้า</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postAdminAction({
              action: 'renew',
              domain: renewDomain.trim().toLowerCase(),
              duration: renewDuration
            });
          }}
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
        >
          <input
            type="text"
            placeholder="ชื่อซับโดเมน เช่น myshop"
            value={renewDomain}
            onChange={(e) => setRenewDomain(e.target.value)}
            required
            disabled={loading}
          />
          <select value={renewDuration} onChange={(e) => setRenewDuration(e.target.value)} disabled={loading}>
            <option value="30d">30 วัน (30d)</option>
            <option value="90d">90 วัน (90d)</option>
            <option value="365d">365 วัน (365d)</option>
          </select>
          <button type="submit" disabled={loading}>ต่ออายุเว็บ</button>
        </form>
      </section>

      <section style={{ border: '1px solid #d4d4d8', borderRadius: 8, padding: 16, marginBottom: 20 }}>
        <h2>สร้างคีย์เช่าเว็บไปขายต่อ</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postAdminAction({
              action: 'keys',
              model_id: Number(keyModelId),
              duration: keyDuration,
              qty: Number(keyQty),
              note: keyNote.trim()
            });
          }}
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
        >
          <select value={keyModelId} onChange={(e) => setKeyModelId(e.target.value)} disabled={loading}>
            {models.map((m) => (
              <option key={m.id} value={m.id}>{m.name} (#{m.id})</option>
            ))}
          </select>
          <select value={keyDuration} onChange={(e) => setKeyDuration(e.target.value)} disabled={loading}>
            <option value="30d">30d</option>
            <option value="90d">90d</option>
            <option value="365d">365d</option>
            <option value="lifetime">lifetime</option>
          </select>
          <input
            type="number"
            min="1"
            max="50"
            value={keyQty}
            onChange={(e) => setKeyQty(e.target.value)}
            required
            disabled={loading}
            style={{ width: 80 }}
          />
          <input
            type="text"
            placeholder="โน้ต (ไม่บังคับ)"
            value={keyNote}
            onChange={(e) => setKeyNote(e.target.value)}
            disabled={loading}
          />
          <button type="submit" disabled={loading}>สร้างคีย์</button>
        </form>
      </section>

      {actionResult && (
        <div style={{ marginBottom: 20, padding: 12, background: '#f4f4f5', borderRadius: 6 }}>
          <div>สถานะ: {actionResult.success ? 'สำเร็จ' : `ไม่สำเร็จ (${actionResult.code})`}</div>
          <div>{actionResult.message}</div>
          {actionResult.data?.codes && (
            <div>คีย์ที่ได้: {actionResult.data.codes.join(', ')}</div>
          )}
        </div>
      )}

      <section style={{ border: '1px solid #d4d4d8', borderRadius: 8, padding: 16 }}>
        <h2>ข้อมูลที่บันทึกไว้ในเซิร์ฟเวอร์ปัจจุบัน</h2>
        <div>ซองอั่งเปาที่รับแล้ว: {summary.vouchers.length} รายการ</div>
        <div>เว็บที่เปิดผ่านระบบนี้: {summary.orders.length} รายการ</div>
        <div>ชุดคีย์ที่สร้างผ่านระบบนี้: {summary.issuedKeys.length} รายการ</div>
      </section>
    </main>
  );
}
