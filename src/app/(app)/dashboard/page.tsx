'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Users, Dog, Clock, FileText, TrendingUp, ArrowRight } from 'lucide-react';
import Link from 'next/link';

interface StatCard {
  title: string;
  value: number;
  icon: React.ElementType;
  color: string;
  change?: string;
}

interface UpcomingAppointment {
  id: string;
  client_name: string;
  dog_name: string;
  date_heure: string;
  type: string;
}

export default function DashboardPage() {
  const { professionnel } = useAuth();
  const [stats, setStats] = useState<StatCard[]>([]);
  const [appointments, setAppointments] = useState<UpcomingAppointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!professionnel?.id) return;

      // Fetch stats
      const [proprietaires, chiens, seances, rendezVous] = await Promise.all([
        supabase.from('proprietaires').select('id', { count: 'exact' }).eq('professionnel_id', professionnel.id),
        supabase.from('chiens').select('id', { count: 'exact' }).eq('proprietaire_id', 'in:(select id from proprietaires where professionnel_id=' + professionnel.id + ')'),
        supabase.from('seances').select('id', { count: 'exact' }).eq('professionnel_id', professionnel.id),
        supabase.from('rendez_vous').select('*, proprietaires(nom, prenom), chiens(nom)').eq('professionnel_id', professionnel.id).eq('statut', 'planifie').gte('date_heure', new Date().toISOString()).order('date_heure', { ascending: true }).limit(5)
      ]);

      setStats([
        { title: 'Clients', value: proprietaires.count || 0, icon: Users, color: 'bg-blue-100 text-blue-600' },
        { title: 'Chiots/Dogs', value: chiens.count || 0, icon: Dog, color: 'bg-green-100 text-green-600' },
        { title: 'Séances', value: seances.count || 0, icon: Clock, color: 'bg-orange-100 text-orange-600' },
        { title: 'RDV à venir', value: rendezVous.data?.length || 0, icon: Calendar, color: 'bg-purple-100 text-purple-600' },
      ]);

      setAppointments(rendezVous.data?.map(rv => ({
        id: rv.id,
        client_name: `${rv.proprietaires?.prenom} ${rv.proprietaires?.nom}`,
        dog_name: rv.chiens?.nom || 'Non spécifié',
        date_heure: rv.date_heure,
        type: rv.type
      })) || []);

      setLoading(false);
    };

    fetchDashboardData();
  }, [professionnel?.id]);

  const getTypeBadge = (type: string) => {
    const colors: Record<string, string> = {
      consultation: 'bg-blue-100 text-blue-700',
      evaluation: 'bg-purple-100 text-purple-700',
      suivi: 'bg-green-100 text-green-700',
    };
    return colors[type] || 'bg-gray-100 text-gray-700';
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      consultation: 'Consultation',
      evaluation: 'Évaluation',
      suivi: 'Suivi',
    };
    return labels[type] || type;
  };

  const formatDate = (date: string) => {
    const d = new Date(date);
    return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-9 w-64 mb-2" />
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-8 rounded-lg" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-12 mb-1" />
                <Skeleton className="h-3 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><Skeleton className="h-5 w-32" /></CardHeader>
            <CardContent className="space-y-3">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><Skeleton className="h-5 w-32" /></CardHeader>
            <CardContent>
              <Skeleton className="h-64 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Bonjour, {professionnel?.prenom}
        </h1>
        <p className="text-gray-600 mt-1">
          Voici un aperçu de votre activité
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <Card key={stat.title} className="hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">
                {stat.title}
              </CardTitle>
              <div className={`p-2 rounded-lg ${stat.color}`}>
                <stat.icon className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{stat.value}</div>
              {stat.change && (
                <p className="text-xs text-green-600 mt-1 flex items-center">
                  <TrendingUp className="h-3 w-3 mr-1" />
                  {stat.change}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Appointments */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-green-600" />
                  Prochains rendez-vous
                </CardTitle>
                <CardDescription>Vos séances programmées</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/agenda">
                  Voir tout <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {appointments.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Calendar className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p>Aucun rendez-vous prévu</p>
                <Button variant="outline" className="mt-4" asChild>
                  <Link href="/agenda">Créer un rendez-vous</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {appointments.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                        <Dog className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{appointment.dog_name}</p>
                        <p className="text-sm text-gray-500">{appointment.client_name}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge className={getTypeBadge(appointment.type)}>
                        {getTypeLabel(appointment.type)}
                      </Badge>
                      <p className="text-xs text-gray-500 mt-1">
                        {formatDate(appointment.date_heure)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-green-600" />
              Actions rapides
            </CardTitle>
            <CardDescription>Accédez rapidement aux fonctions principales</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <Button variant="outline" className="h-20 flex-col gap-2" asChild>
                <Link href="/clients">
                  <Users className="h-6 w-6" />
                  <span>Nouveau client</span>
                </Link>
              </Button>
              <Button variant="outline" className="h-20 flex-col gap-2" asChild>
                <Link href="/agenda">
                  <Calendar className="h-6 w-6" />
                  <span>Nouveau RDV</span>
                </Link>
              </Button>
              <Button variant="outline" className="h-20 flex-col gap-2" asChild>
                <Link href="/exercices">
                  <TrendingUp className="h-6 w-6" />
                  <span>Exercices</span>
                </Link>
              </Button>
              <Button variant="outline" className="h-20 flex-col gap-2" asChild>
                <Link href="/facturation">
                  <FileText className="h-6 w-6" />
                  <span>Facture</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Floating Dictation Button */}
      <FloatingDictationButton />
    </div>
  );
}

function FloatingDictationButton() {
  return (
    <Link href="/dictée">
      <Button
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 z-50"
        size="icon"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6"
        >
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
      </Button>
    </Link>
  );
}
