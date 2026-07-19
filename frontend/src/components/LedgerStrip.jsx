import React from 'react';

export default function LedgerStrip({ user, balance }) {
  return (
    <div className="ledger-strip">
      <div className="ledger-cell">
        <div className="ledger-label">Withdrawable balance</div>
        <div className="ledger-value positive">
          {balance == null ? '—' : `₹${balance.toFixed(2)}`}
        </div>
        <div className="ledger-sub">{user ? user.name : 'no user selected'}</div>
      </div>
      <div className="ledger-cell">
        <div className="ledger-label">Advance payout rate</div>
        <div className="ledger-value pending">10%</div>
        <div className="ledger-sub">applied once per pending sale</div>
      </div>
      <div className="ledger-cell">
        <div className="ledger-label">Withdrawal cooldown</div>
        <div className="ledger-value">24h</div>
        <div className="ledger-sub">measured from last successful payout</div>
      </div>
    </div>
  );
}
