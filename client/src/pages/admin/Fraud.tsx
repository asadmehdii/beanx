import React, { useEffect, useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface FraudCase {
  id: number;
  userId: number;
  publishedVideoId: number;
  type: string;
  severity: string;
  status: string;
  details?: any;
  createdAt: string;
  username?: string;
  videoTitle?: string;
}

export default function Fraud() {
  const [cases, setCases] = useState<FraudCase[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/fraud", { credentials: "include" });
      const data = await res.json();
      const suspicious = (Array.isArray(data) ? data : []).filter((c: FraudCase) => c.status === 'suspicious');
      setCases(suspicious);
    } catch (e) {
      toast({ title: "Erreur", description: "Impossible de charger les vidéos à vérifier" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const updateStatus = async (id: number, status: 'approved' | 'rejected') => {
    try {
      const res = await fetch(`/api/admin/fraud/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status })
      });
      if (!res.ok) throw new Error('update failed');
      toast({ title: "Succès", description: `Statut mis à jour: ${status}` });
      await load();
    } catch (e) {
      toast({ title: "Erreur", description: "Impossible de mettre à jour le statut" });
    }
  };

  return (
    <AdminLayout title="Vidéos à vérifier">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Vidéos flaggées</h2>
          <Button variant="secondary" onClick={load} disabled={loading}>
            {loading ? 'Chargement...' : 'Rafraîchir'}
          </Button>
        </div>
        <div className="overflow-x-auto rounded-md border border-gray-700">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-800">
              <tr>
                <th className="px-4 py-2 text-left">Vidéo</th>
                <th className="px-4 py-2 text-left">Créateur</th>
                <th className="px-4 py-2 text-left">Plateforme</th>
                <th className="px-4 py-2 text-left">Vues</th>
                <th className="px-4 py-2 text-left">Likes</th>
                <th className="px-4 py-2 text-left">Commentaires</th>
                <th className="px-4 py-2 text-left">Engagement %</th>
                <th className="px-4 py-2 text-left">Règle</th>
                <th className="px-4 py-2 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {cases.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-center text-gray-400" colSpan={9}>
                    Aucune vidéo à vérifier
                  </td>
                </tr>
              )}
              {cases.map((c) => {
                const d = c.details || {};
                return (
                  <tr key={c.id} className="border-t border-gray-800">
                    <td className="px-4 py-2">{c.videoTitle || c.publishedVideoId}</td>
                    <td className="px-4 py-2">{c.username || c.userId}</td>
                    <td className="px-4 py-2">{d.platform || '-'}</td>
                    <td className="px-4 py-2">{d.views ?? '-'}</td>
                    <td className="px-4 py-2">{d.likes ?? '-'}</td>
                    <td className="px-4 py-2">{d.comments ?? '-'}</td>
                    <td className="px-4 py-2">{d.engagementRatio != null ? d.engagementRatio.toFixed(2) : '-'}</td>
                    <td className="px-4 py-2">{d.rule || c.type}</td>
                    <td className="px-4 py-2 space-x-2">
                      <Button size="sm" variant="outline" onClick={() => updateStatus(c.id, 'approved')}>Approuver</Button>
                      <Button size="sm" variant="destructive" onClick={() => updateStatus(c.id, 'rejected')}>Rejeter</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
} 