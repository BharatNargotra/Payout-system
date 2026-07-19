import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function WithdrawPanel({ userId, balance, onChanged }) {
  const [withdrawals, setWithdrawals] = useState([]);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const list = await api.listWithdrawals(userId);
      setWithdrawals(list);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => { load(); }, [userId]); // eslint-disable-line

  const requestWithdrawal = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.requestWithdrawal(userId, parseFloat(amount));
      setAmount('');
      await load();
      onChanged?.();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const simulateCallback = async (id, status) => {
    setError('');
    try {
      await api.updateWithdrawalStatus(id, status);
      await load();
      onChanged?.();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <div className="panel">
        <h3 className="panel-title">Request a withdrawal</h3>
        <p className="panel-desc">
          One successful withdrawal every 24h. A failed, cancelled, or rejected
          withdrawal credits the held amount straight back — retry immediately.
        </p>
        <form className="form-row" onSubmit={requestWithdrawal}>
          <input
            type="number" min="0.01" step="0.01" placeholder="Amount (₹)"
            value={amount} onChange={(e) => setAmount(e.target.value)}
          />
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? 'Requesting…' : 'Withdraw'}
          </button>
          <span className="footnote" style={{ marginTop: 0 }}>
            available: ₹{balance == null ? '—' : balance.toFixed(2)}
          </span>
        </form>
      </div>

      {error && <div className="banner error">{error}</div>}

      <div className="panel">
        <h3 className="panel-title">Withdrawal history</h3>
        {withdrawals.length === 0 ? (
          <div className="empty">No withdrawals yet.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Amount</th><th>Status</th><th>Requested</th><th>Simulate gateway</th></tr>
            </thead>
            <tbody>
              {withdrawals.map((w) => (
                <tr key={w.id}>
                  <td className="amt">₹{w.amount.toFixed(2)}</td>
                  <td><span className={`pill ${w.status}`}>{w.status}</span></td>
                  <td className="footnote">{new Date(w.createdAt).toLocaleString()}</td>
                  <td>
                    {['pending', 'processing'].includes(w.status) ? (
                      <div className="form-row">
                        <button className="btn" onClick={() => simulateCallback(w.id, 'success')}>Success</button>
                        <button className="btn" onClick={() => simulateCallback(w.id, 'failed')}>Fail</button>
                        <button className="btn" onClick={() => simulateCallback(w.id, 'cancelled')}>Cancel</button>
                      </div>
                    ) : (
                      <span className="footnote">finalized</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="footnote">
          In production these transitions arrive as a payment-gateway webhook rather
          than a manual button — this UI simulates that callback for demo purposes.
        </p>
      </div>
    </>
  );
}
