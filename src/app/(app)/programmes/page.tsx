'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, FileText, Check, Circle, Play, ChevronRight, Target, Copy, BookOpen } from 'lucide-react';
import toast from 'react-hot-toast';

interface Programme {
  id: string;
  chien_id: string | null;
  titre: string;
  description: string;
  is_template?: boolean;
  chien?: { nom: string; race: string };
  phases?: Phase[];
}

interface Phase {
  id: string;
  programme_id: string;
  titre: string;
  description: string;
  statut: string;
  ordre: number;
  objectifs?: Objectif[];
}

interface Objectif {
  id: string;
  phase_id: string;
  description: string;
  valide: boolean;
}

export default function ProgrammesPage() {
  const { professionnel } = useAuth();
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [templates, setTemplates] = useState<Programme[]>([]);
  const [chiens, setChiens] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cloneDialogOpen, setCloneDialogOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<Programme | null>(null);
  const [selectedChienForClone, setSelectedChienForClone] = useState('');
  const [selectedProgramme, setSelectedProgramme] = useState<Programme | null>(null);

  const [formData, setFormData] = useState({
    chien_id: '',
    titre: '',
    description: '',
    phases: [{ titre: '', description: '', objectifs: [''] }],
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!professionnel?.id) return;

      const propIds = (await supabase.from('proprietaires').select('id').eq('professionnel_id', professionnel.id)).data?.map(p => p.id) || [];
      const dogIds = (await supabase.from('chiens').select('id').in('proprietaire_id', propIds)).data?.map(d => d.id) || [];

      // Fetch user's programmes (non-templates)
      const [progRes, templateRes, chienRes] = await Promise.all([
        supabase.from('programmes').select('*, chien:chiens(nom, race)').eq('is_template', false).or(`chien_id.in.(${dogIds.join(',')})`),
        supabase.from('programmes').select('*').eq('is_template', true).order('created_at'),
        supabase.from('chiens').select('*, proprietaires(nom, prenom)').in('proprietaire_id', propIds),
      ]);

      // Fetch phases and objectifs for user programmes
      const programmesWithPhases = await Promise.all(
        (progRes.data || []).map(async (prog) => {
          const phasesRes = await supabase.from('phases').select('*').eq('programme_id', prog.id).order('ordre');
          const phasesWithObjectives = await Promise.all(
            (phasesRes.data || []).map(async (phase) => {
              const objRes = await supabase.from('objectifs').select('*').eq('phase_id', phase.id);
              return { ...phase, objectifs: objRes.data || [] };
            })
          );
          return { ...prog, phases: phasesWithObjectives };
        })
      );

      // Fetch phases and objectifs for templates
      const templatesWithPhases = await Promise.all(
        (templateRes.data || []).map(async (template) => {
          const phasesRes = await supabase.from('phases').select('*').eq('programme_id', template.id).order('ordre');
          const phasesWithObjectives = await Promise.all(
            (phasesRes.data || []).map(async (phase) => {
              const objRes = await supabase.from('objectifs').select('*').eq('phase_id', phase.id);
              return { ...phase, objectifs: objRes.data || [] };
            })
          );
          return { ...template, phases: phasesWithObjectives, is_template: true };
        })
      );

      setProgrammes(programmesWithPhases);
      setTemplates(templatesWithPhases);
      setChiens(chienRes.data || []);
      setLoading(false);
    };

    fetchData();
  }, [professionnel?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!professionnel?.id) return;

    const { data: programme, error } = await supabase.from('programmes').insert({
      chien_id: formData.chien_id,
      titre: formData.titre,
      description: formData.description,
    }).select().single();

    if (!error && programme) {
      for (let i = 0; i < formData.phases.length; i++) {
        const phase = formData.phases[i];
        if (phase.titre) {
          const { data: newPhase } = await supabase.from('phases').insert({
            programme_id: programme.id,
            titre: phase.titre,
            description: phase.description,
            statut: 'non_commencee',
            ordre: i + 1,
          }).select().single();

          if (newPhase) {
            for (const obj of phase.objectifs) {
              if (obj) {
                await supabase.from('objectifs').insert({
                  phase_id: newPhase.id,
                  description: obj,
                  valide: false,
                });
              }
            }
          }
        }
      }

      setDialogOpen(false);
      setFormData({ chien_id: '', titre: '', description: '', phases: [{ titre: '', description: '', objectifs: [''] }] });
      window.location.reload();
    }
  };

  const updatePhaseStatus = async (phase: Phase, newStatus: string) => {
    await supabase.from('phases').update({ statut: newStatus }).eq('id', phase.id);
    window.location.reload();
  };

  const toggleObjectif = async (objectif: Objectif) => {
    await supabase.from('objectifs').update({ valide: !objectif.valide }).eq('id', objectif.id);
    window.location.reload();
  };

  // Clone a template programme to a specific dog
  const cloneTemplate = async () => {
    if (!selectedTemplate || !selectedChienForClone) return;

    try {
      // Create new programme for the dog
      const { data: newProg, error: progError } = await supabase.from('programmes').insert({
        chien_id: selectedChienForClone,
        titre: selectedTemplate.titre,
        description: selectedTemplate.description,
        is_template: false,
      }).select().single();

      if (progError || !newProg) {
        toast.error('Erreur lors de la duplication');
        return;
      }

      // Clone all phases and objectifs
      for (const phase of selectedTemplate.phases || []) {
        const { data: newPhase } = await supabase.from('phases').insert({
          programme_id: newProg.id,
          titre: phase.titre,
          description: phase.description,
          statut: 'non_commencee',
          ordre: phase.ordre,
        }).select().single();

        if (newPhase) {
          for (const obj of phase.objectifs || []) {
            await supabase.from('objectifs').insert({
              phase_id: newPhase.id,
              description: obj.description,
              valide: false,
            });
          }
        }
      }

      toast.success('Programme dupliqué avec succès !');
      setCloneDialogOpen(false);
      setSelectedTemplate(null);
      setSelectedChienForClone('');
      window.location.reload();
    } catch (err) {
      toast.error('Erreur lors de la duplication');
      console.error(err);
    }
  };

  const getPhaseProgress = (phase: Phase) => {
    if (!phase.objectifs || phase.objectifs.length === 0) return 0;
    const valides = phase.objectifs.filter(o => o.valide).length;
    return Math.round((valides / phase.objectifs.length) * 100);
  };

  const getStatutBadge = (statut: string) => {
    const badges: Record<string, { color: string; label: string }> = {
      non_commencee: { color: 'bg-gray-100 text-gray-700', label: 'Non commencée' },
      en_cours: { color: 'bg-blue-100 text-blue-700', label: 'En cours' },
      terminee: { color: 'bg-green-100 text-green-700', label: 'Terminée' },
    };
    return badges[statut] || badges.non_commencee;
  };

  const addPhase = () => {
    setFormData({
      ...formData,
      phases: [...formData.phases, { titre: '', description: '', objectifs: [''] }],
    });
  };

  const updatePhase = (index: number, field: string, value: string) => {
    const newPhases = [...formData.phases];
    (newPhases[index] as any)[field] = value;
    setFormData({ ...formData, phases: newPhases });
  };

  const addObjectif = (phaseIndex: number) => {
    const newPhases = [...formData.phases];
    newPhases[phaseIndex].objectifs.push('');
    setFormData({ ...formData, phases: newPhases });
  };

  const updateObjectif = (phaseIndex: number, objIndex: number, value: string) => {
    const newPhases = [...formData.phases];
    newPhases[phaseIndex].objectifs[objIndex] = value;
    setFormData({ ...formData, phases: newPhases });
  };

  if (loading) {
    return <div className="animate-pulse">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Programmes éducatifs</h1>
          <p className="text-gray-600">Créez et suivez les programmes personnalisés</p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" />
              Nouveau programme
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Créer un programme éducatif</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Chien</Label>
                <Select value={formData.chien_id} onValueChange={(v) => setFormData({ ...formData, chien_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Sélectionner un chien" /></SelectTrigger>
                  <SelectContent>
                    {chiens.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nom} ({c.race}) - {c.proprietaires?.prenom} {c.proprietaires?.nom}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Titre du programme</Label>
                <Input value={formData.titre} onChange={(e) => setFormData({ ...formData, titre: e.target.value })} placeholder="Ex: Programme de réduction de l'anxiété" required />
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Objectifs globaux du programme" />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Phases</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addPhase}>
                    <Plus className="h-4 w-4 mr-2" />
                    Ajouter une phase
                  </Button>
                </div>

                {formData.phases.map((phase, phaseIndex) => (
                  <Card key={phaseIndex} className="p-4">
                    <div className="space-y-3">
                      <Input
                        placeholder={`Phase ${phaseIndex + 1}: Titre`}
                        value={phase.titre}
                        onChange={(e) => updatePhase(phaseIndex, 'titre', e.target.value)}
                      />
                      <Textarea
                        placeholder="Description de la phase"
                        value={phase.description}
                        onChange={(e) => updatePhase(phaseIndex, 'description', e.target.value)}
                      />
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">Objectifs</Label>
                          <Button type="button" variant="ghost" size="sm" onClick={() => addObjectif(phaseIndex)}>
                            <Plus className="h-3 w-3 mr-1" />
                            Ajouter
                          </Button>
                        </div>
                        {phase.objectifs.map((obj, objIndex) => (
                          <Input
                            key={objIndex}
                            placeholder={`Objectif ${objIndex + 1}`}
                            value={obj}
                            onChange={(e) => updateObjectif(phaseIndex, objIndex, e.target.value)}
                          />
                        ))}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">
                Créer le programme
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Clone Template Dialog */}
        <Dialog open={cloneDialogOpen} onOpenChange={setCloneDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Dupliquer un programme template</DialogTitle>
              <CardDescription>
                Sélectionnez le chien pour lequel vous souhaitez dupliquer "{selectedTemplate?.titre}"
              </CardDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Chien</Label>
                <Select value={selectedChienForClone} onValueChange={setSelectedChienForClone}>
                  <SelectTrigger><SelectValue placeholder="Sélectionner un chien" /></SelectTrigger>
                  <SelectContent>
                    {chiens.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nom} ({c.race}) - {c.proprietaires?.prenom} {c.proprietaires?.nom}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={cloneTemplate}
                disabled={!selectedChienForClone}
                className="w-full bg-teal-600 hover:bg-teal-700"
              >
                <Copy className="h-4 w-4 mr-2" />
                Dupliquer le programme
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tabs: Mes programmes / Templates */}
      <Tabs defaultValue="mes-programmes" className="space-y-6">
        <TabsList>
          <TabsTrigger value="mes-programmes" className="gap-2">
            <FileText className="h-4 w-4" />
            Mes programmes ({programmes.length})
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-2">
            <BookOpen className="h-4 w-4" />
            Templates ({templates.length})
          </TabsTrigger>
        </TabsList>

        {/* Mes Programmes Tab */}
        <TabsContent value="mes-programmes" className="space-y-4">
          {programmes.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Target className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p className="text-gray-500 mb-4">Aucun programme créé</p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  <Button variant="outline" onClick={() => setDialogOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Créer un programme
                  </Button>
                  <p className="text-sm text-gray-400 self-center">ou</p>
                  <Button variant="ghost" onClick={() => document.querySelector<HTMLElement>('[value="templates"]')?.click()}>
                    <BookOpen className="h-4 w-4 mr-2" />
                    Utiliser un template
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {programmes.map((programme) => (
                <Card key={programme.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSelectedProgramme(programme)}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Target className="h-5 w-5 text-teal-600" />
                          {programme.titre}
                        </CardTitle>
                        <CardDescription>
                          {programme.chien?.nom} ({programme.chien?.race})
                        </CardDescription>
                      </div>
                      <Button variant="ghost" size="sm">
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4 overflow-x-auto pb-2">
                      {programme.phases?.map((phase) => (
                        <div key={phase.id} className="flex-shrink-0 min-w-32">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium">{phase.titre}</span>
                            <Badge className={getStatutBadge(phase.statut).color}>
                              {getStatutBadge(phase.statut).label}
                            </Badge>
                          </div>
                          <Progress value={getPhaseProgress(phase)} className="h-2" />
                          <p className="text-xs text-gray-500 mt-1">
                            {phase.objectifs?.filter(o => o.valide).length || 0}/{phase.objectifs?.length || 0} objectifs
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-teal-600" />
                Programmes pré-installés
              </CardTitle>
              <CardDescription>
                Dupliquez un template et personnalisez-le pour un chien
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {templates.map((template) => (
                  <Card key={template.id} className="border-2 border-teal-100 hover:border-teal-300 transition-colors">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-start justify-between">
                        <span className="flex items-center gap-2">
                          <Target className="h-4 w-4 text-teal-600" />
                          {template.titre}
                        </span>
                        <Badge variant="outline" className="text-teal-600 border-teal-200">Template</Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-gray-600 mb-4 line-clamp-2">{template.description}</p>
                      <div className="flex items-center gap-2 text-xs text-gray-500 mb-4">
                        <span className="bg-teal-50 px-2 py-1 rounded">{template.phases?.length || 0} phases</span>
                        <span className="bg-teal-50 px-2 py-1 rounded">
                          {template.phases?.reduce((acc, p) => acc + (p.objectifs?.length || 0), 0) || 0} objectifs
                        </span>
                      </div>
                      <Button
                        className="w-full bg-teal-600 hover:bg-teal-700"
                        onClick={() => {
                          setSelectedTemplate(template);
                          setCloneDialogOpen(true);
                        }}
                      >
                        <Copy className="h-4 w-4 mr-2" />
                        Dupliquer pour un chien
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Programme Detail Dialog */}
      {selectedProgramme && (
        <Dialog open={!!selectedProgramme} onOpenChange={() => setSelectedProgramme(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{selectedProgramme.titre}</DialogTitle>
              <CardDescription>{selectedProgramme.chien?.nom} - {selectedProgramme.description}</CardDescription>
            </DialogHeader>

            <div className="space-y-6 mt-4">
              {selectedProgramme.phases?.map((phase) => (
                <Card key={phase.id} className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold flex items-center gap-2">
                      {phase.statut === 'terminee' ? (
                        <Check className="h-5 w-5 text-green-600" />
                      ) : phase.statut === 'en_cours' ? (
                        <Play className="h-5 w-5 text-blue-600" />
                      ) : (
                        <Circle className="h-5 w-5 text-gray-400" />
                      )}
                      Phase {phase.ordre}: {phase.titre}
                    </h4>
                    <Badge className={getStatutBadge(phase.statut).color}>
                      {getStatutBadge(phase.statut).label}
                    </Badge>
                  </div>

                  <p className="text-sm text-gray-600 mb-3">{phase.description}</p>

                  {phase.objectifs && phase.objectifs.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-xs">Objectifs</Label>
                      {phase.objectifs.map((obj) => (
                        <div key={obj.id} className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => toggleObjectif(obj)}
                          >
                            {obj.valide ? (
                              <Check className="h-4 w-4 text-green-600" />
                            ) : (
                              <Circle className="h-4 w-4 text-gray-300" />
                            )}
                          </Button>
                          <span className={obj.valide ? 'line-through text-gray-400' : ''}>{obj.description}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2 mt-4">
                    {phase.statut === 'non_commencee' && (
                      <Button size="sm" variant="outline" onClick={() => updatePhaseStatus(phase, 'en_cours')}>
                        Commencer
                      </Button>
                    )}
                    {phase.statut === 'en_cours' && (
                      <Button size="sm" variant="outline" onClick={() => updatePhaseStatus(phase, 'terminee')}>
                        Marquer comme terminée
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
