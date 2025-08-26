import React, { useEffect, useState } from 'react';
import AdminLayout from '@/components/AdminLayout';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

interface WithdrawalItem {
  id: number;
  userId: number;
  username?: string;
  email?: string;
  amount: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  requestDetails?: {
    snapshotAt?: string;
    finalAmount?: number;
    videos?: Array<{
      publishedVideoId: number;
      platform: string;
      views: number;
      likes: number;
      comments: number;
      engagement: number;
      flagged: boolean;
      decision?: 'approved'|'rejected';
    }>;
  };
}

export default function Withdrawals() {
  const [items, setItems] = useState<WithdrawalItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState<number | null>(null);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/withdrawals?status=pending', { credentials: 'include' });
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      toast({ title: 'Erreur', description: 'Impossible de charger les retraits' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const approve = async (id: number) => {
    setSubmitting(id);
    try {
      const res = await fetch(`/api/admin/withdrawals/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Approve failed');
      toast({ title: 'Approuvé', description: `Retrait confirmé. Transfert: ${data.transferId}` });
      await load();
    } catch (e: any) {
      toast({ title: 'Erreur', description: e?.message || 'Echec approbation' });
    } finally {
      setSubmitting(null);
    }
  };

  const reject = async (id: number) => {
    setSubmitting(id);
    try {
      const res = await fetch(`/api/admin/withdrawals/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Reject failed');
      toast({ title: 'Rejeté', description: `Retrait ${id} rejeté` });
      await load();
    } catch (e: any) {
      toast({ title: 'Erreur', description: e?.message || 'Echec rejet' });
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <AdminLayout title="Retraits">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Demandes de retrait (en attente)</h2>
          <Button variant="secondary" onClick={load} disabled={loading}>{loading ? 'Chargement...' : 'Rafraîchir'}</Button>
        </div>
        <div className="overflow-x-auto rounded-md border border-gray-700">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-800">
              <tr>
                <th className="px-4 py-2 text-left">ID</th>
                <th className="px-4 py-2 text-left">Utilisateur</th>
                <th className="px-4 py-2 text-left">Montant demandé</th>
                <th className="px-4 py-2 text-left">Snapshot</th>
                <th className="px-4 py-2 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-center text-gray-400" colSpan={5}>Aucune demande en attente</td>
                </tr>
              )}
              {items.map((it) => (
                <tr key={it.id} className="border-t border-gray-800 align-top">
                  <td className="px-4 py-2">{it.id}</td>
                  <td className="px-4 py-2">
                    <div className="flex flex-col">
                      <span className="font-medium">{it.username || it.userId}</span>
                      <span className="text-gray-400 text-xs">{it.email}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2">${it.amount.toFixed(2)}</td>
                  <td className="px-4 py-2">
                    <div className="space-y-2">
                      <div className="text-xs text-gray-400">Snapshot: {it.requestDetails?.snapshotAt || '-'}</div>
                      <div className="max-h-64 overflow-auto border border-gray-800 rounded p-2">
                        <table className="w-full text-xs">
                          <thead>
                            <tr>
                              <th className="text-left">Vidéo</th>
                              <th className="text-left">Plateforme</th>
                              <th className="text-left">Vues</th>
                              <th className="text-left">Likes</th>
                              <th className="text-left">Comms</th>
                              <th className="text-left">Eng%</th>
                              <th className="text-left">Flag</th>
                              <th className="text-left">Décision</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(it.requestDetails?.videos || []).map((v) => (
                              <tr key={`${it.id}-${v.publishedVideoId}`} className="border-t border-gray-800">
                                <td>#{v.publishedVideoId}</td>
                                <td>{v.platform}</td>
                                <td>{v.views}</td>
                                <td>{v.likes}</td>
                                <td>{v.comments}</td>
                                <td>{v.engagement?.toFixed?.(2) ?? v.engagement}</td>
                                <td className={v.flagged ? 'text-yellow-400' : 'text-green-400'}>{v.flagged ? 'oui' : 'non'}</td>
                                <td>{v.decision || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2 space-x-2 whitespace-nowrap">
                    <Button size="sm" variant="outline" disabled={submitting === it.id} onClick={() => approve(it.id)}>
                      {submitting === it.id ? '...' : 'Approuver'}
                    </Button>
                    <Button size="sm" variant="destructive" disabled={submitting === it.id} onClick={() => reject(it.id)}>
                      {submitting === it.id ? '...' : 'Rejeter'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
} 