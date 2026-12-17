import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pin, Star } from 'lucide-react';
import { useCreateGroup, useToggleGroupPreference } from '../hooks/useGroups';
import { Modal } from './Modal';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'];

interface CreateGroupModalProps {
  userId: string;
  onClose: () => void;
}

export function CreateGroupModal({ userId, onClose }: CreateGroupModalProps) {
  const navigate = useNavigate();
  const createGroup = useCreateGroup(userId);
  const togglePref = useToggleGroupPreference(userId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [pinOnCreate, setPinOnCreate] = useState(false);
  const [favoriteOnCreate, setFavoriteOnCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
            {createGroup.isPending ? 'Creating...' : 'Create Group'}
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
