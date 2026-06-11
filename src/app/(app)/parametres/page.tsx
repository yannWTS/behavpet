'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Settings, User, Palette, Building, Loader2, Save, Download, Database, Shield, Upload, Image, FileText, Phone } from 'lucide-react';
import toast from 'react-hot-toast';

interface Parametres {
  id: string;
  professionnel_id: string;
  nom_entreprise: string;
  adresse_entreprise: string;
  telephone_entreprise: string;
  email_entreprise: string;
  siret: string;
  logo_url: string;
  couleur_principale: string;
  couleur_secondaire: string;
  pdf_template: string;
}

interface ExportData {
  proprietaires: any[];
  chiens: any[];
  seances: any[];
  compte_rendus: any[];
  evaluations: any[];
  programmes: any[];
  rendez_vous: any[];
  factures: any[];
}

export default function ParametresPage() {
  const { professionnel } = useAuth();
  const [parametres, setParametres] = useState<Parametres | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    email: '',
    nom_entreprise: '',
    adresse_entreprise: '',
    telephone_entreprise: '',
    email_entreprise: '',
    siret: '',
    logo_url: '',
    couleur_principale: '#0F766E',
    couleur_secondaire: '#D97706',
    pdf_template: 'template1',
  });
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!professionnel?.id) return;

      const { data: params } = await supabase
        .from('parametres')
        .select('*')
        .eq('professionnel_id', professionnel.id)
        .maybeSingle();

      if (params) {
        setParametres(params);
        setFormData({
          nom: professionnel.nom,
          prenom: professionnel.prenom,
          email: professionnel.email,
          nom_entreprise: params.nom_entreprise || '',
          adresse_entreprise: params.adresse_entreprise || '',
          telephone_entreprise: params.telephone_entreprise || '',
          email_entreprise: params.email_entreprise || '',
          siret: params.siret || '',
          logo_url: params.logo_url || '',
          couleur_principale: params.couleur_principale || '#0F766E',
          couleur_secondaire: params.couleur_secondaire || '#D97706',
          pdf_template: params.pdf_template || 'template1',
        });
        if (params.logo_url) setLogoPreview(params.logo_url);
      }
      setLoading(false);
    };

    fetchData();
  }, [professionnel?.id]);

  const handleSave = async () => {
    if (!professionnel?.id) return;

    setSaving(true);

    await supabase
      .from('professionnels')
      .update({ nom: formData.nom, prenom: formData.prenom })
      .eq('id', professionnel.id);

    if (parametres) {
      await supabase
        .from('parametres')
        .update({
          nom_entreprise: formData.nom_entreprise,
          adresse_entreprise: formData.adresse_entreprise,
          telephone_entreprise: formData.telephone_entreprise,
          email_entreprise: formData.email_entreprise,
          siret: formData.siret,
          logo_url: formData.logo_url,
          couleur_principale: formData.couleur_principale,
          couleur_secondaire: formData.couleur_secondaire,
          pdf_template: formData.pdf_template,
        })
        .eq('id', parametres.id);
    } else {
      await supabase.from('parametres').insert({
        professionnel_id: professionnel.id,
        nom_entreprise: formData.nom_entreprise,
        adresse_entreprise: formData.adresse_entreprise,
        telephone_entreprise: formData.telephone_entreprise,
        email_entreprise: formData.email_entreprise,
        siret: formData.siret,
        logo_url: formData.logo_url,
        couleur_principale: formData.couleur_principale,
        couleur_secondaire: formData.couleur_secondaire,
        pdf_template: formData.pdf_template,
      });
    }

    toast.success('Paramètres enregistrés');
    setSaving(false);
    window.location.reload();
  };

  // Compress and upload logo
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

          let qualityLevel = quality;
          let dataUrl = canvas.toDataURL('image/png', qualityLevel);

          while (dataUrl.length > 500000 && qualityLevel > 0.1) {
            qualityLevel -= 0.1;
            dataUrl = canvas.toDataURL('image/png', qualityLevel);
          }

          resolve(dataUrl);
        };
      };
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !professionnel?.id) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez sélectionner une image');
      return;
    }

    setUploadingLogo(true);

    try {
      const compressedDataUrl = await compressImage(file, 300, 150, 0.8);
      setLogoPreview(compressedDataUrl);
      setFormData({ ...formData, logo_url: compressedDataUrl });
      toast.success('Logo uploadé');
    } catch (err) {
      toast.error('Erreur lors de l\'upload du logo');
      console.error(err);
    } finally {
      setUploadingLogo(false);
    }
  };

  const convertToCSV = (data: any[], headers: string[]): string => {
    if (data.length === 0) return headers.join(',') + '\n';

    const headerRow = headers.join(',');
    const rows = data.map(row => {
      return headers.map(header => {
        const key = header.toLowerCase().replace(/ /g, '_');
        let value = row[key] ?? '';
        // Escape commas and quotes
        if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
          value = `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      }).join(',');
    });

    return [headerRow, ...rows].join('\n');
  };

  const exportAllData = async () => {
    if (!professionnel?.id) return;

    setExporting(true);
    toast.loading('Export en cours...', { id: 'export' });

    try {
      const propIds = (await supabase.from('proprietaires').select('id').eq('professionnel_id', professionnel.id)).data?.map(p => p.id) || [];
      const dogIds = (await supabase.from('chiens').select('id').in('proprietaire_id', propIds)).data?.map(d => d.id) || [];

      const [
        proprietaires,
        chiens,
        seances,
        compteRendus,
        evaluations,
        programmes,
        rendezVous,
        factures,
      ] = await Promise.all([
        supabase.from('proprietaires').select('*').eq('professionnel_id', professionnel.id),
        supabase.from('chiens').select('*').in('proprietaire_id', propIds),
        supabase.from('seances').select('*').in('chien_id', dogIds),
        supabase.from('compte_rendus').select('*').in('seance_id', (await supabase.from('seances').select('id').in('chien_id', dogIds)).data?.map(s => s.id) || []),
        supabase.from('evaluations').select('*').in('chien_id', dogIds),
        supabase.from('programmes').select('*').in('chien_id', dogIds),
        supabase.from('rendez_vous').select('*').eq('professionnel_id', professionnel.id),
        supabase.from('factures').select('*').eq('professionnel_id', professionnel.id),
      ]);

      const data: ExportData = {
        proprietaires: proprietaires.data || [],
        chiens: chiens.data || [],
        seances: seances.data || [],
        compte_rendus: compteRendus.data || [],
        evaluations: evaluations.data || [],
        programmes: programmes.data || [],
        rendez_vous: rendezVous.data || [],
        factures: factures.data || [],
      };

      // Create ZIP-like download with multiple CSV files
      const timestamp = new Date().toISOString().split('T')[0];
      let downloadContent = '';

      // Add each table as CSV
      downloadContent += `=== PROPRIETAIRES ===\n${convertToCSV(data.proprietaires, ['ID', 'Nom', 'Prenom', 'Telephone', 'Email', 'Adresse', 'Notes', 'Cree le'])}\n\n`;
      downloadContent += `=== CHIENS ===\n${convertToCSV(data.chiens, ['ID', 'Proprietaire ID', 'Nom', 'Race', 'Age', 'Sexe', 'Poids', 'Antecedents Medicaux', 'Cree le'])}\n\n`;
      downloadContent += `=== SEANCES ===\n${convertToCSV(data.seances, ['ID', 'Chien ID', 'Professionnel ID', 'Date', 'Duree', 'Type', 'Notes', 'Cree le'])}\n\n`;
      downloadContent += `=== COMPTE_RENDUS ===\n${convertToCSV(data.compte_rendus, ['ID', 'Seance ID', 'Observations', 'Points Positifs', 'Points Travailler', 'Exercices Demandes', 'Prochaine Seance', 'Email Envoye', 'Cree le'])}\n\n`;
      downloadContent += `=== EVALUATIONS ===\n${convertToCSV(data.evaluations, ['ID', 'Chien ID', 'Seance ID', 'Peur Anxiete', 'Reactivite', ' Obeissance', 'Sociabilite', 'Notes Libres', 'Cree le'])}\n\n`;
      downloadContent += `=== PROGRAMMES ===\n${convertToCSV(data.programmes, ['ID', 'Chien ID', 'Titre', 'Description', 'Cree le'])}\n\n`;
      downloadContent += `=== RENDEZ_VOUS ===\n${convertToCSV(data.rendez_vous, ['ID', 'Proprietaire ID', 'Chien ID', 'Professionnel ID', 'Date Heure', 'Duree', 'Type', 'Statut', 'Rappel Envoye', 'Notes', 'Cree le'])}\n\n`;
      downloadContent += `=== FACTURES ===\n${convertToCSV(data.factures, ['ID', 'Proprietaire ID', 'Professionnel ID', 'Numero', 'Montant', 'Statut', 'Date Emission', 'Date Echeance', 'Description', 'Cree le'])}\n\n`;

      const blob = new Blob([downloadContent], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `behavpet_export_${timestamp}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setLastExport(new Date().toISOString());
      toast.success(`Export terminé ! ${data.proprietaires.length} clients exportés.`, { id: 'export' });
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Erreur lors de l\'export', { id: 'export' });
    }

    setExporting(false);
  };

  if (loading) {
    return <div className="animate-pulse">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Paramètres</h1>
        <p className="text-gray-600">Configurez votre compte et vos préférences</p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList>
          <TabsTrigger value="profile">
            <User className="h-4 w-4 mr-2" />
            Profil
          </TabsTrigger>
          <TabsTrigger value="entreprise">
            <Building className="h-4 w-4 mr-2" />
            Entreprise
          </TabsTrigger>
          <TabsTrigger value="apparence">
            <Palette className="h-4 w-4 mr-2" />
            Apparence
          </TabsTrigger>
          <TabsTrigger value="rgpd">
            <Shield className="h-4 w-4 mr-2" />
            RGPD
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-green-600" />
                Informations personnelles
              </CardTitle>
              <CardDescription>Modifiez vos informations de profil</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nom">Nom</Label>
                  <Input
                    id="nom"
                    value={formData.nom}
                    onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="prenom">Prénom</Label>
                  <Input
                    id="prenom"
                    value={formData.prenom}
                    onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  disabled
                  className="bg-gray-100"
                />
                <p className="text-xs text-gray-500">L'email ne peut pas être modifié</p>
              </div>

              <div className="pt-4">
                <h3 className="font-medium mb-3">Type de compte</h3>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="font-medium">
                    {professionnel?.role === 'educateur' ? 'Éducateur canin' : 'Comportementaliste'}
                  </p>
                  <p className="text-sm text-gray-500">
                    {professionnel?.role === 'educateur'
                      ? 'Vous accompagnez les propriétaires dans l\'éducation de base de leurs chiens.'
                      : 'Vous intervenez sur les troubles du comportement et les problématiques comportementales.'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="entreprise" className="mt-6 space-y-6">
          {/* Logo Upload */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Image className="h-5 w-5 text-teal-600" />
                Logo
              </CardTitle>
              <CardDescription>Ajoutez votre logo pour les exports PDF</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-6">
                <div className="w-32 h-20 bg-gray-100 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo" className="max-w-full max-h-full object-contain" />
                  ) : (
                    <Image className="h-8 w-8 text-gray-400" />
                  )}
                </div>
                <div className="flex-1">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                  <Button
                    variant="outline"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={uploadingLogo}
                  >
                    {uploadingLogo ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    {logoPreview ? 'Changer le logo' : 'Ajouter un logo'}
                  </Button>
                  <p className="text-xs text-gray-500 mt-2">PNG, JPG ou GIF. Max 300x150px.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contact Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Phone className="h-5 w-5 text-teal-600" />
                Coordonnées
              </CardTitle>
              <CardDescription>Ces informations apparaîtront sur vos documents PDF</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nom_entreprise">Nom de l'entreprise</Label>
                <Input
                  id="nom_entreprise"
                  value={formData.nom_entreprise}
                  onChange={(e) => setFormData({ ...formData, nom_entreprise: e.target.value })}
                  placeholder="Mon Établissement Canin"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="telephone_entreprise">Téléphone</Label>
                  <Input
                    id="telephone_entreprise"
                    value={formData.telephone_entreprise}
                    onChange={(e) => setFormData({ ...formData, telephone_entreprise: e.target.value })}
                    placeholder="06 12 34 56 78"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email_entreprise">Email</Label>
                  <Input
                    id="email_entreprise"
                    type="email"
                    value={formData.email_entreprise}
                    onChange={(e) => setFormData({ ...formData, email_entreprise: e.target.value })}
                    placeholder="contact@monentreprise.fr"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="adresse_entreprise">Adresse</Label>
                <Input
                  id="adresse_entreprise"
                  value={formData.adresse_entreprise}
                  onChange={(e) => setFormData({ ...formData, adresse_entreprise: e.target.value })}
                  placeholder="123 rue des Animaux, 75001 Paris"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="siret">SIRET</Label>
                <Input
                  id="siret"
                  value={formData.siret}
                  onChange={(e) => setFormData({ ...formData, siret: e.target.value })}
                  placeholder="123 456 789 00000"
                  maxLength={14}
                />
              </div>
            </CardContent>
          </Card>

          {/* PDF Template */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-teal-600" />
                Template PDF
              </CardTitle>
              <CardDescription>Choisissez le style de vos comptes-rendus exportés</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div
                  className={`p-4 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.pdf_template === 'template1'
                      ? 'border-teal-500 bg-teal-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setFormData({ ...formData, pdf_template: 'template1' })}
                >
                  <div className="aspect-[3/4] bg-white border rounded-lg p-2 mb-2 flex items-center justify-center">
                    <div className="w-full">
                      <div className="h-4 bg-teal-200 rounded mb-1"></div>
                      <div className="h-2 bg-gray-200 rounded mb-3"></div>
                      <div className="h-2 bg-gray-100 rounded mb-0.5"></div>
                      <div className="h-2 bg-gray-100 rounded mb-0.5"></div>
                      <div className="h-2 bg-gray-100 rounded"></div>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-center">Sobre</p>
                </div>

                <div
                  className={`p-4 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.pdf_template === 'template2'
                      ? 'border-teal-500 bg-teal-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setFormData({ ...formData, pdf_template: 'template2' })}
                >
                  <div className="aspect-[3/4] bg-gradient-to-b from-teal-500 to-teal-600 border rounded-lg p-2 mb-2 flex items-center justify-center">
                    <div className="w-full">
                      <div className="h-4 bg-white/80 rounded mb-1"></div>
                      <div className="h-2 bg-white/60 rounded mb-3"></div>
                      <div className="h-2 bg-white/40 rounded mb-0.5"></div>
                      <div className="h-2 bg-white/40 rounded mb-0.5"></div>
                      <div className="h-2 bg-white/40 rounded"></div>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-center">Moderne</p>
                </div>

                <div
                  className={`p-4 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.pdf_template === 'template3'
                      ? 'border-teal-500 bg-teal-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setFormData({ ...formData, pdf_template: 'template3' })}
                >
                  <div className="aspect-[3/4] bg-white border-2 border-amber-500 rounded-lg p-2 mb-2 flex items-center justify-center">
                    <div className="w-full">
                      <div className="h-4 bg-amber-500 rounded mb-1"></div>
                      <div className="h-2 bg-gray-200 rounded mb-3"></div>
                      <div className="h-2 bg-gray-100 rounded mb-0.5"></div>
                      <div className="h-2 bg-gray-100 rounded mb-0.5"></div>
                      <div className="h-2 bg-gray-100 rounded"></div>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-center">Accent doré</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="apparence" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-5 w-5 text-green-600" />
                Personnalisation
              </CardTitle>
              <CardDescription>Personnalisez les couleurs de votre interface</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Couleur principale</Label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={formData.couleur_principale}
                      onChange={(e) => setFormData({ ...formData, couleur_principale: e.target.value })}
                      className="w-12 h-12 rounded-lg cursor-pointer border-0"
                    />
                    <Input
                      value={formData.couleur_principale}
                      onChange={(e) => setFormData({ ...formData, couleur_principale: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                  <p className="text-xs text-gray-500">Utilisée pour les boutons et accents principaux</p>
                </div>

                <div className="space-y-2">
                  <Label>Couleur secondaire</Label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={formData.couleur_secondaire}
                      onChange={(e) => setFormData({ ...formData, couleur_secondaire: e.target.value })}
                      className="w-12 h-12 rounded-lg cursor-pointer border-0"
                    />
                    <Input
                      value={formData.couleur_secondaire}
                      onChange={(e) => setFormData({ ...formData, couleur_secondaire: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                  <p className="text-xs text-gray-500">Utilisée pour les éléments d'accentuation</p>
                </div>
              </div>

              <div className="pt-4">
                <Label>Aperçu</Label>
                <div className="p-6 bg-gray-50 rounded-lg mt-2">
                  <div className="flex items-center gap-4">
                    <Button style={{ backgroundColor: formData.couleur_principale }}>
                      Bouton principal
                    </Button>
                    <Button variant="outline" style={{ borderColor: formData.couleur_secondaire, color: formData.couleur_secondaire }}>
                      Bouton secondaire
                    </Button>
                    <Badge style={{ backgroundColor: formData.couleur_secondaire }}>
                      Badge
                    </Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rgpd" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-green-600" />
                Export des données (RGPD)
              </CardTitle>
              <CardDescription>
                Conformité au Règlement Général sur la Protection des Données. Exportez l'ensemble de vos données clients et séances.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="flex items-start gap-3">
                  <Database className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="font-medium text-blue-900">Données exportables</p>
                    <p className="text-sm text-blue-700 mt-1">
                      L'export inclut : Clients (propriétaires), Chiens, Séances, Comptes-rendus, Évaluations, Programmes, Rendez-vous et Factures.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium">Format d'export</p>
                    <p className="text-sm text-gray-500">Fichier texte structuré avec toutes les données en CSV</p>
                  </div>
                  <Badge>CSV / TXT</Badge>
                </div>

                {lastExport && (
                  <div className="p-3 bg-green-50 rounded-lg">
                    <p className="text-sm text-green-700">
                      Dernier export : {new Date(lastExport).toLocaleString('fr-FR')}
                    </p>
                  </div>
                )}

                <Button
                  onClick={exportAllData}
                  disabled={exporting}
                  className="w-full bg-green-600 hover:bg-green-700"
                >
                  {exporting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Export en cours...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      Exporter toutes mes données
                    </>
                  )}
                </Button>

                <p className="text-xs text-gray-500 text-center">
                  L'export est généré localement dans votre navigateur. Aucune donnée n'est envoyée à des serveurs externes.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-green-600 hover:bg-green-700"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Enregistrement...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Enregistrer les modifications
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
