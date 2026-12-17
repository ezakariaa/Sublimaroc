import { useState } from 'react';
import { Alert, Badge, ButtonGroup, Button, Card, Form, Table } from 'react-bootstrap';
import Loading from '../../components/Loading';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/hooks';
import { formatDate } from '../../lib/format';
import type { UserProfile, UserRole } from '../../lib/types';
import { useAuth } from '../../context/AuthContext';

const PROVIDERS: Record<string, string> = { password: 'E-mail', 'google.com': 'Google', demo: 'Démo' };

export default function AdminUsers() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch<UserProfile[]>('/users');
  const [filter, setFilter] = useState<UserRole | ''>('');
  const [search, setSearch] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const changeRole = async (u: UserProfile, role: UserRole) => {
    const verb = role === 'admin' ? 'donner le rôle administrateur à' : 'retirer le rôle administrateur de';
    if (!confirm(`Voulez-vous ${verb} ${u.email} ?`)) return;
    setActionError(null);
    try {
      await api.patch(`/users/${encodeURIComponent(u.email)}/role`, { role });
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  const list = (data ?? [])
    .filter((u) => !filter || u.role === filter)
    .filter((u) => [u.email, u.displayName, u.phone].join(' ').toLowerCase().includes(search.toLowerCase()));

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <h1 className="h3 fw-bold mb-0">Utilisateurs</h1>
        <Form.Control size="sm" style={{ maxWidth: 260 }} placeholder="E-mail, nom, téléphone…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <ButtonGroup size="sm" className="mb-3">
        {([['', 'Tous'], ['user', 'Clients'], ['admin', 'Administrateurs']] as const).map(([v, label]) => (
          <Button key={v} variant={filter === v ? 'secondary' : 'outline-secondary'} onClick={() => setFilter(v)}>
            {label}
          </Button>
        ))}
      </ButtonGroup>
      {(error || actionError) && <Alert variant="danger">{error ?? actionError}</Alert>}
      <Card className="stat-card">
        {loading ? (
          <Loading />
        ) : (
          <Table hover responsive className="mb-0 align-middle small">
            <thead className="table-light">
              <tr>
                <th>Utilisateur</th>
                <th>Téléphone</th>
                <th>Connexion</th>
                <th>Inscrit le</th>
                <th>Dernière visite</th>
                <th>Rôle</th>
              </tr>
            </thead>
            <tbody>
              {list.map((u) => {
                const isMe = u.email === user?.email?.toLowerCase();
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="fw-semibold">{u.displayName || '—'}</div>
                      <div className="text-muted">{u.email}</div>
                    </td>
                    <td>{u.phone || '—'}</td>
                    <td>{PROVIDERS[u.provider ?? ''] ?? u.provider ?? '—'}</td>
                    <td>{formatDate(u.createdAt)}</td>
                    <td>{formatDate(u.lastSeenAt, true)}</td>
                    <td>
                      <Form.Select
                        size="sm"
                        style={{ width: 150 }}
                        value={u.role}
                        disabled={isMe}
                        title={isMe ? 'Vous ne pouvez pas modifier votre propre rôle' : undefined}
                        onChange={(e) => changeRole(u, e.target.value as UserRole)}
                      >
                        <option value="user">Client</option>
                        <option value="admin">Administrateur</option>
                      </Form.Select>
                      {isMe && <Badge bg="light" text="dark" className="mt-1">vous</Badge>}
                    </td>
                  </tr>
                );
              })}
              {list.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-4">
                    Aucun utilisateur.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
