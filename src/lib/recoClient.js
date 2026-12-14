// language: JavaScript, file: src/lib/recoClient.js, runtime: Node.js, target: Vercel + GitHub
// Shared RECO API client with 65s timeout, Thai error mapping, and server logs

const BASE_URL = 'https://x-reco.xyz/v2';
const TIMEOUT_MS = 65000;

const THAI_ERRORS = {
  MISSING_API_KEY: 'ไม่พบ API Key ของระบบ กรุณาตั้งค่า RECO_API_KEY บนเซิร์ฟเวอร์',
  INVALID_API_KEY: 'API Key ไม่ถูกต้องหรือถูกปิดใช้งาน',
  SCOPE_DENIED: 'API Key นี้ไม่มีสิทธิ์เรียกใช้งานฟังก์ชันนี้',
  RATE_LIMITED: 'เรียกใช้งานถี่เกินกำหนด กรุณารอสักครู่แล้วลองใหม่',
  SERVICE_DISABLED: 'ระบบปลายทางปิดให้บริการชั่วคราว',
  INVALID_VOUCHER: 'ลิงก์หรือรหัสซองอั่งเปาไม่ถูกต้อง',
  INVALID_MOBILE: 'เบอร์โทรศัพท์ผู้รับไม่ถูกต้อง',
  VOUCHER_OUT_OF_STOCK: 'ซองอั่งเปานี้ถูกรับครบจำนวนแล้ว',
  VOUCHER_NOT_FOUND: 'ไม่พบซองอั่งเปานี้ในระบบ',
  VOUCHER_EXPIRED: 'ซองอั่งเปานี้หมดอายุแล้ว',
  CANNOT_GET_OWN_VOUCHER: 'ไม่สามารถรับซองอั่งเปาของบัญชีตัวเองได้',
  ALREADY_REDEEMED: 'ซองอั่งเปานี้ถูกรับไปแล้ว',
  INSUFFICIENT_CREDIT: 'เครดิตค่าบริการของระบบไม่เพียงพอ',
  NETWORK_ERROR: 'เชื่อมต่อ TrueMoney ไม่ได้ชั่วคราว กรุณาลองใหม่อีกครั้ง',
  BLOCKED: 'การเชื่อมต่อถูกบล็อกชั่วคราว กรุณาลองใหม่ภายหลัง',
  NOT_AGENT: 'บัญชีนี้ยังไม่ได้รับสิทธิ์ตัวแทน หรือระบบตัวแทนปิดอยู่',
  INSUFFICIENT_BALANCE: 'ยอดเงินในกระเป๋าตัวแทนไม่เพียงพอ (ไม่มีการหักเงิน)',
  SUBDOMAIN_TAKEN: 'ชื่อซับโดเมนนี้ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่น',
  BAD_MODEL: 'รหัสโมเดลไม่ถูกต้อง',
  BAD_DURATION: 'ระยะเวลาเช่าไม่ถูกต้อง',
  BAD_QTY: 'จำนวนคีย์ไม่ถูกต้อง (ต้องอยู่ระหว่าง 1-50)',
  BAD_SUBDOMAIN: 'รูปแบบชื่อซับโดเมนไม่ถูกต้อง',
  BAD_ADMIN_USERNAME: 'รูปแบบชื่อผู้ใช้แอดมินไม่ถูกต้อง',
  BAD_ADMIN_PASSWORD: 'รหัสผ่านแอดมินต้องมีอย่างน้อย 6 ตัวอักษร'
};

export class RecoApiClient {
  constructor(apiKey = process.env.RECO_API_KEY) {
    if (!apiKey || !String(apiKey).trim()) {
      throw new Error('RECO_API_KEY is missing');
    }
    this.apiKey = String(apiKey).trim();
  }

  async request(method, path, { query = null, body = null } = {}) {
    const url = new URL(`${BASE_URL}${path}`);
    if (query && typeof query === 'object') {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && String(v) !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    const headers = {
      'X-Api-Key': this.apiKey,
      Accept: 'application/json'
    };

    const options = {
      method,
      headers,
      signal: controller.signal,
      cache: 'no-store'
    };

    if (body !== null && method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    const startedAt = Date.now();

    try {
      const response = await fetch(url.toString(), options);
      const rawText = await response.text();
      let parsed;

      try {
        parsed = JSON.parse(rawText);
      } catch {
        console.error('[RECO_INVALID_JSON]', {
          method,
          path,
          status: response.status,
          elapsedMs: Date.now() - startedAt,
          snippet: rawText.slice(0, 200)
        });
        return {
          httpStatus: response.status || 502,
          success: false,
          code: 'NETWORK_ERROR',
          message: 'เซิร์ฟเวอร์ปลายทางตอบกลับรูปแบบที่ไม่ถูกต้อง',
          data: null
        };
      }

      const code = parsed.code || (parsed.success ? 'SUCCESS' : 'UNKNOWN_ERROR');
      const message = parsed.success
        ? parsed.message || 'ทำรายการสำเร็จ'
        : THAI_ERRORS[code] || parsed.message || 'ไม่สามารถทำรายการได้ กรุณาลองใหม่';

      console.info('[RECO_API_CALL]', {
        method,
        path,
        httpStatus: response.status,
        success: Boolean(parsed.success),
        code,
        elapsedMs: Date.now() - startedAt
      });

      return {
        httpStatus: response.status,
        success: Boolean(parsed.success),
        code,
        message,
        data: parsed.data ?? null,
        promo: parsed.promo ?? null
      };
    } catch (err) {
      const isTimeout = err?.name === 'AbortError';
      console.error('[RECO_REQUEST_FAILED]', {
        method,
        path,
        isTimeout,
        elapsedMs: Date.now() - startedAt,
        error: err?.message || String(err)
      });

      return {
        httpStatus: 502,
        success: false,
        code: 'NETWORK_ERROR',
        message: isTimeout
          ? 'เชื่อมต่อ RECO API เกินเวลาที่กำหนด กรุณาลองใหม่อีกครั้ง'
          : 'เกิดข้อผิดพลาดในการเชื่อมต่อ RECO API ชั่วคราว',
        data: null
      };
    } finally {
      clearTimeout(timer);
    }
  }

  redeemAngpao({ phone, gift_link }) {
    const payload = { gift_link };
    if (phone) payload.phone = phone;
    return this.request('POST', '/angpao', { body: payload });
  }

  checkSubdomain(subdomain) {
    return this.request('GET', '/reseller/check', { query: { subdomain } });
  }

  getModels() {
    return this.request('GET', '/reseller/models');
  }

  getWallet() {
    return this.request('GET', '/reseller/wallet');
  }

  transferWallet({ direction, amount }) {
    return this.request('POST', '/reseller/wallet', { body: { direction, amount } });
  }

  createShop(params) {
    return this.request('POST', '/reseller/create', { body: params });
  }

  renewShop(params) {
    return this.request('POST', '/reseller/renew', { body: params });
  }

  createKeys(params) {
    return this.request('POST', '/reseller/keys', { body: params });
  }
}
