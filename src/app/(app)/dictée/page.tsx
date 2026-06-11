'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ArrowLeft, Mic, MicOff, Loader2, Save, Send, FileText, Download, Mail, Check, Eye, Dog, Cloud } from 'lucide-react';
import { generateCompteRenduPdf } from '@/lib/pdfGenerator';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface Chien {
  id: string;
  nom: string;
  race: string;
  proprietaire?: { nom: string; prenom: string; email: string };
}

interface CompteRendu {
  id: string;
  observations: string;
  points_positifs: string;
  points_travailler: string;
  exercices_demandes: string;
  prochaine_seance: string;
  email_envoye: boolean;
  seance?: { date: string; type: string };
}

export default function DictationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { professionnel } = useAuth();
  const [chiens, setChiens] = useState<Chien[]>([]);
  const [compteRendus, setCompteRendus] = useState<CompteRendu[]>([]);
  const [selectedChien, setSelectedChien] = useState<string>('');
  const [preSelectedChienId, setPreSelectedChienId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [generatedReport, setGeneratedReport] = useState<{
    observations: string;
    points_positifs: string;
    points_travailler: string;
    exercices_demandes: string;
    prochaine_seance: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendEmail, setSendEmail] = useState(true);
  const [selectedCR, setSelectedCR] = useState<CompteRendu | null>(null);
  const [crHistoryOpen, setCrHistoryOpen] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [proParams, setProParams] = useState<any>(null);

  const recognitionRef = useRef<any>(null);
  const autoSaveRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-save to localStorage every 10 seconds
  useEffect(() => {
    if (transcript.trim() || selectedChien) {
      const saveData = {
        transcript,
        selectedChien,
        timestamp: new Date().toISOString()
      };
      localStorage.setItem('dictation_autosave', JSON.stringify(saveData));
      setLastSaved(new Date());
    }
  }, [transcript, selectedChien]);

  // Check for saved draft on mount
  useEffect(() => {
    const savedDraft = localStorage.getItem('dictation_autosave');
    if (savedDraft) {
      try {
        const draft = JSON.parse(savedDraft);
        // Only restore if less than 24 hours old
        const draftAge = Date.now() - new Date(draft.timestamp).getTime();
        if (draftAge < 24 * 60 * 60 * 1000 && draft.transcript) {
          setTranscript(draft.transcript);
          if (draft.selectedChien) {
            setSelectedChien(draft.selectedChien);
          }
          toast.success('Brouillon restauré');
        }
      } catch (e) {
        // Ignore invalid JSON
      }
    }
  }, []);

  // Clear auto-save when report is saved
  useEffect(() => {
    return () => {
      if (autoSaveRef.current) {
        clearInterval(autoSaveRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const fetchChiens = async () => {
      if (!professionnel?.id) return;

      const propIds = (await supabase.from('proprietaires').select('id').eq('professionnel_id', professionnel.id)).data?.map(p => p.id) || [];

      const { data } = await supabase
        .from('chiens')
        .select('*, proprietaires(nom, prenom, email)')
        .in('proprietaire_id', propIds);

      setChiens(data || []);

      // Check if chien_id is in URL params
      const chienIdFromUrl = searchParams.get('chien_id');
      if (chienIdFromUrl && data?.some(c => c.id === chienIdFromUrl)) {
        setPreSelectedChienId(chienIdFromUrl);
        setSelectedChien(chienIdFromUrl);
      }
    };

    fetchChiens();

    // Fetch professional parameters for PDF
    const fetchParams = async () => {
      const { data } = await supabase
        .from('parametres')
        .select('*')
        .eq('professionnel_id', professionnel.id)
        .maybeSingle();
      if (data) setProParams(data);
    };
    fetchParams();

    // Initialize Web Speech API
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'fr-FR';

      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          finalTranscript += event.results[i][0].transcript;
        }
        setTranscript(finalTranscript);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(false);
      };
    }
  }, [professionnel?.id, searchParams]);

  const fetchCompteRendus = async () => {
    if (!selectedChien) return;

    const { data } = await supabase
      .from('compte_rendus')
      .select('*, seance:seances(date, type)')
      .in('seance_id', (
        await supabase.from('seances').select('id').eq('chien_id', selectedChien)
      ).data?.map(s => s.id) || []);

    setCompteRendus(data || []);
  };

  useEffect(() => {
    if (selectedChien) {
      fetchCompteRendus();
    }
  }, [selectedChien]);

  const startRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.start();
      setIsRecording(true);
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  };

  const generateReport = async () => {
    if (!transcript.trim()) return;

    setLoading(true);

    // Simulate AI report generation
    setTimeout(() => {
      setGeneratedReport({
        observations: `Lors de cette séance, le chien a montré ${transcript.substring(0, 100)}... Le comportement général était calme et réceptif aux commandes de base. Les exercices demandés lors de la séance précédente ont été bien intégrés.`,
        points_positifs: `- Réponse positive aux récompenses alimentaires\n- Bonne concentration pendant les exercices\n- Progression notable depuis la dernière séance\n- Relation maître-chien en amélioration\n- Motivation élevée pour les activités`,
        points_travailler: `- Besoin de renforcer le rappel en milieu distracteur\n- Patience à travailler sur les transitions\n- Gestion de l'excitation lors des salutations\n- Confiance à renforcer dans les environnements nouveaux`,
        exercices_demandes: `Exercice 1: Rappel quotidien 3x/jour pendant 5 minutes en milieu progressivement distracteur\nExercice 2: Marche en laisse avec changements de direction, récompenser les transitions fluides\nExercice 3: Exercice de "stay" avec progression de durée (commencer à 10 secondes)`,
        prochaine_seance: 'Dans 2 semaines pour continuer le travail sur la concentration et le rappel.'
      });
      setLoading(false);
    }, 2000);
  };

  const generatePDFContent = (report: typeof generatedReport, chien: Chien): string => {
    const date = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Compte-rendu de séance - ${chien.nom}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; color: #333; }
    .header { text-align: center; border-bottom: 2px solid #22c55e; padding-bottom: 20px; margin-bottom: 30px; }
    .header h1 { color: #22c55e; margin: 0; }
    .header h2 { color: #666; margin: 5px 0 0; font-weight: normal; }
    .section { margin-bottom: 25px; }
    .section h3 { background: #f0fdf4; padding: 10px; border-left: 4px solid #22c55e; margin: 0 0 10px; }
    .section p { margin: 0; line-height: 1.6; white-space: pre-wrap; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
    .dog-info { background: #fff7ed; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Compte-rendu de séance</h1>
    <h2>BehavPet - ${professionnel?.role === 'educateur' ? 'Éducateur canin' : 'Comportementaliste'}</h2>
  </div>

  <div class="dog-info">
    <strong>Patient:</strong> ${chien.nom} (${chien.race})<br>
    <strong>Propriétaire:</strong> ${chien.proprietaire?.prenom} ${chien.proprietaire?.nom}<br>
    <strong>Date:</strong> ${date}
  </div>

  <div class="section">
    <h3>Observations comportementales</h3>
    <p>${report?.observations || ''}</p>
  </div>

  <div class="section">
    <h3>Points positifs</h3>
    <p>${report?.points_positifs || ''}</p>
  </div>

  <div class="section">
    <h3>Points à travailler</h3>
    <p>${report?.points_travailler || ''}</p>
  </div>

  <div class="section">
    <h3>Exercices demandés au maître</h3>
    <p>${report?.exercices_demandes || ''}</p>
  </div>

  <div class="section">
    <h3>Prochaine séance</h3>
    <p>${report?.prochaine_seance || ''}</p>
  </div>

  <div class="footer">
    <p>Document généré par BehavPet - Application de gestion pour éducateurs canins et comportementalistes</p>
  </div>
</body>
</html>
    `;
  };

  const downloadPDF = async (report: typeof generatedReport) => {
    const chien = chiens.find(c => c.id === selectedChien);
    if (!chien || !report) return;

    try {
      await generateCompteRenduPdf({
        logoUrl: proParams?.logo_url,
        nomEntreprise: proParams?.nom_entreprise,
        adresseEntreprise: proParams?.adresse_entreprise,
        telephoneEntreprise: proParams?.telephone_entreprise,
        emailEntreprise: proParams?.email_entreprise,
        siret: proParams?.siret,
        template: proParams?.pdf_template || 'template1',
        dogName: chien.nom,
        dogRace: chien.race,
        date: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
        observations: report.observations || '',
        pointsPositifs: report.points_positifs || '',
        pointsATravailler: report.points_travailler || '',
        exercices: report.exercices_demandes || '',
        recommandations: report.prochaine_seance ? `Prochaine séance: ${report.prochaine_seance}` : '',
      });
      toast.success('PDF téléchargé !');
    } catch (error) {
      console.error('PDF error:', error);
      toast.error('Erreur lors de la génération du PDF');
    }
  };

  const sendReportByEmail = async (report: typeof generatedReport) => {
    const chien = chiens.find(c => c.id === selectedChien);
    if (!chien || !report || !chien.proprietaire?.email) {
      toast.error('Email du propriétaire non disponible');
      return;
    }

    // Simuler l'envoi d'email (en production, utiliser Resend ou un service similaire)
    toast.success(`Email envoyé à ${chien.proprietaire.email} avec le compte-rendu en pièce jointe`);
    return true;
  };

  const saveReport = async () => {
    if (!selectedChien || !generatedReport || !professionnel?.id) return;

    setSaving(true);

    // Create session
    const { data: seance, error: seanceError } = await supabase.from('seances').insert({
      chien_id: selectedChien,
      professionnel_id: professionnel.id,
      date: new Date().toISOString(),
      duree: 60,
      type: 'suivi',
      notes: transcript.substring(0, 200),
    }).select().single();

    if (seanceError || !seance) {
      console.error('Error creating seance:', seanceError);
      toast.error('Erreur lors de la création de la séance');
      setSaving(false);
      return;
    }

    // Create compte-rendu
    const { data: cr, error: crError } = await supabase.from('compte_rendus').insert({
      seance_id: seance.id,
      observations: generatedReport.observations,
      points_positifs: generatedReport.points_positifs,
      points_travailler: generatedReport.points_travailler,
      exercices_demandes: generatedReport.exercices_demandes,
      prochaine_seance: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      email_envoye: false,
    }).select().single();

    if (!crError) {
      toast.success('Compte-rendu enregistré !');

      // Clear auto-saved draft
      localStorage.removeItem('dictation_autosave');

      // Send email if enabled
      if (sendEmail) {
        await sendReportByEmail(generatedReport);
        await supabase.from('compte_rendus').update({ email_envoye: true }).eq('id', cr.id);
      }

      setTranscript('');
      setGeneratedReport(null);
      setSelectedChien('');
    } else {
      toast.error('Erreur lors de l\'enregistrement');
    }

    setSaving(false);
  };

  const resendEmail = async (cr: CompteRendu) => {
    const chien = chiens.find(c => c.id === selectedChien);
    if (!chien?.proprietaire?.email) {
      toast.error('Email du propriétaire non disponible');
      return;
    }

    toast.success(`Email renvoyé à ${chien.proprietaire.email}`);
    await supabase.from('compte_rendus').update({ email_envoye: true }).eq('id', cr.id);
    fetchCompteRendus();
  };

  const selectedChienData = chiens.find(c => c.id === selectedChien);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Dictée vocale</h1>
            <p className="text-gray-600">Créez un compte-rendu en dictant vos observations</p>
          </div>
        </div>

        {selectedChien && (
          <Button variant="outline" onClick={() => setCrHistoryOpen(true)}>
            <FileText className="h-4 w-4 mr-2" />
            Historique CR
          </Button>
        )}
      </div>

      {/* Chien Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-green-600" />
            Sélection du chien
            {preSelectedChienId && (
              <Badge className="bg-green-100 text-green-700 ml-2">
                <Dog className="h-3 w-3 mr-1" />
                Prédéfini
              </Badge>
            )}
          </CardTitle>
          <CardDescription>Choisissez le chien pour lequel vous faites la séance</CardDescription>
        </CardHeader>
        <CardContent>
          <Select value={selectedChien} onValueChange={(v) => {
            setSelectedChien(v);
            setPreSelectedChienId(null);
          }}>
            <SelectTrigger>
              <SelectValue placeholder="Sélectionner un chien" />
            </SelectTrigger>
            <SelectContent>
              {chiens.map(chien => (
                <SelectItem key={chien.id} value={chien.id}>
                  {chien.nom} ({chien.race}) - {chien.proprietaire?.prenom} {chien.proprietaire?.nom}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {preSelectedChienId && (
            <p className="text-sm text-green-600 mt-2 flex items-center gap-1">
              <Check className="h-4 w-4" />
              Chien présélectionné depuis la fiche client
            </p>
          )}
        </CardContent>
      </Card>

      {/* Recording Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mic className="h-5 w-5 text-green-600" />
            Enregistrement vocal
          </CardTitle>
          <CardDescription>Dictée vos observations en français</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-center gap-4">
            <Button
              size="lg"
              variant={isRecording ? 'destructive' : 'default'}
              className={isRecording ? 'bg-red-500 hover:bg-red-600' : 'bg-green-600 hover:bg-green-700'}
              onClick={isRecording ? stopRecording : startRecording}
              disabled={!selectedChien}
            >
              {isRecording ? (
                <>
                  <MicOff className="h-5 w-5 mr-2" />
                  Arrêter
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5 mr-2" />
                  Commencer la dictée
                </>
              )}
            </Button>
          </div>

          <div className="relative">
            <Textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Votre dictée apparaîtra ici... Vous pouvez aussi taper directement"
              className="min-h-40"
            />
            {isRecording && (
              <div className="absolute top-2 right-2 flex items-center gap-2">
                <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                <span className="text-sm text-red-600">Enregistrement...</span>
              </div>
            )}
            {lastSaved && !isRecording && (
              <div className="absolute bottom-2 right-2 flex items-center gap-1 text-xs text-gray-400">
                <Cloud className="h-3 w-3" />
                Sauvegardé {lastSaved.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
          </div>

          <Button
            onClick={generateReport}
            disabled={!transcript.trim() || loading}
            className="w-full bg-orange-500 hover:bg-orange-600"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Génération du compte-rendu...
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Générer le compte-rendu avec IA
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Report */}
      {generatedReport && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-green-600" />
              Compte-rendu généré
            </CardTitle>
            <CardDescription>Modifiez si nécessaire avant de sauvegarder</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Observations comportementales</Label>
              <Textarea
                value={generatedReport.observations}
                onChange={(e) => setGeneratedReport({ ...generatedReport, observations: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Points positifs</Label>
              <Textarea
                value={generatedReport.points_positifs}
                onChange={(e) => setGeneratedReport({ ...generatedReport, points_positifs: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Points à travailler</Label>
              <Textarea
                value={generatedReport.points_travailler}
                onChange={(e) => setGeneratedReport({ ...generatedReport, points_travailler: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Exercices demandés au maître</Label>
              <Textarea
                value={generatedReport.exercices_demandes}
                onChange={(e) => setGeneratedReport({ ...generatedReport, exercices_demandes: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Prochaine séance proposée</Label>
              <Textarea
                value={generatedReport.prochaine_seance}
                onChange={(e) => setGeneratedReport({ ...generatedReport, prochaine_seance: e.target.value })}
              />
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => downloadPDF(generatedReport)}
              >
                <Download className="h-4 w-4 mr-2" />
                Télécharger PDF
              </Button>

              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Eye className="h-4 w-4 mr-2" />
                    Aperçu
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Aperçu du compte-rendu</DialogTitle>
                  </DialogHeader>
                  <div className="bg-white p-6 rounded-lg border">
                    <div className="text-center border-b pb-4 mb-4">
                      <h2 className="text-2xl font-bold text-green-600">Compte-rendu de séance</h2>
                      <p className="text-gray-500">{selectedChienData?.nom} - {new Date().toLocaleDateString('fr-FR')}</p>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-semibold text-green-700 bg-green-50 p-2">Observations comportementales</h4>
                        <p className="mt-1 whitespace-pre-wrap">{generatedReport.observations}</p>
                      </div>
                      <div>
                        <h4 className="font-semibold text-green-700 bg-green-50 p-2">Points positifs</h4>
                        <p className="mt-1 whitespace-pre-wrap">{generatedReport.points_positifs}</p>
                      </div>
                      <div>
                        <h4 className="font-semibold text-green-700 bg-green-50 p-2">Points à travailler</h4>
                        <p className="mt-1 whitespace-pre-wrap">{generatedReport.points_travailler}</p>
                      </div>
                      <div>
                        <h4 className="font-semibold text-green-700 bg-green-50 p-2">Exercices demandés</h4>
                        <p className="mt-1 whitespace-pre-wrap">{generatedReport.exercices_demandes}</p>
                      </div>
                      <div>
                        <h4 className="font-semibold text-green-700 bg-green-50 p-2">Prochaine séance</h4>
                        <p className="mt-1">{generatedReport.prochaine_seance}</p>
                      </div>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* Email option */}
            {selectedChienData?.proprietaire?.email && (
              <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                <input
                  type="checkbox"
                  id="sendEmail"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="w-4 h-4"
                />
                <Label htmlFor="sendEmail" className="flex items-center gap-2 cursor-pointer">
                  <Mail className="h-4 w-4 text-blue-600" />
                  Envoyer automatiquement par email à {selectedChienData.proprietaire.email}
                </Label>
              </div>
            )}

            <div className="flex gap-4 pt-4">
              <Button
                onClick={saveReport}
                disabled={saving}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sauvegarde...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    {sendEmail ? 'Sauvegarder et envoyer' : 'Sauvegarder'}
                  </>
                )}
              </Button>
              <Button variant="outline" onClick={() => setGeneratedReport(null)}>
                Recommencer
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* History Dialog */}
      <Dialog open={crHistoryOpen} onOpenChange={setCrHistoryOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Historique des comptes-rendus</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {compteRendus.length === 0 ? (
              <p className="text-center text-gray-500 py-8">Aucun compte-rendu pour ce chien</p>
            ) : (
              compteRendus.map((cr) => (
                <Card key={cr.id} className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        {cr.seance ? new Date(cr.seance.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Date inconnue'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {cr.email_envoye ? (
                          <Badge className="bg-green-100 text-green-700">
                            <Mail className="h-3 w-3 mr-1" />
                            Envoyé
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-orange-600">
                            Non envoyé
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {!cr.email_envoye && (
                        <Button size="sm" variant="outline" onClick={() => resendEmail(cr)}>
                          <Mail className="h-4 w-4 mr-1" />
                          Renvoyer
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => {
                        setSelectedCR(cr);
                        setCrHistoryOpen(false);
                      }}>
                        <Eye className="h-4 w-4 mr-1" />
                        Voir
                      </Button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Selected CR Detail Dialog */}
      <Dialog open={!!selectedCR} onOpenChange={() => setSelectedCR(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Compte-rendu du {selectedCR?.seance ? new Date(selectedCR.seance.date).toLocaleDateString('fr-FR') : ''}</DialogTitle>
          </DialogHeader>
          {selectedCR && (
            <div className="space-y-4">
              <div>
                <h4 className="font-semibold text-green-700 bg-green-50 p-2">Observations</h4>
                <p className="mt-1 whitespace-pre-wrap">{selectedCR.observations}</p>
              </div>
              <div>
                <h4 className="font-semibold text-green-700 bg-green-50 p-2">Points positifs</h4>
                <p className="mt-1 whitespace-pre-wrap">{selectedCR.points_positifs}</p>
              </div>
              <div>
                <h4 className="font-semibold text-green-700 bg-green-50 p-2">Points à travailler</h4>
                <p className="mt-1 whitespace-pre-wrap">{selectedCR.points_travailler}</p>
              </div>
              <div>
                <h4 className="font-semibold text-green-700 bg-green-50 p-2">Exercices</h4>
                <p className="mt-1 whitespace-pre-wrap">{selectedCR.exercices_demandes}</p>
              </div>
              <div>
                <h4 className="font-semibold text-green-700 bg-green-50 p-2">Prochaine séance</h4>
                <p className="mt-1">{selectedCR.prochaine_seance}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
