import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';
import { useCreateExpense } from '../hooks/useGroups';
import {
  localDateTimeToUtcIso,
  toLocalDateTimeInputValue,
} from '../lib/date';
import { formatMoney, parseMoneyToCents, splitEqually } from '../lib/split';
import type { GroupMember } from '../types';
import { Loader } from './Loader';
import { Modal } from './Modal';

const PRESET_TAGS = ['Food', 'Travel', 'Stay', 'Activities', 'Shopping', 'Other'];

interface AddExpenseModalProps {
  groupId: string;
  currency?: string;
  members: GroupMember[];
  currentUserId: string;
  existingTags?: string[];
  onClose: () => void;
}

export function AddExpenseModal({
  groupId,
  currency = 'INR',
  members,
  currentUserId,
  existingTags = [],
  onClose,
}: AddExpenseModalProps) {
  const createExpense = useCreateExpense(groupId);

  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paidBy, setPaidBy] = useState(currentUserId);
  const [expenseDateTime, setExpenseDateTime] = useState(() =>
    toLocalDateTimeInputValue(),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    members.map((m) => m.user_id),
  );
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const availableTags = useMemo(() => {
    const seen = new Map<string, string>();
    for (const tag of [...PRESET_TAGS, ...existingTags, ...selectedTags]) {
      const cleaned = tag.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, cleaned);
      }
    }
    return Array.from(seen.values());
  }, [existingTags, selectedTags]);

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

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.some((t) => t.toLowerCase() === tag.toLowerCase())
        ? prev.filter((t) => t.toLowerCase() !== tag.toLowerCase())
        : [...prev, tag],
    );
  }

  function addCustomTag() {
    const cleaned = customTagInput.trim();
    if (!cleaned) return;
    setSelectedTags((prev) =>
      prev.some((t) => t.toLowerCase() === cleaned.toLowerCase())
        ? prev
        : [...prev, cleaned],
    );
    setCustomTagInput('');
  }

  function handleCustomTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addCustomTag();
    }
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

    const pendingTag = customTagInput.trim();
    const finalTags = pendingTag
      ? Array.from(new Set([...selectedTags, pendingTag]))
      : selectedTags;

    const splits = splitEqually(parsedCents, selectedIds);
    const occurredAt = localDateTimeToUtcIso(expenseDateTime);
    const expenseDate = occurredAt.slice(0, 10);

    try {
      await createExpense.mutateAsync({
        title: trimmedTitle,
        amountCents: parsedCents,
        paidBy,
        expenseDate,
        occurredAt,
        splits,
        tags: finalTags,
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
            {createExpense.isPending ? (
              <>
                <Loader size="sm" inline />
                <span>Saving</span>
              </>
            ) : (
              'Save Expense'
            )}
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
            <label htmlFor="exp-amount">Amount</label>
            <div className="amount-input-group">
              <span className="amount-currency-prefix">{currency}</span>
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
          </div>

          <div className="field">
            <label htmlFor="exp-date">Date &amp; Time</label>
            <input
              id="exp-date"
              className="input"
              type="datetime-local"
              value={expenseDateTime}
              onChange={(e) => setExpenseDateTime(e.target.value)}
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

        <div className="field">
          <label>Tags (optional)</label>
          <div className="tag-grid">
            {availableTags.map((tag) => {
              const active = selectedTags.some(
                (t) => t.toLowerCase() === tag.toLowerCase(),
              );
              return (
                <button
                  key={tag}
                  type="button"
                  className={`filter-chip ${active ? 'active' : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <div className="tag-custom-row">
            <input
              className="input"
              type="text"
              placeholder="Add custom tag..."
              value={customTagInput}
              onChange={(e) => setCustomTagInput(e.target.value)}
              onKeyDown={handleCustomTagKeyDown}
              style={{ minHeight: 36, padding: '6px 10px', fontSize: '0.86rem' }}
            />
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 36, padding: '6px 12px', fontSize: '0.82rem' }}
              onClick={addCustomTag}
              disabled={!customTagInput.trim()}
            >
              <Plus size={14} />
              Add
            </button>
          </div>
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
