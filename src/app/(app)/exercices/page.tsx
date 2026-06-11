'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Dumbbell, Play, Video, Search, Link as LinkIcon } from 'lucide-react';

interface Exercice {
  id: string;
  titre: string;
  description: string;
  frequence: string;
  video_url: string;
  professionnel_id: string | null;
}

interface Chien {
  id: string;
  nom: string;
  race: string;
  proprietaire?: { nom: string; prenom: string };
}

interface ExerciceAttribution {
  id: string;
  chien_id: string;
  exercice_id: string;
  assigned_at: string;
  commentaires: string | null;
  chien?: Chien;
  exercice?: Exercice;
}

export default function ExercicesPage() {
  const { professionnel } = useAuth();
  const [exercices, setExercices] = useState<Exercice[]>([]);
  const [chiens, setChiens] = useState<Chien[]>([]);
  const [attributions, setAttributions] = useState<ExerciceAttribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [attributionDialogOpen, setAttributionDialogOpen] = useState(false);
  const [selectedExercice, setSelectedExercice] = useState<Exercice | null>(null);

  const [formData, setFormData] = useState({
    titre: '',
    description: '',
    frequence: '',
    video_url: '',
  });

  const [attributionData, setAttributionData] = useState({
    chien_id: '',
    commentaires: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!professionnel?.id) return;

      const [exRes, propRes, chienRes, attrRes] = await Promise.all([
        supabase.from('exercices').select('*').or(`professionnel_id.is.null,professionnel_id.eq.${professionnel.id}`).order('titre'),
        supabase.from('proprietaires').select('id').eq('professionnel_id', professionnel.id),
        supabase.from('chiens').select('*, proprietaires(nom, prenom)').in('proprietaire_id', (await supabase.from('proprietaires').select('id').eq('professionnel_id', professionnel.id)).data?.map(p => p.id) || []),
        supabase.from('exercices_chien').select('*, chien:chiens(nom, race, proprietaires(nom, prenom)), exercice:exercices(titre)').in('chien_id', (await supabase.from('chiens').select('id').in('proprietaire_id', (await supabase.from('proprietaires').select('id').eq('professionnel_id', professionnel.id)).data?.map(p => p.id) || [])).data?.map(c => c.id) || []),
      ]);

      setExercices(exRes.data || []);
      setChiens(chienRes.data || []);
      setAttributions(attrRes.data || []);
      setLoading(false);
    };

    fetchData();
  }, [professionnel?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!professionnel?.id) return;

    await supabase.from('exercices').insert({
      ...formData,
      professionnel_id: professionnel.id,
      est_personnalise: true,
    });

    setDialogOpen(false);
    setFormData({ titre: '', description: '', frequence: '', video_url: '' });
    window.location.reload();
  };

  const handleAttribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExercice) return;

    await supabase.from('exercices_chien').insert({
      chien_id: attributionData.chien_id,
      exercice_id: selectedExercice.id,
      commentaires: attributionData.commentaires,
    });

    setAttributionDialogOpen(false);
    setAttributionData({ chien_id: '', commentaires: '' });
    setSelectedExercice(null);
    window.location.reload();
  };

  const openAttribution = (exercice: Exercice) => {
    setSelectedExercice(exercice);
    setAttributionDialogOpen(true);
  };

  const filteredExercices = exercices.filter(e =>
    e.titre.toLowerCase().includes(search.toLowerCase()) ||
    e.description?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return <div className="animate-pulse">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Bibliothèque d'exercices</h1>
          <p className="text-gray-600">Exercices prédéfinis et personnalisés</p>
        </div>

        <Button onClick={() => setDialogOpen(true)} className="bg-green-600 hover:bg-green-700">
          <Plus className="h-4 w-4 mr-2" />
          Nouvel exercice
        </Button>
      </div>

      {/* Create Exercise Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Créer un nouvel exercice</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Titre</Label>
              <Input value={formData.titre} onChange={(e) => setFormData({ ...formData, titre: e.target.value })} placeholder="Ex: Rappel en milieu distracteur" required />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Décrivez l'exercice en détail..." />
            </div>
            <div className="space-y-2">
              <Label>Fréquence recommandée</Label>
              <Input value={formData.frequence} onChange={(e) => setFormData({ ...formData, frequence: e.target.value })} placeholder="Ex: 3 fois par jour" />
            </div>
            <div className="space-y-2">
              <Label>URL de la vidéo (YouTube)</Label>
              <Input value={formData.video_url} onChange={(e) => setFormData({ ...formData, video_url: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." />
            </div>
            <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">Créer</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Attribution Dialog */}
      <Dialog open={attributionDialogOpen} onOpenChange={setAttributionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Attribuer à un chien</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAttribution} className="space-y-4">
            <p className="text-sm text-gray-600">Exercice: <strong>{selectedExercice?.titre}</strong></p>
            <div className="space-y-2">
              <Label>Chien</Label>
              <Select value={attributionData.chien_id} onValueChange={(v) => setAttributionData({ ...attributionData, chien_id: v })}>
                <SelectTrigger><SelectValue placeholder="Sélectionner un chien" /></SelectTrigger>
                <SelectContent>
                  {chiens.map(c => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nom} ({c.race}) - {c.proprietaire?.prenom} {c.proprietaire?.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Commentaire (optionnel)</Label>
              <Textarea value={attributionData.commentaires} onChange={(e) => setAttributionData({ ...attributionData, commentaires: e.target.value })} placeholder="Notes pour cet exercice..." />
            </div>
            <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">Attribuer</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher un exercice..."
          className="pl-10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Exercise Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredExercices.map((exercice) => (
          <Card key={exercice.id} className="hover:shadow-md transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                    <Dumbbell className="h-5 w-5 text-orange-600" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{exercice.titre}</CardTitle>
                    {exercice.professionnel_id && (
                      <Badge variant="outline" className="text-xs">Personnalisé</Badge>
                    )}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <CardDescription className="line-clamp-3">
                {exercice.description || 'Aucune description'}
              </CardDescription>

              {exercice.frequence && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Play className="h-4 w-4" />
                  {exercice.frequence}
                </div>
              )}

              {exercice.video_url && (
                <a
                  href={exercice.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-blue-600 hover:underline"
                >
                  <Video className="h-4 w-4" />
                  Voir la vidéo
                </a>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => openAttribution(exercice)}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Attribuer
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredExercices.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Dumbbell className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-500">Aucun exercice trouvé</p>
          </CardContent>
        </Card>
      )}

      {/* Attributions List */}
      {attributions.length > 0 && (
        <div className="mt-8">
          <h2 className="text-xl font-semibold mb-4">Exercices attribués</h2>
          <div className="space-y-3">
            {attributions.map((attr) => (
              <Card key={attr.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{attr.exercice?.titre}</p>
                      <p className="text-sm text-gray-500">
                        {attr.chien?.nom} ({attr.chien?.race}) - {attr.chien?.proprietaire?.prenom} {attr.chien?.proprietaire?.nom}
                      </p>
                      {attr.commentaires && (
                        <p className="text-sm text-gray-400 mt-1">{attr.commentaires}</p>
                      )}
                    </div>
                    <Badge variant="outline">
                      {new Date(attr.assigned_at).toLocaleDateString('fr-FR')}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
