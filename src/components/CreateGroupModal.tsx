import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookUser, Pin, Search, Star, X } from 'lucide-react';
import {
  useCreateGroup,
  useFindUserByMobile,
  useToggleGroupPreference,
} from '../hooks/useGroups';
import {
  normalizeContactMobile,
  parseExactTenDigitMobile,
} from '../lib/phone';
import type { MemberLookupResult } from '../types';
import { Loader } from './Loader';
import { Modal } from './Modal';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'];

interface ContactAddressEntry {
  tel?: string[];
  name?: string[];
}

interface NavigatorWithContacts extends Navigator {
  contacts?: {
    select: (
      properties: Array<'name' | 'tel'>,
      options?: { multiple?: boolean },
    ) => Promise<ContactAddressEntry[]>;
  };
}

interface CreateGroupModalProps {
  userId: string;
  onClose: () => void;
}

export function CreateGroupModal({ userId, onClose }: CreateGroupModalProps) {
  const navigate = useNavigate();
  const createGroup = useCreateGroup(userId);
  const togglePref = useToggleGroupPreference(userId);
  const findMember = useFindUserByMobile();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [pinOnCreate, setPinOnCreate] = useState(false);
  const [favoriteOnCreate, setFavoriteOnCreate] = useState(false);

  const [mobileQuery, setMobileQuery] = useState('');
  const [lookupStatus, setLookupStatus] = useState<string | null>(null);
  const [selectedMembers, setSelectedMembers] = useState<MemberLookupResult[]>(
    [],
  );

  const [error, setError] = useState<string | null>(null);

  const canPickContacts =
    typeof navigator !== 'undefined' &&
    'contacts' in navigator &&
    typeof (navigator as NavigatorWithContacts).contacts?.select === 'function';

  async function lookupExactNumber(digits: string) {
    setLookupStatus(null);
    const valid = parseExactTenDigitMobile(digits);
    if (!valid) {
      setLookupStatus('Enter an exact 10-digit mobile number to search.');
      return;
    }

    try {
      const found = await findMember.mutateAsync(valid);
      if (!found) {
        setLookupStatus('No registered user found for that mobile number.');
        return;
      }

      if (found.id === userId) {
        setLookupStatus('You are automatically added as the group owner.');
        return;
      }

      if (selectedMembers.some((m) => m.id === found.id)) {
        setLookupStatus(`${found.name} is already added.`);
        return;
      }

      setSelectedMembers((prev) => [...prev, found]);
      setMobileQuery('');
      setLookupStatus(`Added ${found.name}.`);
    } catch (err) {
      setLookupStatus(
        err instanceof Error ? err.message : 'Unable to look up mobile number.',
      );
    }
  }

  async function handlePickContact() {
    setLookupStatus(null);
    const contactsApi = (navigator as NavigatorWithContacts).contacts;
    if (!contactsApi) return;

    try {
      const picked = await contactsApi.select(['name', 'tel'], {
        multiple: false,
      });
      const first = picked[0];
      const rawTel = first?.tel?.[0];
      if (!rawTel) {
        setLookupStatus('No phone number found on selected contact.');
        return;
      }

      const normalized = normalizeContactMobile(rawTel);
      if (!normalized) {
        setLookupStatus(
          'Selected contact does not have a valid 10-digit mobile number.',
        );
        return;
      }

      setMobileQuery(normalized);
      await lookupExactNumber(normalized);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setLookupStatus('Could not access device contacts.');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please enter a trip name.');
      return;
    }

    try {
      const group = await createGroup.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        currency,
        memberIds: selectedMembers.map((m) => m.id),
      });

      const tasks: Promise<unknown>[] = [];
      if (pinOnCreate) {
        tasks.push(
          togglePref.mutateAsync({
            groupId: group.id,
            field: 'is_pinned',
            value: true,
          }),
        );
      }
      if (favoriteOnCreate) {
        tasks.push(
          togglePref.mutateAsync({
            groupId: group.id,
            field: 'is_favorite',
            value: true,
          }),
        );
      }
      if (tasks.length > 0) {
        await Promise.all(tasks);
      }

      onClose();
      navigate(`/groups/${group.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create group.',
      );
    }
  }

  return (
    <Modal
      title="New Trip Group"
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
            form="create-group-form"
            className="btn btn-primary"
            disabled={createGroup.isPending}
          >
            {createGroup.isPending ? (
              <>
                <Loader size="sm" inline />
                <span>Creating</span>
              </>
            ) : (
              'Create Group'
            )}
          </button>
        </>
      }
    >
      {error && <div className="error-banner">{error}</div>}

      <form id="create-group-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="group-name">Trip Name</label>
          <input
            id="group-name"
            className="input"
            type="text"
            placeholder="e.g. Goa Weekend, Lisbon 2026"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />
        </div>

        <div className="field">
          <label htmlFor="group-currency">Currency</label>
          <select
            id="group-currency"
            className="select"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="group-desc">Description (optional)</label>
          <input
            id="group-desc"
            className="input"
            type="text"
            placeholder="Flights, hotel, meals, and local transport"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="group-member-mobile">
            Add Member by Mobile <span className="muted">(optional)</span>
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="group-member-mobile"
              className="input"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="Exact 10-digit mobile"
              value={mobileQuery}
              onChange={(e) => {
                setMobileQuery(e.target.value.replace(/\D/g, '').slice(0, 10));
                if (lookupStatus) setLookupStatus(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (mobileQuery.length === 10) {
                    lookupExactNumber(mobileQuery);
                  }
                }
              }}
            />
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flexShrink: 0, padding: '0 12px' }}
              disabled={mobileQuery.length !== 10 || findMember.isPending}
              onClick={() => lookupExactNumber(mobileQuery)}
            >
              {findMember.isPending ? (
                <Loader size="sm" inline />
              ) : (
                <Search size={14} />
              )}
              <span>Find</span>
            </button>
            {canPickContacts && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ flexShrink: 0, padding: '0 10px' }}
                title="Select from contacts"
                aria-label="Select from contacts"
                onClick={handlePickContact}
              >
                <BookUser size={15} />
              </button>
            )}
          </div>

          <span className="muted" style={{ fontSize: '0.76rem' }}>
            {lookupStatus ||
              'Enter a full 10-digit mobile number to look up an existing user.'}
          </span>

          {selectedMembers.length > 0 && (
            <div className="tag-grid" style={{ marginTop: 6 }}>
              {selectedMembers.map((member) => (
                <span key={member.id} className="badge" style={{ gap: 6 }}>
                  <span>{member.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${member.name}`}
                    onClick={() =>
                      setSelectedMembers((prev) =>
                        prev.filter((m) => m.id !== member.id),
                      )
                    }
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      display: 'inline-flex',
                      cursor: 'pointer',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="field" style={{ marginBottom: 0 }}>
          <label>Quick Options</label>
          <div className="tag-grid">
            <button
              type="button"
              className={`filter-chip ${pinOnCreate ? 'active' : ''}`}
              onClick={() => setPinOnCreate((v) => !v)}
            >
              <Pin size={12} />
              Pin to top
            </button>
            <button
              type="button"
              className={`filter-chip ${favoriteOnCreate ? 'active' : ''}`}
              onClick={() => setFavoriteOnCreate((v) => !v)}
            >
              <Star size={12} />
              Add to Favorites
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
