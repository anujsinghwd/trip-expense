import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { AddExpenseModal } from '../components/AddExpenseModal';
import {
  useCreateExpense,
  useDeleteExpense,
  useGroupDetail,
} from '../hooks/useGroups';
import {
  calculateBalances,
  calculateSettlements,
  formatMoney,
} from '../lib/split';

interface GroupDetailPageProps {
  userId: string;
}

export function GroupDetailPage({ userId }: GroupDetailPageProps) {
  const { groupId } = useParams<{ groupId: string }>();
  const { data, isLoading, error } = useGroupDetail(groupId);
  const deleteExpense = useDeleteExpense(groupId ?? '');
  const createExpense = useCreateExpense(groupId ?? '');

  const [showAddExpense, setShowAddExpense] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<'expenses' | 'balances'>('expenses');

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of data?.members ?? []) {
      map.set(member.user_id, member.profile.name);
    }
    return map;
  }, [data?.members]);

  const balances = useMemo(() => {
    if (!data) return [];
    return calculateBalances(data.members, data.expenses);
  }, [data]);

  const settlements = useMemo(
    () => calculateSettlements(balances),
    [balances],
  );

  if (isLoading) {
    return (
      <div className="container">
        <p className="muted">Loading trip details...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container">
        <Link to="/" className="btn btn-ghost" style={{ marginBottom: 12 }}>
          <ArrowLeft size={16} /> Back to Trips
        </Link>
        <div className="error-banner">
          {error instanceof Error
            ? error.message
            : 'Trip not found or you do not have access.'}
        </div>
      </div>
    );
  }

  const { group, members, expenses } = data;
  const totalSpentCents = expenses.reduce((sum, e) => sum + e.amount_cents, 0);
  const myBalance = balances.find((b) => b.userId === userId)?.netCents ?? 0;

  async function handleCopyInvite() {
    const url = `${window.location.origin}/join/${group.invite_code}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSettle(
    fromUserId: string,
    fromName: string,
    toUserId: string,
    toName: string,
    amountCents: number,
  ) {
    await createExpense.mutateAsync({
      title: `Settlement: ${fromName} to ${toName}`,
      amountCents,
      paidBy: fromUserId,
      expenseDate: new Date().toISOString().slice(0, 10),
      splits: [{ user_id: toUserId, share_cents: amountCents }],
    });
  }

  return (
    <div className="container has-bottom-bar">
      <div className="trip-header">
        <div className="trip-header-left">
          <Link
            to="/"
            className="btn btn-ghost"
            aria-label="Back to all trips"
            style={{ padding: '6px 8px', minHeight: 36 }}
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="trip-title-group">
            <div className="trip-title-row">
              <h1 className="trip-title">{group.name}</h1>
              <span className="badge">{group.currency}</span>
            </div>
            <div className="muted" style={{ fontSize: '0.78rem' }}>
              {members.length} {members.length === 1 ? 'member' : 'members'}
              {group.description ? ` · ${group.description}` : ''}
            </div>
          </div>
        </div>

        <div className="trip-actions">
          <button
            type="button"
            className="btn btn-secondary"
            style={{ minHeight: 36, padding: '6px 10px', fontSize: '0.8rem' }}
            onClick={handleCopyInvite}
            title={`Invite code: ${group.invite_code}`}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : group.invite_code}
          </button>
          <button
            type="button"
            className="btn btn-primary desktop-only"
            style={{ minHeight: 36, padding: '6px 12px', fontSize: '0.84rem' }}
            onClick={() => setShowAddExpense(true)}
          >
            <Plus size={15} />
            Add Expense
          </button>
        </div>
      </div>

      <div className="summary-strip">
        <div className="summary-cell">
          <div className="stat-label">Total Spend</div>
          <div className="stat-value">
            {formatMoney(totalSpentCents, group.currency)}
          </div>
        </div>
        <div className="summary-cell summary-cell-desktop">
          <div className="stat-label">Expenses</div>
          <div className="stat-value">{expenses.length}</div>
        </div>
        <div className="summary-cell">
          <div className="stat-label">Your Net</div>
          <div
            className="stat-value"
            style={{
              color:
                myBalance > 0
                  ? 'var(--success)'
                  : myBalance < 0
                    ? 'var(--danger)'
                    : 'var(--text)',
            }}
          >
            {myBalance > 0
              ? `+${formatMoney(myBalance, group.currency)}`
              : formatMoney(myBalance, group.currency)}
          </div>
        </div>
      </div>

      <div className="mobile-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'expenses'}
          className={`auth-tab ${mobileTab === 'expenses' ? 'active' : ''}`}
          onClick={() => setMobileTab('expenses')}
        >
          Expenses ({expenses.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'balances'}
          className={`auth-tab ${mobileTab === 'balances' ? 'active' : ''}`}
          onClick={() => setMobileTab('balances')}
        >
          Balances{settlements.length > 0 ? ` (${settlements.length})` : ''}
        </button>
      </div>

      <div className="detail-layout">
        <div
          className={`card ${mobileTab !== 'expenses' ? 'mobile-hide' : ''}`}
        >
          <h2 className="section-heading">Expenses</h2>

          {expenses.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 12px' }}>
              <Receipt size={24} color="var(--text-muted)" />
              <p className="muted" style={{ margin: '8px 0 0' }}>
                No expenses yet. Tap &ldquo;Add Expense&rdquo; below.
              </p>
            </div>
          ) : (
            <div>
              {expenses.map((expense) => {
                const payerName =
                  memberNameById.get(expense.paid_by) ?? 'Member';
                const canDelete =
                  expense.created_by === userId || group.created_by === userId;

                return (
                  <div key={expense.id} className="list-item">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.93rem' }}>
                        {expense.title}
                      </div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        {expense.paid_by === userId ? 'You' : payerName} ·{' '}
                        {expense.expense_date} · {expense.splits.length}{' '}
                        {expense.splits.length === 1 ? 'person' : 'people'}
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        flexShrink: 0,
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: '0.93rem' }}>
                        {formatMoney(expense.amount_cents, group.currency)}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-danger-ghost"
                          aria-label={`Delete ${expense.title}`}
                          disabled={deleteExpense.isPending}
                          onClick={() => deleteExpense.mutate(expense.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          className={mobileTab !== 'balances' ? 'mobile-hide' : ''}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div className="card">
            <h2 className="section-heading">Who Needs to Give</h2>

            {settlements.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                Everyone is settled up.
              </p>
            ) : (
              <div>
                {settlements.map((transfer) => (
                  <div
                    key={`${transfer.fromUserId}-${transfer.toUserId}`}
                    className="list-item"
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        flexWrap: 'wrap',
                        fontSize: '0.9rem',
                      }}
                    >
                      <strong>
                        {transfer.fromUserId === userId
                          ? 'You'
                          : transfer.fromName}
                      </strong>
                      <ArrowRight size={13} color="var(--text-muted)" />
                      <strong>
                        {transfer.toUserId === userId ? 'You' : transfer.toName}
                      </strong>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexShrink: 0,
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                        {formatMoney(transfer.amountCents, group.currency)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{
                          minHeight: 30,
                          padding: '4px 10px',
                          fontSize: '0.78rem',
                        }}
                        disabled={createExpense.isPending}
                        onClick={() =>
                          handleSettle(
                            transfer.fromUserId,
                            transfer.fromName,
                            transfer.toUserId,
                            transfer.toName,
                            transfer.amountCents,
                          )
                        }
                      >
                        Settle
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="section-heading">Members</h2>

            <div>
              {balances.map((balance) => {
                const badgeClass =
                  balance.netCents > 0
                    ? 'badge badge-positive'
                    : balance.netCents < 0
                      ? 'badge badge-negative'
                      : 'badge';

                return (
                  <div key={balance.userId} className="list-item">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                        {balance.name}
                        {balance.userId === userId ? ' (You)' : ''}
                      </div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        Paid {formatMoney(balance.totalPaidCents, group.currency)}{' '}
                        · Share{' '}
                        {formatMoney(balance.totalShareCents, group.currency)}
                      </div>
                    </div>

                    <span className={badgeClass}>
                      {balance.netCents > 0
                        ? `+${formatMoney(balance.netCents, group.currency)}`
                        : formatMoney(balance.netCents, group.currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="mobile-bottom-bar">
        <button
          type="button"
          className="btn btn-primary"
          style={{ width: '100%', minHeight: 44 }}
          onClick={() => setShowAddExpense(true)}
        >
          <Plus size={17} />
          Add Expense
        </button>
      </div>

      {showAddExpense && (
        <AddExpenseModal
          groupId={group.id}
          currency={group.currency}
          members={members}
          currentUserId={userId}
          onClose={() => setShowAddExpense(false)}
        />
      )}
    </div>
  );
}
