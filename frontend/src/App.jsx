import React, { useEffect, useState, useCallback } from 'react';
import { api } from './api/client';
import LedgerStrip from './components/LedgerStrip.jsx';
import SalesPanel from './components/SalesPanel.jsx';
import ReconcilePanel from './components/ReconcilePanel.jsx';
import WithdrawPanel from './components/WithdrawPanel.jsx';
import TransactionsPanel from './components/TransactionsPanel.jsx';

const TABS = ['Sales', 'Reconcile', 'Withdraw', 'Ledger'];

export default function App() {
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState('');
  const [balance, setBalance] = useState(null);
  const [tab, setTab] = useState('Sales');
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      const list = await api.listUsers();
      setUsers(list);
      if (!userId && list.length) setUserId(list[0].id);
    } catch (e) {
      setError(e.message);
    }
  }, [userId]);

  const refreshBalance = useCallback(async () => {
    if (!userId) return;
    try {
      const b = await api.getBalance(userId);
      setBalance(b.balance);
    } catch (e) {
      setError(e.message);
    }
  }, [userId]);

  useEffect(() => { loadUsers(); }, []); // eslint-disable-line
  useEffect(() => { refreshBalance(); }, [userId]); // eslint-disable-line

  const createQuickUser = async () => {
    const name = window.prompt('Name?');
    if (!name) return;
    const email = window.prompt('Email?', `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`);
    if (!email) return;
    try {
      const u = await api.createUser({ name, email });
      await loadUsers();
      setUserId(u.id);
    } catch (e) {
      setError(e.message);
    }
  };

  const currentUser = users.find((u) => u.id === userId);

  return (
    <div className="shell">
      <div className="top">
        <div className="brand">
          <span className="brand-mark">PS/01</span>
          <span className="brand-name">Payout Ledger</span>
        </div>
        <div className="user-switcher">
          <span>acting as</span>
          <select value={userId} onChange={(e) => setUserId(e.target.value)}>
            {users.length === 0 && <option value="">no users yet</option>}
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          <button className="btn ghost" onClick={createQuickUser}>+ new user</button>
        </div>
      </div>

      {error && <div className="banner error">{error}</div>}

      <LedgerStrip user={currentUser} balance={balance} />

      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t}
            className={`tab ${tab === t ? 'active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {!userId ? (
        <div className="panel"><div className="empty">Create a user to get started.</div></div>
      ) : (
        <>
          {tab === 'Sales' && <SalesPanel userId={userId} onChanged={refreshBalance} />}
          {tab === 'Reconcile' && <ReconcilePanel userId={userId} onChanged={refreshBalance} />}
          {tab === 'Withdraw' && (
            <WithdrawPanel userId={userId} balance={balance} onChanged={refreshBalance} />
          )}
          {tab === 'Ledger' && <TransactionsPanel userId={userId} />}
        </>
      )}
    </div>
  );
}
