import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

const TYPE_LABEL = {
  ADVANCE_CREDIT: 'advance credit',
  FINAL_CREDIT: 'final payout',
  REJECTION_DEBIT: 'rejection clawback',
  WITHDRAWAL_HOLD: 'withdrawal hold',
  WITHDRAWAL_RELEASE: 'withdrawal released',
  WITHDRAWAL_SETTLED: 'withdrawal settled',
};

export default function TransactionsPanel({ userId }) {
  const [txns, setTxns] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getTransactions(userId).then(setTxns).catch((e) => setError(e.message));
  }, [userId]);

  return (
    <div className="panel">
      <h3 className="panel-title">Transaction ledger</h3>
      <p className="panel-desc">Append-only audit trail. Every balance change traces back to one row here.</p>
      {error && <div className="banner error">{error}</div>}
      {txns.length === 0 ? (
        <div className="empty">No ledger entries yet.</div>
      ) : (
        <table>
          <thead>
            <tr><th>Type</th><th>Amount</th><th>Note</th><th>When</th></tr>
          </thead>
          <tbody>
            {txns.map((t) => (
              <tr key={t.id}>
                <td>{TYPE_LABEL[t.type] || t.type}</td>
                <td className={`amt ${t.amount >= 0 ? 'pos' : 'neg'}`}>
                  {t.amount >= 0 ? '+' : ''}₹{t.amount.toFixed(2)}
                </td>
                <td className="footnote">{t.note}</td>
                <td className="footnote">{new Date(t.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
