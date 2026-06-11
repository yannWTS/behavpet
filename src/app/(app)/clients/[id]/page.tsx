'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Dog, Plus, Phone, Mail, MapPin, Calendar, FileText, Edit, Trash2, Mic, Eye, Download, Upload, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';

interface Chien {
  id: string;
  nom: string;
  race: string;
  age: number;
  sexe: string;
  poids: number;
  antecedents_medicaux: string;
  photo_url: string | null;
}

interface Evaluation {
  id: string;
  peur_anxiete: number;
  reactivite: number;
  obeissance: number;
  sociabilite: number;
  notes_libres: string;
  created_at: string;
}

interface Seance {
  id: string;
  date: string;
  duree: number;
  type: string;
  notes: string;
}

interface CompteRendu {
  id: string;
  observations: string;
  points_positifs: string;
  points_travailler: string;
  exercices_demandes: string;
  prochaine_seance: string;
  email_envoye: boolean;
  created_at: string;
}

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { professionnel } = useAuth();
  const [proprietaire, setProprietaire] = useState<any>(null);
  const [chiens, setChiens] = useState<Chien[]>([]);
  const [selectedChien, setSelectedChien] = useState<Chien | null>(null);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [seances, setSeances] = useState<Seance[]>([]);
  const [compteRendus, setCompteRendus] = useState<CompteRendu[]>([]);
  const [loading, setLoading] = useState(true);
  const [dogDialogOpen, setDogDialogOpen] = useState(false);
  const [selectedCR, setSelectedCR] = useState<CompteRendu | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dogForm, setDogForm] = useState({
    nom: '',
    race: '',
    age: '',
    sexe: 'male',
    poids: '',
    antecedents_medicaux: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!params.id || !professionnel?.id) return;

      const { data: prop } = await supabase
        .from('proprietaires')
        .select('*')
        .eq('id', params.id)
        .eq('professionnel_id', professionnel.id)
        .single();

      if (prop) {
        setProprietaire(prop);

        const { data: dogs } = await supabase
          .from('chiens')
          .select('*')
          .eq('proprietaire_id', params.id);

        setChiens(dogs || []);
        if (dogs && dogs.length > 0) {
          setSelectedChien(dogs[0]);
        }
      }
      setLoading(false);
    };

    fetchData();
  }, [params.id, professionnel?.id]);

  useEffect(() => {
    const fetchChienData = async () => {
      if (!selectedChien) return;

      const seanceIds = (await supabase.from('seances').select('id').eq('chien_id', selectedChien.id)).data?.map(s => s.id) || [];

      const [evalRes, seanceRes, crRes] = await Promise.all([
        supabase.from('evaluations').select('*').eq('chien_id', selectedChien.id).order('created_at'),
        supabase.from('seances').select('*').eq('chien_id', selectedChien.id).order('date', { ascending: false }),
        supabase.from('compte_rendus').select('*').in('seance_id', seanceIds).order('created_at', { ascending: false }),
      ]);

      setEvaluations(evalRes.data || []);
      setSeances(seanceRes.data || []);
      setCompteRendus(crRes.data || []);
    };

    fetchChienData();
  }, [selectedChien]);

  const handleAddDog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!params.id) return;

    const { error } = await supabase.from('chiens').insert({
      proprietaire_id: params.id,
      nom: dogForm.nom,
      race: dogForm.race,
      age: parseInt(dogForm.age),
      sexe: dogForm.sexe,
      poids: parseFloat(dogForm.poids) || null,
      antecedents_medicaux: dogForm.antecedents_medicaux,
    });

    if (!error) {
      setDogDialogOpen(false);
      window.location.reload();
    }
  };

  // Compress image and upload
  const compressImage = (file: File, maxWidth: number, maxHeight: number, quality: number): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (e) => {
        const img = new Image();
        img.src = e.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Calculate new dimensions
          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);

          // Try to compress to target size (200KB)
          let qualityLevel = quality;
          let dataUrl = canvas.toDataURL('image/jpeg', qualityLevel);

          // If still too large, reduce quality
          while (dataUrl.length > 200000 && qualityLevel > 0.1) {
            qualityLevel -= 0.1;
            dataUrl = canvas.toDataURL('image/jpeg', qualityLevel);
          }

          resolve(dataUrl);
        };
      };
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedChien) return;

    setPhotoUploading(true);

    try {
      // Compress image to max 500px and ~200KB
      const compressedDataUrl = await compressImage(file, 500, 500, 0.8);

      // Upload to Supabase storage
      const fileName = `${selectedChien.id}_${Date.now()}.jpg`;
      const { data, error } = await supabase.storage
        .from('dog-photos')
        .upload(fileName, compressedDataUrl, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (error) {
        // Fallback: store as base64 in photo_url
        const { error: updateError } = await supabase
          .from('chiens')
          .update({ photo_url: compressedDataUrl })
          .eq('id', selectedChien.id);

        if (!updateError) {
          setSelectedChien({ ...selectedChien, photo_url: compressedDataUrl });
          toast.success('Photo mise à jour');
        } else {
          toast.error('Erreur lors de la mise à jour de la photo');
        }
      } else {
        // Get public URL
        const { data: urlData } = supabase.storage.from('dog-photos').getPublicUrl(fileName);
        const photoUrl = urlData.publicUrl;

        await supabase
          .from('chiens')
          .update({ photo_url: photoUrl })
          .eq('id', selectedChien.id);

        setSelectedChien({ ...selectedChien, photo_url: photoUrl });
        toast.success('Photo mise à jour');
      }
    } catch (err) {
      toast.error('Erreur lors de la compression de la photo');
      console.error(err);
    } finally {
      setPhotoUploading(false);
    }
  };

  const chartData = evaluations.map((e) => ({
    date: new Date(e.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
    peur_anxiete: e.peur_anxiete,
    reactivite: e.reactivite,
    obeissance: e.obeissance,
    sociabilite: e.sociabilite,
  }));

  if (loading) {
    return <div className="animate-pulse">Chargement...</div>;
  }

  if (!proprietaire) {
    return <div>Client non trouvé</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/clients">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {proprietaire.prenom} {proprietaire.nom}
          </h1>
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
            {proprietaire.adresse && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {proprietaire.adresse}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Dogs Section */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Dog className="h-5 w-5 text-green-600" />
          Chiens ({chiens.length})
        </h2>
        <Dialog open={dogDialogOpen} onOpenChange={setDogDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un chien
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ajouter un chien</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddDog} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nom">Nom</Label>
                <Input id="nom" value={dogForm.nom} onChange={(e) => setDogForm({ ...dogForm, nom: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="race">Race</Label>
                  <Input id="race" value={dogForm.race} onChange={(e) => setDogForm({ ...dogForm, race: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="age">Âge (années)</Label>
                  <Input id="age" type="number" value={dogForm.age} onChange={(e) => setDogForm({ ...dogForm, age: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sexe">Sexe</Label>
                  <Select value={dogForm.sexe} onValueChange={(v) => setDogForm({ ...dogForm, sexe: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Mâle</SelectItem>
                      <SelectItem value="femelle">Femelle</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="poids">Poids (kg)</Label>
                  <Input id="poids" type="number" step="0.1" value={dogForm.poids} onChange={(e) => setDogForm({ ...dogForm, poids: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="antecedents">Antécédents médicaux</Label>
                <Textarea id="antecedents" value={dogForm.antecedents_medicaux} onChange={(e) => setDogForm({ ...dogForm, antecedents_medicaux: e.target.value })} />
              </div>
              <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">Ajouter</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {chiens.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Dog className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-500">Aucun chien enregistré</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Dog Tabs */}
          <Tabs value={selectedChien?.id} onValueChange={(v) => setSelectedChien(chiens.find(c => c.id === v) || null)}>
            <TabsList>
              {chiens.map((chien) => (
                <TabsTrigger key={chien.id} value={chien.id}>
                  {chien.nom}
                </TabsTrigger>
              ))}
            </TabsList>

            {chiens.map((chien) => (
              <TabsContent key={chien.id} value={chien.id} className="space-y-6">
                {/* Dog Info Card with Photo */}
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-start gap-6">
                      {/* Dog Photo */}
                      <div className="flex-shrink-0">
                        {photoUploading ? (
                          <div className="w-32 h-32 rounded-xl bg-teal-100 flex items-center justify-center border-2 border-dashed border-teal-300">
                            <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
                          </div>
                        ) : chien.photo_url ? (
                          <img
                            src={chien.photo_url}
                            alt={chien.nom}
                            className="w-32 h-32 rounded-xl object-cover border-2 border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => fileInputRef.current?.click()}
                          />
                        ) : (
                          <div
                            className="w-32 h-32 rounded-xl bg-teal-50 flex items-center justify-center border-2 border-dashed border-teal-300 cursor-pointer hover:bg-teal-100 transition-colors"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Dog className="w-16 h-16 text-teal-400" />
                          </div>
                        )}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handlePhotoUpload}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full mt-2"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={photoUploading}
                        >
                          {photoUploading ? (
                            <>
                              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                              Compression...
                            </>
                          ) : (
                            <>
                              <Upload className="h-3 w-3 mr-1" />
                              {chien.photo_url ? 'Modifier' : 'Ajouter photo'}
                            </>
                          )}
                        </Button>
                        <p className="text-xs text-gray-400 text-center mt-1">Max 500px / 200 Ko</p>
                      </div>

                      {/* Dog Info */}
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <h2 className="text-2xl font-bold flex items-center gap-2">
                              <Dog className="h-6 w-6 text-orange-500" />
                              {chien.nom}
                            </h2>
                            <p className="text-gray-600 mt-1">
                              {chien.race} • {chien.age} ans • {chien.sexe === 'male' ? 'Mâle' : 'Femelle'} • {chien.poids} kg
                            </p>
                          </div>
                          <Button variant="outline" size="sm">
                            <Edit className="h-4 w-4 mr-1" />
                            Modifier
                          </Button>
                        </div>

                        {chien.antecedents_medicaux && (
                          <div className="bg-yellow-50 p-3 rounded-lg mb-4">
                            <p className="text-sm font-medium text-yellow-800">Antécédents médicaux</p>
                            <p className="text-sm text-yellow-700 mt-1">{chien.antecedents_medicaux}</p>
                          </div>
                        )}

                        <Link href={`/dictée?chien_id=${chien.id}`}>
                          <Button className="bg-green-600 hover:bg-green-700">
                            <Mic className="h-4 w-4 mr-2" />
                            Nouvelle séance / Dictée
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Evolution Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-green-600" />
                      Évaluation comportementale
                    </CardTitle>
                    <CardDescription>Suivi de l'évolution sur les séances</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {evaluations.length > 0 ? (
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" />
                            <YAxis domain={[0, 10]} />
                            <Tooltip />
                            <Line type="monotone" dataKey="peur_anxiete" stroke="#ef4444" name="Peur/Anxiété" />
                            <Line type="monotone" dataKey="reactivite" stroke="#f97316" name="Réactivité" />
                            <Line type="monotone" dataKey="obeissance" stroke="#22c55e" name="Obéissance" />
                            <Line type="monotone" dataKey="sociabilite" stroke="#3b82f6" name="Sociabilité" />
                          </LineChart>
                        </ResponsiveContainer>
                        <div className="flex justify-center gap-6 mt-4">
                          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-500" /> Peur/Anxiété</div>
                          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-orange-500" /> Réactivité</div>
                          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-green-500" /> Obéissance</div>
                          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-blue-500" /> Sociabilité</div>
                        </div>
                      </div>
                    ) : (
                      <div className="py-8 text-center text-gray-500">
                        <p>Aucune évaluation enregistrée</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Sessions with CR */}
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        <Calendar className="h-5 w-5 text-green-600" />
                        Séances & Comptes-rendus
                      </CardTitle>
                      <Link href={`/dictée?chien_id=${chien.id}`}>
                        <Button size="sm" className="bg-green-600 hover:bg-green-700">
                          <Mic className="h-4 w-4 mr-1" />
                          Nouvelle séance
                        </Button>
                      </Link>
                    </div>
                    <CardDescription>Historique des séances et comptes-rendus générés</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {seances.length > 0 || compteRendus.length > 0 ? (
                      <div className="space-y-4">
                        {seances.map((seance) => {
                          const cr = compteRendus.find(c => c.created_at === seance.date);
                          return (
                            <div key={seance.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                  <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                                    <Calendar className="w-6 h-6 text-green-600" />
                                  </div>
                                  <div>
                                    <p className="font-medium">
                                      {new Date(seance.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1">
                                      <Badge variant="outline">{seance.type}</Badge>
                                      {seance.duree && <span className="text-sm text-gray-500">{seance.duree} min</span>}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  {cr ? (
                                    <>
                                      <Badge className="bg-green-100 text-green-700">
                                        <FileText className="h-3 w-3 mr-1" />
                                        CR généré
                                      </Badge>
                                      <Button size="sm" variant="outline" onClick={() => setSelectedCR(cr)}>
                                        <Eye className="h-4 w-4 mr-1" />
                                        Voir
                                      </Button>
                                    </>
                                  ) : (
                                    <>
                                      <Badge variant="outline" className="text-orange-600">Sans CR</Badge>
                                      <Link href={`/dictée?chien_id=${chien.id}&seance_id=${seance.id}`}>
                                        <Button size="sm" variant="outline" className="text-green-600 border-green-600 hover:bg-green-50">
                                          <Mic className="h-4 w-4 mr-1" />
                                          Créer CR
                                        </Button>
                                      </Link>
                                    </>
                                  )}
                                </div>
                              </div>
                              {seance.notes && (
                                <p className="mt-2 text-sm text-gray-600 pl-16">{seance.notes}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-12 text-center">
                        <Calendar className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                        <p className="text-gray-500 mb-4">Aucune séance enregistrée</p>
                        <Link href={`/dictée?chien_id=${chien.id}`}>
                          <Button className="bg-green-600 hover:bg-green-700">
                            <Mic className="h-4 w-4 mr-2" />
                            Créer une première séance
                          </Button>
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>
        </>
      )}

      {/* CR Detail Dialog */}
      <Dialog open={!!selectedCR} onOpenChange={() => setSelectedCR(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Compte-rendu du {selectedCR ? new Date(selectedCR.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}</DialogTitle>
          </DialogHeader>
          {selectedCR && (
            <div className="space-y-4">
              <div className="bg-green-50 p-4 rounded-lg">
                <h4 className="font-semibold text-green-800 flex items-center gap-2 mb-2">
                  <FileText className="h-4 w-4" />
                  Observations comportementales
                </h4>
                <p className="whitespace-pre-wrap text-gray-700">{selectedCR.observations}</p>
              </div>

              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-semibold text-blue-800 mb-2">Points positifs</h4>
                <p className="whitespace-pre-wrap text-gray-700">{selectedCR.points_positifs}</p>
              </div>

              <div className="bg-orange-50 p-4 rounded-lg">
                <h4 className="font-semibold text-orange-800 mb-2">Points à travailler</h4>
                <p className="whitespace-pre-wrap text-gray-700">{selectedCR.points_travailler}</p>
              </div>

              <div className="bg-purple-50 p-4 rounded-lg">
                <h4 className="font-semibold text-purple-800 mb-2">Exercices demandés</h4>
                <p className="whitespace-pre-wrap text-gray-700">{selectedCR.exercices_demandes}</p>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="font-semibold text-gray-800 mb-2">Prochaine séance</h4>
                <p className="text-gray-700">{selectedCR.prochaine_seance}</p>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedCR(null)}>
                  Fermer
                </Button>
                <Button className="bg-green-600 hover:bg-green-700">
                  <Download className="h-4 w-4 mr-2" />
                  Exporter PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
