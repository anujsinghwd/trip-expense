import { useMemo, useState, type FormEvent } from 'react';
import { useCreateExpense } from '../hooks/useGroups';
import { formatMoney, parseMoneyToCents, splitEqually } from '../lib/split';
import type { GroupMember } from '../types';
import { Modal } from './Modal';

interface AddExpenseModalProps {
  groupId: string;
  currency: string;
  members: GroupMember[];
  currentUserId: string;
  onClose: () => void;
}

export function AddExpenseModal({
  groupId,
  currency,
  members,
  currentUserId,
  onClose,
}: AddExpenseModalProps) {
  const createExpense = useCreateExpense(groupId);

  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paidBy, setPaidBy] = useState(currentUserId);
  const [expenseDate, setExpenseDate] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    members.map((m) => m.user_id),
  );
  const [error, setError] = useState<string | null>(null);

  const parsedCents = parseMoneyToCents(amountInput);

  const previewSplits = useMemo(() => {
    if (!parsedCents || selectedIds.length === 0) return new Map<string, number>();
    const shares = splitEqually(parsedCents, selectedIds);
    return new Map(shares.map((s) => [s.user_id, s.share_cents]));
  }, [parsedCents, selectedIds]);

  function toggleMember(userId: string) {
    setSelectedIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please enter a description for the expense.');
      return;
    }

    if (!parsedCents) {
      setError('Please enter a valid positive amount (up to 2 decimals).');
      return;
    }

    if (selectedIds.length === 0) {
      setError('Select at least one person to split this expense with.');
      return;
    }

    const splits = splitEqually(parsedCents, selectedIds);

    try {
      await createExpense.mutateAsync({
        title: trimmedTitle,
        amountCents: parsedCents,
        paidBy,
        expenseDate,
        splits,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    }
  }

  return (
    <Modal
      title="Add Expense"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="add-expense-form"
            className="btn btn-primary"
            disabled={createExpense.isPending}
          >
            {createExpense.isPending ? 'Saving...' : 'Save Expense'}
          </button>
        </>
      }
    >
      {error && <div className="error-banner">{error}</div>}

      <form id="add-expense-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="exp-title">Description</label>
          <input
            id="exp-title"
            className="input"
            type="text"
            placeholder="e.g. Hotel, Dinner, Airport Taxi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="exp-amount">Amount ({currency})</label>
            <input
              id="exp-amount"
              className="input"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="exp-date">Date</label>
            <input
              id="exp-date"
              className="input"
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="exp-payer">Paid by</label>
          <select
            id="exp-payer"
            className="select"
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
          >
            {members.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.profile.name}
                {member.user_id === currentUserId ? ' (You)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="field" style={{ marginBottom: 0 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <label>Split equally between</label>
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '0.8rem', padding: '2px 6px' }}
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === members.length
                    ? []
                    : members.map((m) => m.user_id),
                )
              }
            >
              {selectedIds.length === members.length
                ? 'Clear all'
                : 'Select all'}
            </button>
          </div>

          <div className="checkbox-list">
            {members.map((member) => {
              const checked = selectedIds.includes(member.user_id);
              const share = previewSplits.get(member.user_id);
              return (
                <label key={member.user_id} className="checkbox-row">
                  <span className="checkbox-left">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMember(member.user_id)}
                    />
                    <span>
                      {member.profile.name}
                      {member.user_id === currentUserId ? ' (You)' : ''}
                    </span>
                  </span>
                  <span className="muted">
                    {checked && share !== undefined
                      ? formatMoney(share, currency)
                      : '—'}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </form>
    </Modal>
  );
}
