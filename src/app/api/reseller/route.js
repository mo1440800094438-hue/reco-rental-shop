// language: JavaScript, file: src/app/api/reseller/route.js, runtime: Node.js, target: Vercel + GitHub
import { NextResponse } from 'next/server';
import { RecoApiClient } from '@/lib/recoClient';
import {
  validateAdminCredentials,
  validateDuration,
  validateSubdomain
} from '@/lib/validators';
import {
  acquireLock,
  getStoreSummary,
  recordCreatedOrder,
  recordIssuedKeys,
  releaseLock
} from '@/lib/store';

export const runtime = 'nodejs';
export const maxDuration = 65;

function verifyMainAdmin(req, body = null) {
  const expectedUser = String(process.env.ADMIN_USERNAME || '').trim();
  const expectedPass = String(process.env.ADMIN_PASSWORD || '');

  if (!expectedUser || !expectedPass) {
    return { ok: false, status: 503, message: 'ยังไม่ได้ตั้งค่า ADMIN_USERNAME หรือ ADMIN_PASSWORD บนเซิร์ฟเวอร์' };
  }

  const providedUser = req.headers.get('x-admin-username') || body?.admin_user || '';
  const providedPass = req.headers.get('x-admin-password') || body?.admin_pass || '';

  if (String(providedUser).trim() !== expectedUser || String(providedPass) !== expectedPass) {
    return { ok: false, status: 401, message: 'ชื่อแอดมินหรือรหัสผ่านแอดมินหลักไม่ถูกต้อง' };
  }

  return { ok: true };
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action') || 'models';
    const client = new RecoApiClient();

    if (action === 'check') {
      const subCheck = validateSubdomain(searchParams.get('subdomain'));
      if (!subCheck.valid) {
        return NextResponse.json(
          { success: false, code: 'BAD_SUBDOMAIN', message: subCheck.error, data: null },
          { status: 400 }
        );
      }
      const res = await client.checkSubdomain(subCheck.value);
      return NextResponse.json(
        { success: res.success, code: res.code, message: res.message, data: res.data },
        { status: res.httpStatus || 200 }
      );
    }

    if (action === 'models') {
      const res = await client.getModels();
      return NextResponse.json(
        {
          success: res.success,
          code: res.code,
          message: res.message,
          data: res.data,
          promo: res.promo
        },
        { status: res.httpStatus || 200 }
      );
    }

    if (action === 'admin_dashboard') {
      const auth = verifyMainAdmin(req);
      if (!auth.ok) {
        return NextResponse.json(
          { success: false, code: 'UNAUTHORIZED', message: auth.message, data: null },
          { status: auth.status }
        );
      }

      const [modelsRes, walletRes] = await Promise.all([client.getModels(), client.getWallet()]);
      return NextResponse.json(
        {
          success: true,
          code: 'SUCCESS',
          message: 'โหลดข้อมูลหน้าแอดมินสำเร็จ',
          data: {
            models: modelsRes.success ? modelsRes.data : [],
            promo: modelsRes.promo ?? null,
            wallet: walletRes.success ? walletRes.data : null,
            summary: getStoreSummary()
          }
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { success: false, code: 'BAD_REQUEST', message: 'ไม่รองรับ action ที่ระบุ', data: null },
      { status: 400 }
    );
  } catch (err) {
    console.error('[RESELLER_GET_ERROR]', err?.message || String(err));
    return NextResponse.json(
      { success: false, code: 'INTERNAL_ERROR', message: 'ไม่สามารถโหลดข้อมูลระบบตัวแทนได้', data: null },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  let lockKey = null;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, code: 'BAD_REQUEST', message: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง', data: null },
        { status: 400 }
      );
    }

    const action = String(body.action || 'create').trim();
    const client = new RecoApiClient();

    if (action === 'create') {
      const modelId = Number(body.model_id);
      if (!Number.isInteger(modelId) || modelId <= 0) {
        return NextResponse.json(
          { success: false, code: 'BAD_MODEL', message: 'กรุณาเลือกรหัสโมเดลให้ถูกต้อง', data: null },
          { status: 400 }
        );
      }

      const durCheck = validateDuration(body.duration, ['30d', '90d', '365d', 'lifetime']);
      if (!durCheck.valid) {
        return NextResponse.json(
          { success: false, code: 'BAD_DURATION', message: durCheck.error, data: null },
          { status: 400 }
        );
      }

      const subCheck = validateSubdomain(body.subdomain);
      if (!subCheck.valid) {
        return NextResponse.json(
          { success: false, code: 'BAD_SUBDOMAIN', message: subCheck.error, data: null },
          { status: 400 }
        );
      }

      const credCheck = validateAdminCredentials(body.admin_username, body.admin_password);
      if (!credCheck.valid) {
        const errCode = credCheck.error.includes('รหัสผ่าน') ? 'BAD_ADMIN_PASSWORD' : 'BAD_ADMIN_USERNAME';
        return NextResponse.json(
          { success: false, code: errCode, message: credCheck.error, data: null },
          { status: 400 }
        );
      }

      lockKey = `reseller:create:${subCheck.value}`;
      if (!acquireLock(lockKey)) {
        return NextResponse.json(
          { success: false, code: 'DUPLICATE_REQUEST', message: 'กำลังเปิดเว็บชื่อนี้อยู่ กรุณารอสักครู่', data: null },
          { status: 409 }
        );
      }

      const payload = {
        model_id: modelId,
        duration: durCheck.value,
        subdomain: subCheck.value,
        admin_username: credCheck.admin_username,
        admin_password: credCheck.admin_password
      };

      if (body.site_title && String(body.site_title).trim()) {
        payload.site_title = String(body.site_title).trim().slice(0, 120);
      }
      if (body.ref && String(body.ref).trim()) {
        payload.ref = String(body.ref).trim().slice(0, 80);
      }

      const res = await client.createShop(payload);
      if (res.success && res.data) {
        recordCreatedOrder({
          order_id: res.data.order_id,
          domain: res.data.domain,
          site_url: res.data.site_url,
          admin_url: res.data.admin_url,
          expires_at: res.data.expires_at,
          price: res.data.price,
          admin_username: credCheck.admin_username
        });
      }

      return NextResponse.json(
        { success: res.success, code: res.code, message: res.message, data: res.data },
        { status: res.httpStatus || (res.success ? 201 : 400) }
      );
    }

    const auth = verifyMainAdmin(req, body);
    if (!auth.ok) {
      return NextResponse.json(
        { success: false, code: 'UNAUTHORIZED', message: auth.message, data: null },
        { status: auth.status }
      );
    }

    if (action === 'renew') {
      const durCheck = validateDuration(body.duration, ['30d', '90d', '365d']);
      if (!durCheck.valid) {
        return NextResponse.json(
          { success: false, code: 'BAD_DURATION', message: durCheck.error, data: null },
          { status: 400 }
        );
      }

      const cleanDomain = body.domain ? String(body.domain).trim().toLowerCase() : '';
      const orderId = body.order_id ? Number(body.order_id) : null;
      if (!orderId && !cleanDomain) {
        return NextResponse.json(
          { success: false, code: 'BAD_REQUEST', message: 'ต้องระบุ order_id หรือ domain', data: null },
          { status: 400 }
        );
      }

      lockKey = `reseller:renew:${orderId || cleanDomain}`;
      if (!acquireLock(lockKey)) {
        return NextResponse.json(
          { success: false, code: 'DUPLICATE_REQUEST', message: 'กำลังต่ออายุเว็บนี้อยู่ กรุณารอสักครู่', data: null },
          { status: 409 }
        );
      }

      const payload = { duration: durCheck.value };
      if (orderId) payload.order_id = orderId;
      if (cleanDomain) payload.domain = cleanDomain;

      const res = await client.renewShop(payload);
      return NextResponse.json(
        { success: res.success, code: res.code, message: res.message, data: res.data },
        { status: res.httpStatus || 200 }
      );
    }

    if (action === 'keys') {
      const modelId = Number(body.model_id);
      const qty = Number(body.qty);
      const durCheck = validateDuration(body.duration, ['30d', '90d', '365d', 'lifetime']);

      if (!Number.isInteger(modelId) || modelId <= 0) {
        return NextResponse.json(
          { success: false, code: 'BAD_MODEL', message: 'กรุณาเลือกรหัสโมเดลให้ถูกต้อง', data: null },
          { status: 400 }
        );
      }
      if (!durCheck.valid) {
        return NextResponse.json(
          { success: false, code: 'BAD_DURATION', message: durCheck.error, data: null },
          { status: 400 }
        );
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
        return NextResponse.json(
          { success: false, code: 'BAD_QTY', message: 'จำนวนคีย์ต้องอยู่ระหว่าง 1 ถึง 50', data: null },
          { status: 400 }
        );
      }

      const payload = { model_id: modelId, duration: durCheck.value, qty };
      if (body.note && String(body.note).trim()) {
        payload.note = String(body.note).trim().slice(0, 120);
      }

      const res = await client.createKeys(payload);
      if (res.success && res.data?.codes) {
        recordIssuedKeys({
          model_id: modelId,
          duration: durCheck.value,
          qty,
          total: res.data.total,
          codes: res.data.codes
        });
      }

      return NextResponse.json(
        { success: res.success, code: res.code, message: res.message, data: res.data },
        { status: res.httpStatus || 200 }
      );
    }

    if (action === 'wallet') {
      const direction = String(body.direction || '');
      const amount = Number(body.amount);
      if (!['in', 'out'].includes(direction) || !Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { success: false, code: 'BAD_REQUEST', message: 'ระบุทิศทาง (in/out) และจำนวนเงินให้ถูกต้อง', data: null },
          { status: 400 }
        );
      }
      const res = await client.transferWallet({ direction, amount });
      return NextResponse.json(
        { success: res.success, code: res.code, message: res.message, data: res.data },
        { status: res.httpStatus || 200 }
      );
    }

    return NextResponse.json(
      { success: false, code: 'BAD_REQUEST', message: 'ไม่รองรับ action ที่ระบุ', data: null },
      { status: 400 }
    );
  } catch (err) {
    console.error('[RESELLER_POST_ERROR]', err?.message || String(err));
    return NextResponse.json(
      { success: false, code: 'INTERNAL_ERROR', message: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์', data: null },
      { status: 500 }
    );
  } finally {
    if (lockKey) releaseLock(lockKey);
  }
}
