import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function ReconcilePanel({ userId, onChanged }) {
  const [pending, setPending] = useState([]);
  const [error, setError] = useState('');
  const [lastResult, setLastResult] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    try {
      const list = await api.listSales({ userId, status: 'pending' });
      setPending(list);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => { load(); }, [userId]); // eslint-disable-line

  const reconcile = async (saleId, status) => {
    setBusyId(saleId);
    setError('');
    try {
      const result = await api.reconcileSale(saleId, status);
      setLastResult({ ...result, status });
      await load();
      onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="panel">
        <h3 className="panel-title">Reconciliation queue</h3>
        <p className="panel-desc">
          Approve credits <span className="mono">earning − advance already paid</span>.
          Reject claws back any advance already paid, as a negative adjustment.
        </p>
        {pending.length === 0 ? (
          <div className="empty">Nothing pending reconciliation.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Brand</th><th>Earning</th><th>Advance paid</th><th></th></tr>
            </thead>
            <tbody>
              {pending.map((s) => (
                <tr key={s.id}>
                  <td>{s.brand}</td>
                  <td className="amt">₹{s.earning.toFixed(2)}</td>
                  <td className="amt">{s.advancePayout ? `₹${s.advancePayout.amount.toFixed(2)}` : '₹0.00'}</td>
                  <td>
                    <div className="form-row">
                      <button
                        className="btn" disabled={busyId === s.id}
                        onClick={() => reconcile(s.id, 'approved')}
                      >
                        Approve
                      </button>
                      <button
                        className="btn" disabled={busyId === s.id}
                        onClick={() => reconcile(s.id, 'rejected')}
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {error && <div className="banner error">{error}</div>}

      {lastResult && (
        <div className="panel">
          <h3 className="panel-title">Last reconciliation</h3>
          <p className="panel-desc">
            Sale marked <span className={`pill ${lastResult.status}`}>{lastResult.status}</span>,
            advance paid was ₹{lastResult.advancePaid.toFixed(2)}, ledger adjustment{' '}
            <span className={`amt ${lastResult.finalAdjustment >= 0 ? 'pos' : 'neg'}`}>
              {lastResult.finalAdjustment >= 0 ? '+' : ''}₹{lastResult.finalAdjustment.toFixed(2)}
            </span>. New balance: ₹{lastResult.newBalance.toFixed(2)}.
          </p>
        </div>
      )}
    </>
  );
}
