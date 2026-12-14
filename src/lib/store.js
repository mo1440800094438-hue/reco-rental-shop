// language: JavaScript, file: src/lib/store.js, runtime: Node.js, target: Vercel + GitHub
// Deduplication lock and redeemed voucher registry

const state = globalThis.__RECO_SHOP_STATE__ || {
  locks: new Map(),
  vouchers: new Map(),
  orders: [],
  issuedKeys: []
};

if (!globalThis.__RECO_SHOP_STATE__) {
  globalThis.__RECO_SHOP_STATE__ = state;
}

const LOCK_WINDOW_MS = 90000;

export function acquireLock(key) {
  const now = Date.now();
  const prev = state.locks.get(key);
  if (prev && now - prev < LOCK_WINDOW_MS) {
    return false;
  }
  state.locks.set(key, now);
  return true;
}

export function releaseLock(key) {
  state.locks.delete(key);
}

export function getRedeemedVoucher(voucher) {
  if (!voucher) return null;
  return state.vouchers.get(String(voucher)) || null;
}

export function saveVoucherOnce(voucher, payload) {
  const id = String(voucher || '').trim();
  if (!id) {
    return { saved: false, reason: 'MISSING_VOUCHER' };
  }
  if (state.vouchers.has(id)) {
    return { saved: false, reason: 'DUPLICATE_VOUCHER', existing: state.vouchers.get(id) };
  }
  const record = {
    voucher: id,
    amount: Number(payload.amount ?? 0),
    net: Number(payload.net ?? payload.amount ?? 0),
    mobile: payload.mobile ?? null,
    sender_name: payload.sender_name ?? null,
    redeemed_at: payload.redeemed_at ?? new Date().toISOString(),
    created_at: new Date().toISOString()
  };
  state.vouchers.set(id, record);
  return { saved: true, record };
}

export function recordCreatedOrder(order) {
  state.orders.unshift({
    ...order,
    created_at: new Date().toISOString()
  });
}

export function recordIssuedKeys(entry) {
  state.issuedKeys.unshift({
    ...entry,
    created_at: new Date().toISOString()
  });
}

export function getStoreSummary() {
  return {
    redeemedCount: state.vouchers.size,
    vouchers: Array.from(state.vouchers.values()),
    orders: state.orders.slice(0, 30),
    issuedKeys: state.issuedKeys.slice(0, 30)
  };
}
