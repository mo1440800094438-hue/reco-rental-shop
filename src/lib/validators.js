// language: JavaScript, file: src/lib/validators.js, runtime: Node.js, target: Vercel + GitHub
// Validate inputs before calling RECO API

export function validatePhone(phone) {
  if (phone === undefined || phone === null || String(phone).trim() === '') {
    return { valid: true, value: '' };
  }
  const clean = String(phone).trim();
  if (!/^0\d{9}$/.test(clean)) {
    return { valid: false, error: 'เบอร์ TrueMoney ต้องเป็นตัวเลข 10 หลัก และขึ้นต้นด้วย 0' };
  }
  return { valid: true, value: clean };
}

export function validateGiftLink(giftLink) {
  const raw = String(giftLink || '').trim();
  if (!raw) {
    return { valid: false, error: 'กรุณากรอกลิงก์ซองอั่งเปา TrueMoney' };
  }
  try {
    const parsed = new URL(raw);
    const validHost = parsed.hostname === 'gift.truemoney.com' || parsed.hostname.endsWith('.truemoney.com');
    const voucherCode = parsed.searchParams.get('v') || '';
    if (parsed.protocol !== 'https:' || !validHost || !voucherCode) {
      return {
        valid: false,
        error: 'ลิงก์ซองต้องเป็น https://gift.truemoney.com/campaign/?v=... ที่มีพารามิเตอร์ v'
      };
    }
    return { valid: true, value: raw, voucherHint: voucherCode };
  } catch {
    return { valid: false, error: 'รูปแบบลิงก์ซองอั่งเปาไม่ถูกต้อง' };
  }
}

export function validateSubdomain(subdomain) {
  const clean = String(subdomain || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{2,40}$/.test(clean) || clean.startsWith('-') || clean.endsWith('-')) {
    return {
      valid: false,
      error: 'ชื่อซับโดเมนต้องยาว 2-40 ตัวอักษร ใช้ได้เฉพาะ a-z, 0-9 และ - (ห้ามขึ้นต้นหรือลงท้ายด้วย -)'
    };
  }
  return { valid: true, value: clean };
}

export function validateAdminCredentials(username, password) {
  const user = String(username || '').trim();
  const pass = String(password || '');
  if (!/^[a-zA-Z0-9_-]{3,32}$/.test(user)) {
    return { valid: false, error: 'ชื่อผู้ใช้แอดมินร้านต้องยาว 3-32 ตัวอักษร (a-z, A-Z, 0-9, _, -)' };
  }
  if (pass.length < 6) {
    return { valid: false, error: 'รหัสผ่านแอดมินร้านต้องมีอย่างน้อย 6 ตัวอักษร' };
  }
  return { valid: true, admin_username: user, admin_password: pass };
}

export function validateDuration(duration, allowed = ['30d', '90d', '365d', 'lifetime']) {
  const val = String(duration || '').trim();
  if (!allowed.includes(val)) {
    return { valid: false, error: `ระยะเวลาไม่ถูกต้อง (รองรับ: ${allowed.join(', ')})` };
  }
  return { valid: true, value: val };
}
