import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { useCreateExpense } from '../hooks/useGroups';
import {
  localDateTimeToUtcIso,
  toLocalDateTimeInputValue,
} from '../lib/date';
import { formatMoney, parseMoneyToCents } from '../lib/split';
import type { SettlementTransfer } from '../types';
import { Loader } from './Loader';
import { Modal } from './Modal';

interface SettleModalProps {
  groupId: string;
  currency: string;
  transfer: SettlementTransfer;
  currentUserId: string;
  onClose: () => void;
}

export function SettleModal({
  groupId,
  currency,
  transfer,
  currentUserId,
  onClose,
}: SettleModalProps) {
  const createExpense = useCreateExpense(groupId);
  const fullAmountStr = (transfer.amountCents / 100).toFixed(2);

  const [mode, setMode] = useState<'full' | 'partial'>('full');
  const [amountInput, setAmountInput] = useState(fullAmountStr);
  const [paymentDateTime, setPaymentDateTime] = useState(() =>
    toLocalDateTimeInputValue(),
  );
  const [error, setError] = useState<string | null>(null);

  const parsedCents =
    mode === 'full' ? transfer.amountCents : parseMoneyToCents(amountInput);

  const remainingCents =
    parsedCents !== null
      ? Math.max(0, transfer.amountCents - parsedCents)
      : transfer.amountCents;

  const fromLabel =
    transfer.fromUserId === currentUserId
      ? `${transfer.fromName} (You)`
      : transfer.fromName;
  const toLabel =
    transfer.toUserId === currentUserId
      ? `${transfer.toName} (You)`
      : transfer.toName;

  function selectMode(nextMode: 'full' | 'partial') {
    setMode(nextMode);
    setError(null);
    if (nextMode === 'full') {
      setAmountInput(fullAmountStr);
    } else if (amountInput === fullAmountStr) {
      setAmountInput('');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!parsedCents) {
      setError('Enter a valid positive settlement amount.');
      return;
    }

    if (parsedCents > transfer.amountCents) {
      setError(
        `Amount cannot exceed ${formatMoney(transfer.amountCents, currency)}.`,
      );
      return;
    }

    const isFull = parsedCents === transfer.amountCents;
    const title = isFull
      ? `Settlement: ${transfer.fromName} to ${transfer.toName}`
      : `Partial settlement: ${transfer.fromName} to ${transfer.toName}`;

    const occurredAt = localDateTimeToUtcIso(paymentDateTime);
    const expenseDate = occurredAt.slice(0, 10);

    try {
      await createExpense.mutateAsync({
        title,
        amountCents: parsedCents,
        paidBy: transfer.fromUserId,
        expenseDate,
        occurredAt,
        splits: [{ user_id: transfer.toUserId, share_cents: parsedCents }],
        tags: ['Settlement'],
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to record settlement.',
      );
    }
  }

  return (
    <Modal
      title="Settle Balance"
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
            form="settle-form"
            className="btn btn-primary"
            disabled={createExpense.isPending || !parsedCents}
          >
            {createExpense.isPending ? (
              <>
                <Loader size="sm" inline />
                <span>Recording</span>
              </>
            ) : parsedCents ? (
              `Settle ${formatMoney(parsedCents, currency)}`
            ) : (
              'Record Payment'
            )}
          </button>
        </>
      }
    >
      {error && <div className="error-banner">{error}</div>}

      <div
        className="card"
        style={{
          marginBottom: 16,
          padding: '12px 14px',
          background: 'var(--surface-subtle)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontWeight: 700,
            fontSize: '0.96rem',
            flexWrap: 'wrap',
          }}
        >
          <span>{fromLabel}</span>
          <ArrowRight size={15} color="var(--text-muted)" />
          <span>{toLabel}</span>
        </div>
        <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
          Total owed:{' '}
          <strong style={{ color: 'var(--text)' }}>
            {formatMoney(transfer.amountCents, currency)}
          </strong>
        </div>
      </div>

      <form id="settle-form" onSubmit={handleSubmit}>
        <div className="field">
          <label>Settlement Type</label>
          <div className="auth-tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`auth-tab ${mode === 'full' ? 'active' : ''}`}
              onClick={() => selectMode('full')}
            >
              Full ({formatMoney(transfer.amountCents, currency)})
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === 'partial' ? 'active' : ''}`}
              onClick={() => selectMode('partial')}
            >
              Partial Amount
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="settle-amount">Amount Paid</label>
          <div className="amount-input-group">
            <span className="amount-currency-prefix">{currency}</span>
            <input
              id="settle-amount"
              className="input"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={mode === 'full' ? fullAmountStr : amountInput}
              readOnly={mode === 'full'}
              autoFocus={mode === 'partial'}
              onChange={(e) => {
                if (mode === 'full') setMode('partial');
                setAmountInput(e.target.value);
              }}
              required
            />
          </div>
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            {parsedCents === null
              ? 'Enter the amount paid.'
              : remainingCents === 0
                ? 'This will fully settle the balance.'
                : `Remaining balance after payment: ${formatMoney(remainingCents, currency)}`}
          </span>
        </div>

        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="settle-date">Payment Date &amp; Time</label>
          <input
            id="settle-date"
            className="input"
            type="datetime-local"
            value={paymentDateTime}
            onChange={(e) => setPaymentDateTime(e.target.value)}
            required
          />
        </div>
      </form>
    </Modal>
  );
}
