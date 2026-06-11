'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Receipt, Download, FileText, Euro, Clock, Check, AlertCircle } from 'lucide-react';

interface Facture {
  id: string;
  proprietaire_id: string;
  professionnel_id: string;
  numero: string;
  montant: number;
  statut: string;
  date_emission: string;
  date_echeance: string | null;
  description: string | null;
  pdf_url: string | null;
  proprietaire?: { nom: string; prenom: string };
}

export default function FacturationPage() {
  const { professionnel } = useAuth();
  const [factures, setFactures] = useState<Facture[]>([]);
  const [proprietaires, setProprietaires] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [formData, setFormData] = useState({
    proprietaire_id: '',
    montant: '',
    description: '',
    date_echeance: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!professionnel?.id) return;

      const [factRes, propRes] = await Promise.all([
        supabase.from('factures').select('*, proprietaire:proprietaires(nom, prenom)').eq('professionnel_id', professionnel.id).order('date_emission', { ascending: false }),
        supabase.from('proprietaires').select('*').eq('professionnel_id', professionnel.id).order('nom'),
      ]);

      setFactures(factRes.data || []);
      setProprietaires(propRes.data || []);
      setLoading(false);
    };

    fetchData();
  }, [professionnel?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!professionnel?.id) return;

    const numero = `FAC-${new Date().getFullYear()}-${String(factures.length + 1).padStart(4, '0')}`;

    await supabase.from('factures').insert({
      proprietaire_id: formData.proprietaire_id,
      professionnel_id: professionnel.id,
      numero,
      montant: parseFloat(formData.montant),
      description: formData.description,
      date_echeance: formData.date_echeance || null,
      statut: 'pending',
    });

    setDialogOpen(false);
    setFormData({ proprietaire_id: '', montant: '', description: '', date_echeance: '' });
    window.location.reload();
  };

  const updateStatut = async (facture: Facture, newStatut: string) => {
    await supabase.from('factures').update({ statut: newStatut }).eq('id', facture.id);
    window.location.reload();
  };

  const getStatutBadge = (statut: string) => {
    const badges: Record<string, { color: string; icon: React.ElementType; label: string }> = {
      pending: { color: 'bg-yellow-100 text-yellow-700', icon: Clock, label: 'En attente' },
      paid: { color: 'bg-green-100 text-green-700', icon: Check, label: 'Payée' },
      partial: { color: 'bg-orange-100 text-orange-700', icon: AlertCircle, label: 'Partiellement payée' },
    };
    return badges[statut] || badges.pending;
  };

  const stats = {
    total: factures.reduce((sum, f) => sum + f.montant, 0),
    pending: factures.filter(f => f.statut === 'pending').reduce((sum, f) => sum + f.montant, 0),
    paid: factures.filter(f => f.statut === 'paid').reduce((sum, f) => sum + f.montant, 0),
  };

  if (loading) {
    return <div className="animate-pulse">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Facturation</h1>
          <p className="text-gray-600">Gérez vos devis et factures</p>
        </div>

        <Button onClick={() => setDialogOpen(true)} className="bg-green-600 hover:bg-green-700">
          <Plus className="h-4 w-4 mr-2" />
          Nouvelle facture
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total émis</CardTitle>
            <Euro className="h-5 w-5 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total.toFixed(2)} €</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">En attente</CardTitle>
            <Clock className="h-5 w-5 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.pending.toFixed(2)} €</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Payé</CardTitle>
            <Check className="h-5 w-5 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.paid.toFixed(2)} €</div>
          </CardContent>
        </Card>
      </div>

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Créer une facture</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={formData.proprietaire_id} onValueChange={(v) => setFormData({ ...formData, proprietaire_id: v })}>
                <SelectTrigger><SelectValue placeholder="Sélectionner un client" /></SelectTrigger>
                <SelectContent>
                  {proprietaires.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.prenom} {p.nom}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Montant (€)</Label>
              <Input type="number" step="0.01" value={formData.montant} onChange={(e) => setFormData({ ...formData, montant: e.target.value })} placeholder="0.00" required />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Prestation effectuée..." />
            </div>
            <div className="space-y-2">
              <Label>Date d'échéance (optionnel)</Label>
              <Input type="date" value={formData.date_echeance} onChange={(e) => setFormData({ ...formData, date_echeance: e.target.value })} />
            </div>
            <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">Créer la facture</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Factures List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-green-600" />
            Historique des factures
          </CardTitle>
        </CardHeader>
        <CardContent>
          {factures.length === 0 ? (
            <div className="py-12 text-center">
              <Receipt className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500">Aucune facture créée</p>
            </div>
          ) : (
            <div className="space-y-3">
              {factures.map((facture) => {
                const statutInfo = getStatutBadge(facture.statut);
                return (
                  <div key={facture.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                        <FileText className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-semibold">{facture.numero}</p>
                        <p className="text-sm text-gray-500">
                          {facture.proprietaire?.prenom} {facture.proprietaire?.nom}
                        </p>
                        <p className="text-xs text-gray-400">
                          Émise le {new Date(facture.date_emission).toLocaleDateString('fr-FR')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="font-bold text-lg">{facture.montant.toFixed(2)} €</p>
                        <Badge className={statutInfo.color}>
                          <statutInfo.icon className="h-3 w-3 mr-1" />
                          {statutInfo.label}
                        </Badge>
                      </div>
                      <div className="flex gap-2">
                        {facture.statut === 'pending' && (
                          <Button variant="outline" size="sm" onClick={() => updateStatut(facture, 'paid')}>
                            <Check className="h-4 w-4 mr-1" />
                            Marquer payée
                          </Button>
                        )}
                        <Button variant="ghost" size="sm">
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
