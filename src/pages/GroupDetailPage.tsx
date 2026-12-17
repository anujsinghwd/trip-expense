import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  History,
  Plus,
  Receipt,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AddExpenseModal } from '../components/AddExpenseModal';
import { MembersModal } from '../components/MembersModal';
import { SettleModal } from '../components/SettleModal';
import { useDeleteExpense, useGroupDetail } from '../hooks/useGroups';
import { formatLocalDateTime } from '../lib/date';
import {
  calculateBalances,
  calculateSettlements,
  formatMoney,
} from '../lib/split';
import type { SettlementTransfer } from '../types';

interface GroupDetailPageProps {
  userId: string;
}

export function GroupDetailPage({ userId }: GroupDetailPageProps) {
  const { groupId } = useParams<{ groupId: string }>();
  const { data, isLoading, error } = useGroupDetail(groupId);
  const deleteExpense = useDeleteExpense(groupId ?? '');

  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [settleTarget, setSettleTarget] = useState<SettlementTransfer | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<'expenses' | 'balances'>('expenses');
  const [expenseSearch, setExpenseSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [showDeleted, setShowDeleted] = useState(false);

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of data?.members ?? []) {
      map.set(member.user_id, member.profile.name);
    }
    return map;
  }, [data?.members]);

  const activeExpenses = useMemo(
    () => (data?.expenses ?? []).filter((e) => !e.deleted_at),
    [data?.expenses],
  );

  const deletedExpenses = useMemo(
    () =>
      (data?.expenses ?? [])
        .filter((e) => Boolean(e.deleted_at))
        .sort((a, b) =>
          (b.deleted_at ?? '').localeCompare(a.deleted_at ?? ''),
        ),
    [data?.expenses],
  );

  const balances = useMemo(() => {
    if (!data) return [];
    return calculateBalances(data.members, activeExpenses);
  }, [data, activeExpenses]);

  const settlements = useMemo(
    () => calculateSettlements(balances),
    [balances],
  );

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const expense of activeExpenses) {
      for (const tag of expense.tags ?? []) {
        map.set(tag, (map.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).map(([tag, count]) => ({ tag, count }));
  }, [activeExpenses]);

  const filteredExpenses = useMemo(() => {
    const term = expenseSearch.trim().toLowerCase();

    return activeExpenses.filter((expense) => {
      const tags = expense.tags ?? [];
      if (selectedTag !== 'all' && !tags.includes(selectedTag)) {
        return false;
      }
      if (!term) return true;

      const payerName = (memberNameById.get(expense.paid_by) ?? '').toLowerCase();
      const dateText = formatLocalDateTime(
        expense.occurred_at ?? expense.created_at,
      ).toLowerCase();
      return (
        expense.title.toLowerCase().includes(term) ||
        payerName.includes(term) ||
        dateText.includes(term) ||
        tags.some((t) => t.toLowerCase().includes(term))
      );
    });
  }, [activeExpenses, expenseSearch, selectedTag, memberNameById]);

  const filteredDeletedExpenses = useMemo(() => {
    const term = expenseSearch.trim().toLowerCase();
    if (!term) return deletedExpenses;

    return deletedExpenses.filter((expense) => {
      const payerName = (memberNameById.get(expense.paid_by) ?? '').toLowerCase();
      const deletedByName = (
        (expense.deleted_by && memberNameById.get(expense.deleted_by)) ||
        ''
      ).toLowerCase();
      const tags = expense.tags ?? [];
      return (
        expense.title.toLowerCase().includes(term) ||
        payerName.includes(term) ||
        deletedByName.includes(term) ||
        tags.some((t) => t.toLowerCase().includes(term))
      );
    });
  }, [deletedExpenses, expenseSearch, memberNameById]);

  if (isLoading) {
    return (
      <div className="page-scroll">
        <div className="container">
          <p className="muted">Loading trip details...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="page-scroll">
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
      </div>
    );
  }

  const { group, members } = data;
  const totalSpentCents = activeExpenses
    .filter((e) => !(e.tags ?? []).includes('Settlement'))
    .reduce((sum, e) => sum + e.amount_cents, 0);
  const myBalance = balances.find((b) => b.userId === userId)?.netCents ?? 0;

  async function handleCopyInvite() {
    const url = `${window.location.origin}/join/${group.invite_code}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="group-detail-shell">
      <div className="group-pinned-top">
        <div className="group-pinned-inner">
          <div className="trip-header">
            <div className="trip-header-left">
              <Link
                to="/"
                className="btn btn-ghost"
                aria-label="Back to all trips"
                style={{ padding: '4px 6px', minHeight: 32 }}
              >
                <ArrowLeft size={17} />
              </Link>
              <div className="trip-title-group">
                <div className="trip-title-row">
                  <h1 className="trip-title">{group.name}</h1>
                  <span
                    className="badge"
                    style={{ padding: '1px 7px', fontSize: '0.72rem' }}
                  >
                    {group.currency}
                  </span>
                </div>
                <div
                  className="muted"
                  style={{
                    fontSize: '0.74rem',
                    lineHeight: 1.25,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowMembers(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      color: 'var(--text)',
                      fontWeight: 600,
                      fontSize: '0.74rem',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                      textUnderlineOffset: 2,
                    }}
                  >
                    <Users size={12} />
                    {members.length}{' '}
                    {members.length === 1 ? 'member' : 'members'}
                  </button>
                  {group.description ? ` · ${group.description}` : ''}
                </div>
              </div>
            </div>

            <div className="trip-actions">
              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 32, padding: '4px 9px', fontSize: '0.78rem' }}
                onClick={handleCopyInvite}
                title={`Invite code: ${group.invite_code}`}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? 'Copied' : group.invite_code}
              </button>
              <button
                type="button"
                className="btn btn-primary desktop-only"
                style={{ minHeight: 32, padding: '4px 11px', fontSize: '0.8rem' }}
                onClick={() => setShowAddExpense(true)}
              >
                <Plus size={14} />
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
              <div className="stat-value">{activeExpenses.length}</div>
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
              Expenses ({activeExpenses.length})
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
        </div>
      </div>

      <div className="group-scroll-area">
        <div className="detail-layout">
          <div
            className={`scroll-pane ${mobileTab !== 'expenses' ? 'mobile-hide' : ''}`}
          >
            {(activeExpenses.length > 0 || deletedExpenses.length > 0) && (
              <div className="toolbar-compact" style={{ marginBottom: 10 }}>
                <div className="toolbar-search-row">
                  <div className="search-box">
                    <Search size={14} className="search-icon" />
                    <input
                      className="search-input"
                      type="text"
                      aria-label="Filter expenses"
                      placeholder={
                        showDeleted
                          ? 'Search deleted expenses...'
                          : 'Search expenses, payer, or tag...'
                      }
                      value={expenseSearch}
                      onChange={(e) => setExpenseSearch(e.target.value)}
                    />
                    {expenseSearch && (
                      <button
                        type="button"
                        className="search-clear-btn"
                        aria-label="Clear expense search"
                        onClick={() => setExpenseSearch('')}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {deletedExpenses.length > 0 && (
                    <button
                      type="button"
                      className={`history-toggle-btn ${showDeleted ? 'active' : ''}`}
                      aria-pressed={showDeleted}
                      title={
                        showDeleted
                          ? 'Back to active expenses'
                          : 'View deleted expenses'
                      }
                      onClick={() => setShowDeleted((v) => !v)}
                    >
                      <History size={14} />
                      <span>Deleted</span>
                      <span className="filter-chip-count">
                        {deletedExpenses.length}
                      </span>
                    </button>
                  )}
                </div>

                {!showDeleted && tagCounts.length > 0 && (
                  <div className="filter-row" role="tablist" aria-label="Expense tag filters">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selectedTag === 'all'}
                      className={`filter-chip ${selectedTag === 'all' ? 'active' : ''}`}
                      onClick={() => setSelectedTag('all')}
                    >
                      <span>All</span>
                      <span className="filter-chip-count">{activeExpenses.length}</span>
                    </button>
                    {tagCounts.map(({ tag, count }) => (
                      <button
                        key={tag}
                        type="button"
                        role="tab"
                        aria-selected={selectedTag === tag}
                        className={`filter-chip ${selectedTag === tag ? 'active' : ''}`}
                        onClick={() => setSelectedTag(tag)}
                      >
                        <span>{tag}</span>
                        <span className="filter-chip-count">{count}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="card expense-list-card">
              {showDeleted ? (
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 8,
                    }}
                  >
                    <h2 className="section-heading" style={{ margin: 0 }}>
                      Deleted History ({filteredDeletedExpenses.length})
                    </h2>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{
                        minHeight: 26,
                        padding: '2px 8px',
                        fontSize: '0.76rem',
                      }}
                      onClick={() => setShowDeleted(false)}
                    >
                      Back to active
                    </button>
                  </div>

                  {filteredDeletedExpenses.length === 0 ? (
                    <p className="muted" style={{ margin: 0, padding: '8px 0' }}>
                      No deleted expenses match &ldquo;{expenseSearch}&rdquo;.
                    </p>
                  ) : (
                    <div>
                      {filteredDeletedExpenses.map((expense) => {
                        const payerName =
                          memberNameById.get(expense.paid_by) ?? 'Member';
                        const deletedByName = expense.deleted_by
                          ? memberNameById.get(expense.deleted_by) ?? 'Member'
                          : 'Member';
                        const deletedAtText = expense.deleted_at
                          ? formatLocalDateTime(expense.deleted_at)
                          : '';
                        const occurredText = formatLocalDateTime(
                          expense.occurred_at ?? expense.created_at,
                        );
                        const tags = expense.tags ?? [];

                        return (
                          <div key={expense.id} className="expense-row">
                            <div className="expense-row-top">
                              <span
                                className="expense-row-title"
                                style={{
                                  color: 'var(--text-muted)',
                                  textDecoration: 'line-through',
                                }}
                              >
                                {expense.title}
                              </span>
                              <span
                                className="expense-row-amount"
                                style={{
                                  color: 'var(--text-muted)',
                                  textDecoration: 'line-through',
                                  flexShrink: 0,
                                }}
                              >
                                {formatMoney(expense.amount_cents, group.currency)}
                              </span>
                            </div>

                            <div className="expense-row-meta">
                              <span>
                                {expense.paid_by === userId ? 'You' : payerName}{' '}
                                · {occurredText} · Deleted by{' '}
                                {expense.deleted_by === userId
                                  ? 'You'
                                  : deletedByName}
                                {deletedAtText ? ` (${deletedAtText})` : ''}
                              </span>
                              {tags.map((tag) => (
                                <span key={tag} className="expense-tag">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <h2
                    className="section-heading desktop-only"
                    style={{ marginBottom: 8 }}
                  >
                    Expenses
                  </h2>

                  {activeExpenses.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '20px 12px' }}>
                      <Receipt size={22} color="var(--text-muted)" />
                      <p className="muted" style={{ margin: '6px 0 0' }}>
                        No expenses yet. Tap &ldquo;Add Expense&rdquo; below.
                      </p>
                    </div>
                  ) : filteredExpenses.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '16px 12px' }}>
                      <p className="muted" style={{ margin: '0 0 8px' }}>
                        No expenses match the current filter.
                      </p>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{
                          minHeight: 30,
                          padding: '4px 12px',
                          fontSize: '0.78rem',
                        }}
                        onClick={() => {
                          setExpenseSearch('');
                          setSelectedTag('all');
                        }}
                      >
                        Reset Filter
                      </button>
                    </div>
                  ) : (
                    <div>
                      {filteredExpenses.map((expense) => {
                        const payerName =
                          memberNameById.get(expense.paid_by) ?? 'Member';
                        const canDelete =
                          expense.created_by === userId ||
                          group.created_by === userId;
                        const tags = expense.tags ?? [];

                        return (
                          <div key={expense.id} className="expense-row">
                            <div className="expense-row-top">
                              <span className="expense-row-title">
                                {expense.title}
                              </span>
                              <div className="expense-row-right">
                                <span className="expense-row-amount">
                                  {formatMoney(
                                    expense.amount_cents,
                                    group.currency,
                                  )}
                                </span>
                                {canDelete && (
                                  <button
                                    type="button"
                                    className="expense-delete-btn"
                                    aria-label={`Delete ${expense.title}`}
                                    disabled={deleteExpense.isPending}
                                    onClick={() => deleteExpense.mutate(expense.id)}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="expense-row-meta">
                              <span>
                                {expense.paid_by === userId ? 'You' : payerName}{' '}
                                ·{' '}
                                {formatLocalDateTime(
                                  expense.occurred_at ?? expense.created_at,
                                )}{' '}
                                · {expense.splits.length}{' '}
                                {expense.splits.length === 1
                                  ? 'person'
                                  : 'people'}
                              </span>
                              {tags.map((tag) => (
                                <span key={tag} className="expense-tag">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div
            className={`scroll-pane ${mobileTab !== 'balances' ? 'mobile-hide' : ''}`}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                            {transfer.toUserId === userId
                              ? 'You'
                              : transfer.toName}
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
                            onClick={() => setSettleTarget(transfer)}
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
                          <div className="muted" style={{ fontSize: '0.76rem' }}>
                            Paid{' '}
                            {formatMoney(
                              balance.totalPaidCents,
                              group.currency,
                            )}{' '}
                            · Share{' '}
                            {formatMoney(
                              balance.totalShareCents,
                              group.currency,
                            )}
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
        </div>
      </div>

      <div className="mobile-bottom-bar">
        <button
          type="button"
          className="btn btn-primary"
          style={{ width: '100%', minHeight: 42 }}
          onClick={() => setShowAddExpense(true)}
        >
          <Plus size={17} />
          Add Expense
        </button>
      </div>

      {showAddExpense && (
        <AddExpenseModal
          groupId={group.id}
          currency={group.currency || 'INR'}
          members={members}
          currentUserId={userId}
          existingTags={tagCounts.map((t) => t.tag)}
          onClose={() => setShowAddExpense(false)}
        />
      )}

      {settleTarget && (
        <SettleModal
          groupId={group.id}
          currency={group.currency || 'INR'}
          transfer={settleTarget}
          currentUserId={userId}
          onClose={() => setSettleTarget(null)}
        />
      )}

      {showMembers && (
        <MembersModal
          groupName={group.name}
          inviteCode={group.invite_code}
          members={members}
          currentUserId={userId}
          onClose={() => setShowMembers(false)}
        />
      )}
    </div>
  );
}
