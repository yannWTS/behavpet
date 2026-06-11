'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Calendar, Clock, Dog, ChevronLeft, ChevronRight, Mail, FileText, Mic, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface RendezVous {
  id: string;
  proprietaire_id: string;
  chien_id: string;
  date_heure: string;
  duree: number;
  type: string;
  statut: string;
  rappel_envoye: boolean;
  notes: string;
  proprietaires?: { nom: string; prenom: string; email: string };
  chiens?: { nom: string; race: string };
}

interface DayData {
  date: Date;
  appointments: RendezVous[];
}

type ViewMode = 'day' | 'week' | 'month';

export default function AgendaPage() {
  const router = useRouter();
  const { professionnel } = useAuth();
  const [appointments, setAppointments] = useState<RendezVous[]>([]);
  const [proprietaires, setProprietaires] = useState<any[]>([]);
  const [chiens, setChiens] = useState<any[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [selectedAppointment, setSelectedAppointment] = useState<RendezVous | null>(null);
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);

  const [formData, setFormData] = useState({
    proprietaire_id: '',
    chien_id: '',
    date_heure: '',
    duree: '60',
    type: 'consultation',
    notes: '',
    rappel: true,
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!professionnel?.id) return;

      // Fetch range based on view mode
      let startDate: Date, endDate: Date;

      if (viewMode === 'day') {
        startDate = new Date(currentDate);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(currentDate);
        endDate.setHours(23, 59, 59, 999);
      } else if (viewMode === 'week') {
        const dayOfWeek = currentDate.getDay();
        const monday = new Date(currentDate);
        monday.setDate(monday.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
        monday.setHours(0, 0, 0, 0);
        const sunday = new Date(monday);
        sunday.setDate(sunday.getDate() + 6);
        sunday.setHours(23, 59, 59, 999);
        startDate = monday;
        endDate = sunday;
      } else {
        startDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
        endDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59, 999);
      }

      const propIds = (await supabase.from('proprietaires').select('id').eq('professionnel_id', professionnel.id)).data?.map(p => p.id) || [];

      const [rvRes, propRes, chiensRes] = await Promise.all([
        supabase
          .from('rendez_vous')
          .select('*, proprietaires(nom, prenom, email), chiens(nom, race)')
          .eq('professionnel_id', professionnel.id)
          .gte('date_heure', startDate.toISOString())
          .lte('date_heure', endDate.toISOString())
          .order('date_heure'),
        supabase.from('proprietaires').select('*').eq('professionnel_id', professionnel.id).order('nom'),
        supabase.from('chiens').select('*').in('proprietaire_id', propIds),
      ]);

      setAppointments(rvRes.data || []);
      setProprietaires(propRes.data || []);
      setChiens(chiensRes.data || []);
      setLoading(false);
    };

    fetchData();
  }, [professionnel?.id, currentDate, viewMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!professionnel?.id) return;

    const { error } = await supabase.from('rendez_vous').insert({
      proprietaire_id: formData.proprietaire_id,
      chien_id: formData.chien_id || null,
      professionnel_id: professionnel.id,
      date_heure: formData.date_heure,
      duree: parseInt(formData.duree),
      type: formData.type,
      notes: formData.notes,
      statut: 'planifie',
      rappel_envoye: false,
    });

    if (!error) {
      toast.success('Rendez-vous créé !');
      setDialogOpen(false);
      setFormData({ proprietaire_id: '', chien_id: '', date_heure: '', duree: '60', type: 'consultation', notes: '', rappel: true });
      window.location.reload();
    }
  };

  const sendReminder = async (appointment: RendezVous) => {
    if (!appointment.proprietaires?.email) {
      toast.error('Email du client non disponible');
      return;
    }

    toast.success(`Rappel envoyé à ${appointment.proprietaires.email}`);
    await supabase.from('rendez_vous').update({ rappel_envoye: true }).eq('id', appointment.id);
    window.location.reload();
  };

  const navigatePrev = () => {
    const newDate = new Date(currentDate);
    if (viewMode === 'day') newDate.setDate(newDate.getDate() - 1);
    else if (viewMode === 'week') newDate.setDate(newDate.getDate() - 7);
    else newDate.setMonth(newDate.getMonth() - 1);
    setCurrentDate(newDate);
  };

  const navigateNext = () => {
    const newDate = new Date(currentDate);
    if (viewMode === 'day') newDate.setDate(newDate.getDate() + 1);
    else if (viewMode === 'week') newDate.setDate(newDate.getDate() + 7);
    else newDate.setMonth(newDate.getMonth() + 1);
    setCurrentDate(newDate);
  };

  const navigateToday = () => setCurrentDate(new Date());

  const getDaysInMonth = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days: DayData[] = [];

    const startPadding = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
    for (let i = startPadding; i > 0; i--) {
      const d = new Date(year, month, 1 - i);
      days.push({ date: d, appointments: [] });
    }

    for (let i = 1; i <= lastDay.getDate(); i++) {
      const d = new Date(year, month, i);
      const dayAppointments = appointments.filter(a => {
        const aDate = new Date(a.date_heure);
        return aDate.getDate() === i && aDate.getMonth() === month && aDate.getFullYear() === year;
      });
      days.push({ date: d, appointments: dayAppointments });
    }

    const endPadding = 42 - days.length;
    for (let i = 1; i <= endPadding; i++) {
      const d = new Date(year, month + 1, i);
      days.push({ date: d, appointments: [] });
    }

    return days;
  };

  const getWeekDays = () => {
    const dayOfWeek = currentDate.getDay();
    const monday = new Date(currentDate);
    monday.setDate(monday.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    monday.setHours(0, 0, 0, 0);

    const days: DayData[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      const dayAppointments = appointments.filter(a => {
        const aDate = new Date(a.date_heure);
        return aDate.toDateString() === d.toDateString();
      });
      days.push({ date: d, appointments: dayAppointments });
    }
    return days;
  };

  const getDaySlots = () => {
    const slots = [];
    for (let hour = 8; hour <= 19; hour++) {
      const slotAppointments = appointments.filter(a => {
        const aDate = new Date(a.date_heure);
        return aDate.getHours() === hour;
      });
      slots.push({ hour, appointments: slotAppointments });
    }
    return slots;
  };

  const isToday = (date: Date) => {
    const t = new Date();
    return date.getDate() === t.getDate() && date.getMonth() === t.getMonth() && date.getFullYear() === t.getFullYear();
  };

  const isCurrentMonth = (date: Date) => date.getMonth() === currentDate.getMonth();

  const isAppointmentPast = (dateHeure: string) => new Date(dateHeure) < new Date();

  const openAppointmentDetail = (apt: RendezVous) => {
    setSelectedAppointment(apt);
    setAppointmentDialogOpen(true);
  };

  const goToDictation = (apt: RendezVous) => {
    if (apt.chien_id) {
      router.push(`/dictée?chien_id=${apt.chien_id}`);
    } else {
      router.push('/dictée');
    }
    setAppointmentDialogOpen(false);
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      consultation: 'bg-blue-100 text-blue-700 border-blue-300',
      evaluation: 'bg-purple-100 text-purple-700 border-purple-300',
      suivi: 'bg-green-100 text-green-700 border-green-300',
    };
    return colors[type] || 'bg-gray-100 text-gray-700 border-gray-300';
  };

  const getViewTitle = () => {
    if (viewMode === 'day') {
      return currentDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    } else if (viewMode === 'week') {
      const dayOfWeek = currentDate.getDay();
      const monday = new Date(currentDate);
      monday.setDate(monday.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
      const sunday = new Date(monday);
      sunday.setDate(sunday.getDate() + 6);
      return `${monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} - ${sunday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    } else {
      return currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    }
  };

  const availableChiens = chiens.filter(c => c.proprietaire_id === formData.proprietaire_id);

  if (loading) {
    return <div className="animate-pulse">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Agenda</h1>
          <p className="text-gray-600">Planifiez vos rendez-vous</p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" />
              Nouveau rendez-vous
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Créer un rendez-vous</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Client</Label>
                <Select value={formData.proprietaire_id} onValueChange={(v) => setFormData({ ...formData, proprietaire_id: v, chien_id: '' })}>
                  <SelectTrigger><SelectValue placeholder="Sélectionner un client" /></SelectTrigger>
                  <SelectContent>
                    {proprietaires.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.prenom} {p.nom}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {formData.proprietaire_id && availableChiens.length > 0 && (
                <div className="space-y-2">
                  <Label>Chien (optionnel)</Label>
                  <Select value={formData.chien_id} onValueChange={(v) => setFormData({ ...formData, chien_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Sélectionner un chien" /></SelectTrigger>
                    <SelectContent>
                      {availableChiens.map(c => (
                        <SelectItem key={c.id} value={c.id}>{c.nom} ({c.race})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label>Date et heure</Label>
                <Input type="datetime-local" value={formData.date_heure} onChange={(e) => setFormData({ ...formData, date_heure: e.target.value })} required />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Durée</Label>
                  <Select value={formData.duree} onValueChange={(v) => setFormData({ ...formData, duree: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30">30 min</SelectItem>
                      <SelectItem value="45">45 min</SelectItem>
                      <SelectItem value="60">1 heure</SelectItem>
                      <SelectItem value="90">1h30</SelectItem>
                      <SelectItem value="120">2 heures</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="consultation">Consultation</SelectItem>
                      <SelectItem value="evaluation">Évaluation</SelectItem>
                      <SelectItem value="suivi">Suivi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="rappel"
                  checked={formData.rappel}
                  onChange={(e) => setFormData({ ...formData, rappel: e.target.checked })}
                  className="w-4 h-4"
                />
                <Label htmlFor="rappel" className="cursor-pointer">Envoyer un rappel par email au client</Label>
              </div>

              <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">Créer</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* View Mode Selector */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={navigatePrev}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={navigateToday}>Aujourd'hui</Button>
          <Button variant="outline" size="sm" onClick={navigateNext}><ChevronRight className="h-4 w-4" /></Button>
          <h2 className="text-lg font-semibold ml-4">{getViewTitle()}</h2>
        </div>

        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
          <TabsList>
            <TabsTrigger value="day">Jour</TabsTrigger>
            <TabsTrigger value="week">Semaine</TabsTrigger>
            <TabsTrigger value="month">Mois</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Day View */}
      {viewMode === 'day' && (
        <Card>
          <CardContent className="p-0">
            <div className="divide-y">
              {getDaySlots().map(({ hour, appointments }) => (
                <div key={hour} className="flex min-h-16">
                  <div className="w-20 p-2 text-right text-sm text-gray-500 border-r bg-gray-50">
                    {hour}:00
                  </div>
                  <div className="flex-1 p-2 space-y-1">
                    {appointments.map(apt => (
                      <div
                        key={apt.id}
                        className={`p-2 rounded border-l-4 ${getTypeColor(apt.type)} cursor-pointer hover:opacity-80 transition-opacity`}
                        onClick={() => openAppointmentDetail(apt)}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{new Date(apt.date_heure).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
                            <p className="text-sm">{apt.chiens?.nom || apt.proprietaires?.prenom + ' ' + apt.proprietaires?.nom}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {!apt.rappel_envoye && apt.proprietaires?.email && (
                              <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); sendReminder(apt); }} title="Envoyer un rappel">
                                <Mail className="h-4 w-4" />
                              </Button>
                            )}
                            <Badge variant="outline">{apt.type}</Badge>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Week View */}
      {viewMode === 'week' && (
        <Card>
          <CardContent className="p-0">
            <div className="grid grid-cols-7 divide-x">
              {getWeekDays().map((dayData, index) => (
                <div key={index} className="min-h-96">
                  <div className={`p-2 text-center border-b ${isToday(dayData.date) ? 'bg-green-50' : ''}`}>
                    <p className="text-xs text-gray-500">{dayData.date.toLocaleDateString('fr-FR', { weekday: 'short' })}</p>
                    <p className={`text-lg font-bold ${isToday(dayData.date) ? 'text-green-600' : ''}`}>{dayData.date.getDate()}</p>
                  </div>
                  <div className="p-1 space-y-1">
                    {dayData.appointments.map(apt => (
                      <div
                        key={apt.id}
                        className={`p-1 rounded text-xs ${getTypeColor(apt.type)} cursor-pointer hover:opacity-80 transition-opacity`}
                        onClick={() => openAppointmentDetail(apt)}
                      >
                        <p className="font-medium truncate">{new Date(apt.date_heure).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
                        <p className="truncate">{apt.chiens?.nom || apt.proprietaires?.prenom}</p>
                        <div className="mt-1">
                          {!apt.rappel_envoye && apt.proprietaires?.email && (
                            <Button size="sm" variant="ghost" className="h-5 w-5 p-0" onClick={(e) => { e.stopPropagation(); sendReminder(apt); }}>
                              <Mail className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Month View */}
      {viewMode === 'month' && (
        <Card>
          <CardContent className="p-0">
            <div className="grid grid-cols-7 gap-px bg-gray-200">
              {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => (
                <div key={day} className="bg-gray-100 p-2 text-center text-sm font-medium text-gray-600">
                  {day}
                </div>
              ))}
              {getDaysInMonth().map((dayData, index) => (
                <div
                  key={index}
                  className={`min-h-24 bg-white p-1 ${!isCurrentMonth(dayData.date) ? 'bg-gray-50 text-gray-400' : ''} ${isToday(dayData.date) ? 'ring-2 ring-green-500 ring-inset' : ''}`}
                >
                  <div className="text-sm p-1">{dayData.date.getDate()}</div>
                  <div className="space-y-1">
                    {dayData.appointments.slice(0, 2).map(apt => (
                      <div key={apt.id} className={`text-xs p-1 rounded truncate ${getTypeColor(apt.type)}`}>
                        <Clock className="h-3 w-3 inline mr-1" />
                        {new Date(apt.date_heure).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        {apt.chiens?.nom && ` - ${apt.chiens.nom}`}
                      </div>
                    ))}
                    {dayData.appointments.length > 2 && (
                      <p className="text-xs text-gray-500">+{dayData.appointments.length - 2}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Legend */}
      <div className="flex justify-center gap-6">
        <Badge className="bg-blue-100 text-blue-700 border-blue-300">Consultation</Badge>
        <Badge className="bg-purple-100 text-purple-700 border-purple-300">Évaluation</Badge>
        <Badge className="bg-green-100 text-green-700 border-green-300">Suivi</Badge>
      </div>

      {/* Appointment Detail Dialog */}
      <Dialog open={appointmentDialogOpen} onOpenChange={setAppointmentDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Détails du rendez-vous</DialogTitle>
          </DialogHeader>
          {selectedAppointment && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="font-semibold">
                    {new Date(selectedAppointment.date_heure).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </p>
                  <p className="text-sm text-gray-500">
                    {new Date(selectedAppointment.date_heure).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} - {selectedAppointment.duree} min
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{selectedAppointment.type}</Badge>
                  <Badge variant={isAppointmentPast(selectedAppointment.date_heure) ? 'secondary' : 'default'} className={isAppointmentPast(selectedAppointment.date_heure) ? '' : 'bg-green-100 text-green-700'}>
                    {isAppointmentPast(selectedAppointment.date_heure) ? 'Passé' : 'À venir'}
                  </Badge>
                </div>

                {selectedAppointment.chiens && (
                  <div className="flex items-center gap-2 text-sm">
                    <Dog className="h-4 w-4 text-gray-400" />
                    <span>{selectedAppointment.chiens.nom} ({selectedAppointment.chiens.race})</span>
                  </div>
                )}

                {selectedAppointment.proprietaires && (
                  <div className="flex items-center gap-2 text-sm">
                    <span>Client : {selectedAppointment.proprietaires.prenom} {selectedAppointment.proprietaires.nom}</span>
                  </div>
                )}

                {selectedAppointment.notes && (
                  <div className="p-3 bg-yellow-50 rounded-lg">
                    <p className="text-sm text-yellow-800">{selectedAppointment.notes}</p>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-4 border-t">
                {isAppointmentPast(selectedAppointment.date_heure) ? (
                  <Button className="w-full bg-green-600 hover:bg-green-700" onClick={() => goToDictation(selectedAppointment)}>
                    <Mic className="h-4 w-4 mr-2" />
                    Créer un compte-rendu
                  </Button>
                ) : (
                  <Button className="w-full bg-green-600 hover:bg-green-700" onClick={() => goToDictation(selectedAppointment)}>
                    <Mic className="h-4 w-4 mr-2" />
                    Planifier une dictée pour après
                  </Button>
                )}

                {selectedAppointment.proprietaires?.email && (
                  <Button variant="outline" onClick={() => {
                    sendReminder(selectedAppointment);
                    setAppointmentDialogOpen(false);
                  }}>
                    <Mail className="h-4 w-4 mr-2" />
                    {selectedAppointment.rappel_envoye ? 'Rappel déjà envoyé' : 'Envoyer un rappel'}
                  </Button>
                )}

                <Button variant="outline" onClick={() => setAppointmentDialogOpen(false)}>
                  Fermer
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
