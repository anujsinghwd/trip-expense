import { useMemo, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Copy,
  Pin,
  Plus,
  Search,
  Star,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { CreateGroupModal } from '../components/CreateGroupModal';
import { JoinGroupModal } from '../components/JoinGroupModal';
import { Loader } from '../components/Loader';
import { useGroups, useToggleGroupPreference } from '../hooks/useGroups';
import { formatMoney } from '../lib/split';

interface GroupsPageProps {
  userId: string;
  displayName: string;
}

type GroupFilter =
  | 'all'
  | 'pinned'
  | 'favorites'
  | 'owe'
  | 'owed'
  | 'settled'
  | 'owner';
type GroupSort = 'newest' | 'spend' | 'name';

export function GroupsPage({ userId, displayName }: GroupsPageProps) {
  const { data: groups, isLoading, error } = useGroups(userId);
  const togglePref = useToggleGroupPreference(userId);

  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<GroupFilter>('all');
  const [sort, setSort] = useState<GroupSort>('newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const list = groups ?? [];
    return {
      all: list.length,
      pinned: list.filter((g) => g.isPinned).length,
      favorites: list.filter((g) => g.isFavorite).length,
      owe: list.filter((g) => g.myNetCents < 0).length,
      owed: list.filter((g) => g.myNetCents > 0).length,
      settled: list.filter((g) => g.myNetCents === 0).length,
      owner: list.filter((g) => g.created_by === userId).length,
    };
  }, [groups, userId]);

  const filteredGroups = useMemo(() => {
    if (!groups) return [];
    const term = search.trim().toLowerCase();

    const filtered = groups.filter((g) => {
      if (filter === 'pinned' && !g.isPinned) return false;
      if (filter === 'favorites' && !g.isFavorite) return false;
      if (filter === 'owe' && g.myNetCents >= 0) return false;
      if (filter === 'owed' && g.myNetCents <= 0) return false;
      if (filter === 'settled' && g.myNetCents !== 0) return false;
      if (filter === 'owner' && g.created_by !== userId) return false;

      if (!term) return true;
      return (
        g.name.toLowerCase().includes(term) ||
        g.invite_code.toLowerCase().includes(term) ||
        g.currency.toLowerCase().includes(term) ||
        (g.description?.toLowerCase().includes(term) ?? false)
      );
    });

    return [...filtered].sort((a, b) => {
      if (a.isPinned !== b.isPinned) {
        return a.isPinned ? -1 : 1;
      }
      if (sort === 'spend') {
        return b.totalSpentCents - a.totalSpentCents;
      }
      if (sort === 'name') {
        return a.name.localeCompare(b.name);
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }, [groups, search, filter, sort, userId]);

  const hasActiveFilter = search.trim().length > 0 || filter !== 'all';

  async function handleCopyInvite(
    event: MouseEvent,
    groupId: string,
    inviteCode: string,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const url = `${window.location.origin}/join/${inviteCode}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(groupId);
    setTimeout(() => {
      setCopiedId((prev) => (prev === groupId ? null : prev));
    }, 1800);
  }

  function handleToggle(
    event: MouseEvent,
    groupId: string,
    field: 'is_pinned' | 'is_favorite',
    nextValue: boolean,
  ) {
    event.preventDefault();
    event.stopPropagation();
    togglePref.mutate({ groupId, field, value: nextValue });
  }

  const filterChips: Array<{ id: GroupFilter; label: string; count: number }> =
    [
      { id: 'all', label: 'All', count: counts.all },
      { id: 'pinned', label: 'Pinned', count: counts.pinned },
      { id: 'favorites', label: 'Favorites', count: counts.favorites },
      { id: 'owe', label: 'You owe', count: counts.owe },
      { id: 'owed', label: 'Owed to you', count: counts.owed },
      { id: 'settled', label: 'Settled', count: counts.settled },
      { id: 'owner', label: 'Created by me', count: counts.owner },
    ];

  return (
    <div className="group-detail-shell">
      <div className="page-scroll">
        <div className="container">
          <div className="trip-header" style={{ marginBottom: 12 }}>
            <div>
              <h1
                style={{
                  margin: 0,
                  fontSize: '1.25rem',
                  letterSpacing: '-0.02em',
                }}
              >
                Your Trips
              </h1>
              <p
                className="muted"
                style={{ margin: '1px 0 0', fontSize: '0.8rem' }}
              >
                {groups && groups.length > 0
                  ? `${groups.length} ${groups.length === 1 ? 'group' : 'groups'} · ${displayName}`
                  : `Welcome, ${displayName}`}
              </p>
            </div>

            <div className="trip-actions desktop-only">
              <button
                type="button"
                className="btn btn-secondary"
                style={{
                  minHeight: 36,
                  padding: '6px 12px',
                  fontSize: '0.84rem',
                }}
                onClick={() => setShowJoin(true)}
              >
                <Ticket size={15} />
                Join Trip
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{
                  minHeight: 36,
                  padding: '6px 12px',
                  fontSize: '0.84rem',
                }}
                onClick={() => setShowCreate(true)}
              >
                <Plus size={15} />
                New Group
              </button>
            </div>
          </div>

          {groups && groups.length > 0 && (
            <div className="toolbar-compact">
              <div className="toolbar-search-row">
                <div className="search-box">
                  <Search size={14} className="search-icon" />
                  <input
                    className="search-input"
                    type="text"
                    aria-label="Search trip groups"
                    placeholder="Search name, code, currency..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      aria-label="Clear search"
                      onClick={() => setSearch('')}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <select
                  className="sort-select"
                  aria-label="Sort trips"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as GroupSort)}
                >
                  <option value="newest">Newest</option>
                  <option value="spend">Highest Spend</option>
                  <option value="name">Name A–Z</option>
                </select>
              </div>

              <div
                className="filter-row"
                role="tablist"
                aria-label="Group filters"
              >
                {filterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === chip.id}
                    className={`filter-chip ${filter === chip.id ? 'active' : ''}`}
                    onClick={() => setFilter(chip.id)}
                  >
                    <span>{chip.label}</span>
                    <span className="filter-chip-count">{chip.count}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isLoading && <Loader />}
          {error && (
            <div className="error-banner">
              Failed to load groups:{' '}
              {error instanceof Error ? error.message : 'Unknown error'}
            </div>
          )}

          {!isLoading && !error && groups && groups.length === 0 && (
            <div
              className="card"
              style={{ textAlign: 'center', padding: '40px 20px' }}
            >
              <Users size={28} color="var(--text-muted)" />
              <h3 style={{ margin: '12px 0 4px', fontSize: '1.05rem' }}>
                No trip groups yet
              </h3>
              <p className="muted" style={{ margin: '0 0 18px' }}>
                Create a trip group to log expenses or join one with an invite
                code.
              </p>
              <div
                className="desktop-only"
                style={{ gap: 10, justifyContent: 'center' }}
              >
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowJoin(true)}
                >
                  Join Trip
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowCreate(true)}
                >
                  New Group
                </button>
              </div>
            </div>
          )}

          {filteredGroups.length > 0 && (
            <div className="group-grid">
              {filteredGroups.map((group) => {
                const netBadgeClass =
                  group.myNetCents > 0
                    ? 'badge badge-positive'
                    : group.myNetCents < 0
                      ? 'badge badge-negative'
                      : 'badge';

                const netLabel =
                  group.myNetCents > 0
                    ? `Owed +${formatMoney(group.myNetCents, group.currency)}`
                    : group.myNetCents < 0
                      ? `You owe ${formatMoney(-group.myNetCents, group.currency)}`
                      : 'Settled';

                return (
                  <Link
                    key={group.id}
                    to={`/groups/${group.id}`}
                    className={`card card-interactive trip-card ${group.isPinned ? 'trip-card-pinned' : ''} ${group.isFavorite ? 'trip-card-favorite' : ''}`}
                  >
                    <div className="trip-card-top">
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <h3
                            style={{
                              margin: 0,
                              fontSize: '0.98rem',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {group.name}
                          </h3>
                          <span className="badge">{group.currency}</span>
                        </div>

                        <div className="trip-card-meta">
                          <span>
                            {group.memberCount}{' '}
                            {group.memberCount === 1 ? 'member' : 'members'}
                          </span>
                          <span>·</span>
                          <span>
                            {group.expenseCount}{' '}
                            {group.expenseCount === 1 ? 'expense' : 'expenses'}
                          </span>
                          <span>·</span>
                          <button
                            type="button"
                            className="copy-chip"
                            onClick={(e) =>
                              handleCopyInvite(e, group.id, group.invite_code)
                            }
                            title="Copy invite link"
                          >
                            {copiedId === group.id ? (
                              <Check size={11} />
                            ) : (
                              <Copy size={11} />
                            )}
                            {copiedId === group.id
                              ? 'Copied'
                              : group.invite_code}
                          </button>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 2,
                          flexShrink: 0,
                        }}
                      >
                        <button
                          type="button"
                          className={`icon-toggle-btn ${group.isPinned ? 'active' : ''}`}
                          aria-label={group.isPinned ? 'Unpin trip' : 'Pin trip'}
                          aria-pressed={group.isPinned}
                          title={group.isPinned ? 'Unpin trip' : 'Pin to top'}
                          onClick={(e) =>
                            handleToggle(
                              e,
                              group.id,
                              'is_pinned',
                              !group.isPinned,
                            )
                          }
                        >
                          <Pin
                            size={14}
                            fill={group.isPinned ? 'currentColor' : 'none'}
                          />
                        </button>
                        <button
                          type="button"
                          className={`icon-toggle-btn ${group.isFavorite ? 'active' : ''}`}
                          aria-label={
                            group.isFavorite
                              ? 'Remove from favorites'
                              : 'Add to favorites'
                          }
                          aria-pressed={group.isFavorite}
                          title={
                            group.isFavorite
                              ? 'Remove from favorites'
                              : 'Add to favorites'
                          }
                          onClick={(e) =>
                            handleToggle(
                              e,
                              group.id,
                              'is_favorite',
                              !group.isFavorite,
                            )
                          }
                        >
                          <Star
                            size={14}
                            fill={group.isFavorite ? 'currentColor' : 'none'}
                          />
                        </button>
                        <ArrowRight
                          size={15}
                          color="var(--text-muted)"
                          style={{ marginLeft: 2 }}
                        />
                      </div>
                    </div>

                    <div className="trip-card-footer">
                      <div>
                        <div className="stat-label" style={{ marginBottom: 0 }}>
                          Total Spend
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                          {formatMoney(group.totalSpentCents, group.currency)}
                        </div>
                      </div>

                      <span className={netBadgeClass}>{netLabel}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {groups &&
            groups.length > 0 &&
            filteredGroups.length === 0 &&
            hasActiveFilter && (
              <div
                className="card"
                style={{ textAlign: 'center', padding: '24px 16px' }}
              >
                <p className="muted" style={{ margin: '0 0 12px' }}>
                  No trips match the current search or filter.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{
                    minHeight: 34,
                    padding: '4px 12px',
                    fontSize: '0.82rem',
                  }}
                  onClick={() => {
                    setSearch('');
                    setFilter('all');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            )}
        </div>
      </div>

      <div className="mobile-bottom-bar">
        <div className="mobile-bottom-actions">
          <button
            type="button"
            className="btn btn-secondary"
            style={{ minHeight: 44 }}
            onClick={() => setShowJoin(true)}
          >
            <Ticket size={16} />
            Join Trip
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ minHeight: 44 }}
            onClick={() => setShowCreate(true)}
          >
            <Plus size={16} />
            New Group
          </button>
        </div>
      </div>

      {showCreate && (
        <CreateGroupModal
          userId={userId}
          onClose={() => setShowCreate(false)}
        />
      )}

      {showJoin && (
        <JoinGroupModal userId={userId} onClose={() => setShowJoin(false)} />
      )}
    </div>
  );
}
