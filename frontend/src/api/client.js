const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.message || `Request failed (${res.status})`;
    const err = new Error(message);
    err.code = data?.error?.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // users
  listUsers: () => request('/api/users'),
  createUser: (body) => request('/api/users', { method: 'POST', body: JSON.stringify(body) }),
  getBalance: (id) => request(`/api/users/${id}/balance`),
  getTransactions: (id) => request(`/api/users/${id}/transactions`),

  // sales
  listSales: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/sales${qs ? `?${qs}` : ''}`);
  },
  createSale: (body) => request('/api/sales', { method: 'POST', body: JSON.stringify(body) }),

  // admin
  runAdvancePayoutJob: () => request('/api/admin/jobs/advance-payout', { method: 'POST' }),
  reconcileSale: (saleId, status) =>
    request(`/api/admin/reconcile/${saleId}`, { method: 'POST', body: JSON.stringify({ status }) }),

  // withdrawals
  listWithdrawals: (userId) => request(`/api/withdrawals/user/${userId}`),
  requestWithdrawal: (userId, amount) =>
    request('/api/withdrawals', { method: 'POST', body: JSON.stringify({ userId, amount }) }),
  updateWithdrawalStatus: (id, status) =>
    request(`/api/withdrawals/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
};
