// language: JavaScript, file: src/app/api/angpao/route.js, runtime: Node.js, target: Vercel + GitHub
import { NextResponse } from 'next/server';
import { RecoApiClient } from '@/lib/recoClient';
import { validateGiftLink, validatePhone } from '@/lib/validators';
import {
  acquireLock,
  getRedeemedVoucher,
  releaseLock,
  saveVoucherOnce
} from '@/lib/store';

export const runtime = 'nodejs';
export const maxDuration = 65;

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

    const phoneCheck = validatePhone(body.phone);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, code: 'INVALID_MOBILE', message: phoneCheck.error, data: null },
        { status: 400 }
      );
    }

    const linkCheck = validateGiftLink(body.gift_link);
    if (!linkCheck.valid) {
      return NextResponse.json(
        { success: false, code: 'INVALID_VOUCHER', message: linkCheck.error, data: null },
        { status: 400 }
      );
    }

    lockKey = `angpao:${linkCheck.voucherHint || linkCheck.value}`;
    if (!acquireLock(lockKey)) {
      return NextResponse.json(
        { success: false, code: 'DUPLICATE_REQUEST', message: 'กำลังรับซองนี้อยู่ กรุณารอสักครู่', data: null },
        { status: 409 }
      );
    }

    const existingFromHint = getRedeemedVoucher(linkCheck.voucherHint);
    if (existingFromHint) {
      return NextResponse.json(
        {
          success: false,
          code: 'ALREADY_REDEEMED',
          message: 'ซองอั่งเปานี้ถูกรับและบันทึกยอดเงินไปแล้ว',
          data: existingFromHint
        },
        { status: 409 }
      );
    }

    const client = new RecoApiClient();
    const apiRes = await client.redeemAngpao({
      phone: phoneCheck.value,
      gift_link: linkCheck.value
    });

    if (!apiRes.success || !apiRes.data) {
      return NextResponse.json(
        { success: false, code: apiRes.code, message: apiRes.message, data: apiRes.data },
        { status: apiRes.httpStatus || 400 }
      );
    }

    const voucherCode = apiRes.data.voucher || linkCheck.voucherHint;
    const amountReceived = Number(apiRes.data.amount ?? 0);

    const writeResult = saveVoucherOnce(voucherCode, {
      amount: amountReceived,
      net: apiRes.data.net ?? amountReceived,
      mobile: apiRes.data.mobile,
      sender_name: apiRes.data.sender_name,
      redeemed_at: apiRes.data.redeemed_at
    });

    if (!writeResult.saved) {
      return NextResponse.json(
        {
          success: false,
          code: 'ALREADY_REDEEMED',
          message: 'ซองอั่งเปานี้ถูกบันทึกไปแล้ว ไม่มีการเติมเครดิตซ้ำ',
          data: writeResult.existing
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        code: 'SUCCESS',
        message: 'รับซองอั่งเปาสำเร็จ',
        data: {
          ...apiRes.data,
          amount: amountReceived
        }
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[ANGPAO_ROUTE_ERROR]', err?.message || String(err));
    return NextResponse.json(
      { success: false, code: 'INTERNAL_ERROR', message: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์', data: null },
      { status: 500 }
    );
  } finally {
    if (lockKey) releaseLock(lockKey);
  }
}
