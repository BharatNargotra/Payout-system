import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function SalesPanel({ userId, onChanged }) {
  const [sales, setSales] = useState([]);
  const [brand, setBrand] = useState('brand_1');
  const [earning, setEarning] = useState('40');
  const [jobResult, setJobResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const list = await api.listSales({ userId });
      setSales(list);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => { load(); }, [userId]); // eslint-disable-line

  const addSale = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.createSale({ userId, brand, earning: parseFloat(earning) });
      setEarning('40');
      await load();
    } catch (e2) {
      setError(e2.message);
    }
  };

  const runJob = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await api.runAdvancePayoutJob();
      setJobResult(result);
      await load();
      onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="panel">
        <h3 className="panel-title">Record a sale</h3>
        <p className="panel-desc">New sales always enter as <span className="pill pending">pending</span>.</p>
        <form className="form-row" onSubmit={addSale}>
          <select value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="brand_1">brand_1</option>
            <option value="brand_2">brand_2</option>
            <option value="brand_3">brand_3</option>
          </select>
          <input
            type="number" min="1" step="0.01" placeholder="Earning (₹)"
            value={earning} onChange={(e) => setEarning(e.target.value)}
          />
          <button className="btn primary" type="submit">Add sale</button>
        </form>
      </div>

      <div className="panel">
        <h3 className="panel-title">Advance payout job</h3>
        <p className="panel-desc">
          Pays 10% of earning on every pending sale that hasn't received an advance yet.
          Safe to run repeatedly — already-advanced sales are skipped, never double-paid.
        </p>
        <button className="btn" onClick={runJob} disabled={busy}>
          {busy ? 'Running…' : 'Run advance payout job now'}
        </button>
        {jobResult && (
          <p className="footnote">
            Processed {jobResult.processed}, skipped {jobResult.skipped} (already paid),
            total advanced ₹{jobResult.totalAdvanced.toFixed(2)}.
          </p>
        )}
      </div>

      {error && <div className="banner error">{error}</div>}

      <div className="panel">
        <h3 className="panel-title">Sales</h3>
        {sales.length === 0 ? (
          <div className="empty">No sales yet for this user.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Brand</th><th>Earning</th><th>Status</th><th>Advance paid</th><th>Created</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id}>
                  <td>{s.brand}</td>
                  <td className="amt">₹{s.earning.toFixed(2)}</td>
                  <td><span className={`pill ${s.status}`}>{s.status}</span></td>
                  <td className="amt">{s.advancePayout ? `₹${s.advancePayout.amount.toFixed(2)}` : '—'}</td>
                  <td className="footnote">{new Date(s.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
