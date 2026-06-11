'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, Dog, Plus, Search, Phone, Mail, MapPin, ChevronRight } from 'lucide-react';
import Link from 'next/link';

interface Proprietaire {
  id: string;
  nom: string;
  prenom: string;
  telephone: string;
  email: string;
  adresse: string;
  chiens?: Chien[];
}

interface Chien {
  id: string;
  nom: string;
  race: string;
  age: number;
  sexe: string;
  poids: number;
}

export default function ClientsPage() {
  const { professionnel } = useAuth();
  const [proprietaires, setProprietaires] = useState<Proprietaire[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedProprietaire, setSelectedProprietaire] = useState<Proprietaire | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    email: '',
    adresse: '',
  });

  useEffect(() => {
    const fetchProprietaires = async () => {
      if (!professionnel?.id) return;

      const { data, error } = await supabase
        .from('proprietaires')
        .select('*')
        .eq('professionnel_id', professionnel.id)
        .order('nom');

      if (data) {
        // Fetch chiens for each proprietaire
        const proprietairesWithChiens = await Promise.all(
          data.map(async (prop) => {
            const { data: chiens } = await supabase
              .from('chiens')
              .select('*')
              .eq('proprietaire_id', prop.id);
            return { ...prop, chiens: chiens || [] };
          })
        );
        setProprietaires(proprietairesWithChiens);
      }
      setLoading(false);
    };

    fetchProprietaires();
  }, [professionnel?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!professionnel?.id) return;

    const { error } = await supabase.from('proprietaires').insert({
      ...formData,
      professionnel_id: professionnel.id,
    });

    if (!error) {
      setDialogOpen(false);
      setFormData({ nom: '', prenom: '', telephone: '', email: '', adresse: '' });
      // Refresh list
      window.location.reload();
    }
  };

  const filteredProprietaires = proprietaires.filter(p =>
    `${p.prenom} ${p.nom}`.toLowerCase().includes(search.toLowerCase()) ||
    p.email?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 bg-gray-200 rounded w-48" />
        <div className="grid gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-gray-200 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Clients</h1>
          <p className="text-gray-600">Gérez vos clients et leurs chiens</p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" />
              Nouveau client
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ajouter un nouveau client</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nom">Nom</Label>
                  <Input
                    id="nom"
                    value={formData.nom}
                    onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="prenom">Prénom</Label>
                  <Input
                    id="prenom"
                    value={formData.prenom}
                    onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telephone">Téléphone</Label>
                <Input
                  id="telephone"
                  value={formData.telephone}
                  onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="adresse">Adresse</Label>
                <Input
                  id="adresse"
                  value={formData.adresse}
                  onChange={(e) => setFormData({ ...formData, adresse: e.target.value })}
                />
              </div>
              <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">
                Créer le client
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher un client..."
          className="pl-10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Client Cards */}
      <div className="grid gap-4">
        {filteredProprietaires.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500">Aucun client trouvé</p>
              <Button variant="outline" className="mt-4" onClick={() => setDialogOpen(true)}>
                Ajouter votre premier client
              </Button>
            </CardContent>
          </Card>
        ) : (
          filteredProprietaires.map((proprietaire) => (
            <Card key={proprietaire.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                      <Users className="h-6 w-6 text-green-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {proprietaire.prenom} {proprietaire.nom}
                      </h3>
                      <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                        {proprietaire.telephone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {proprietaire.telephone}
                          </span>
                        )}
                        {proprietaire.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {proprietaire.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {proprietaire.chiens && proprietaire.chiens.length > 0 ? (
                      <div className="flex items-center gap-2">
                        {proprietaire.chiens.slice(0, 2).map((chien) => (
                          <Badge key={chien.id} variant="outline" className="bg-orange-50">
                            <Dog className="h-3 w-3 mr-1" />
                            {chien.nom}
                          </Badge>
                        ))}
                        {proprietaire.chiens.length > 2 && (
                          <Badge variant="outline">+{proprietaire.chiens.length - 2}</Badge>
                        )}
                      </div>
                    ) : (
                      <Badge variant="outline" className="text-gray-400">Aucun chien</Badge>
                    )}
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/clients/${proprietaire.id}`}>
                        <ChevronRight className="h-5 w-5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
