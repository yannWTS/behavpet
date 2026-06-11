# BehavPet - Application SaaS pour éducateurs canins et comportementalistes

## Overview

BehavPet est une application web SaaS destinée aux éducateurs canins et comportementalistes animaliers. Elle permet de gérer les clients, planifier les rendez-vous, créer des programmes éducatifs par phases, effectuer un suivi comportemental avec graphiques, et gérer la facturation.

## Tech Stack

- **Framework**: Next.js 15 (App Router, TypeScript)
- **Database**: Supabase (PostgreSQL via nubase)
- **UI**: shadcn/ui + Radix UI + Tailwind CSS
- **Charts**: Recharts (Chart.js wrapper)
- **Auth**: Supabase Auth (email/password)
- **State**: React hooks (useState, useEffect, useContext)
- **Icons**: Lucide React
- **PWA**: Service Worker + Manifest pour installation mobile

## Directory Structure

```
src/
├── app/
│   ├── (app)/              # Protected routes (authenticated)
│   │   ├── dashboard/      # Dashboard principal
│   │   ├── clients/        # Gestion des clients
│   │   │   └── [id]/       # Détail client avec onglets
│   │   ├── agenda/         # Planning et rendez-vous
│   │   ├── dictée/         # Dictée vocale + CR
│   │   ├── programmes/      # Programmes éducatifs
│   │   ├── exercices/       # Bibliothèque d'exercices
│   │   ├── facturation/    # Gestion des factures
│   │   └── parametres/     # Paramètres du compte
│   ├── auth/               # Pages d'authentification
│   └── page.tsx            # Redirection automatique
├── components/
│   ├── layout/             # Sidebar, Header
│   ├── ui/                # Composants shadcn/ui
│   ├── FloatingDictationButton.tsx  # Bouton flottant dictée
│   ├── ServiceWorkerRegistration.tsx
│   └── PWAMetaTags.tsx
├── hooks/
│   ├── useAuth.tsx         # Context d'authentification
│   └── use-toast.ts        # Notifications
└── integrations/
    └── supabase/           # Client Supabase

public/
├── landing.html             # Landing page marketing
├── manifest.json           # PWA manifest
├── sw.js                  # Service Worker
├── offline.html           # Page hors-ligne
└── icons/                 # Icônes PWA
```

## Database Schema

### Tables principales

- **professionnels**: Utilisateurs principaux (id, email, password_hash, nom, prenom, role)
- **proprietaires**: Propriétaires de chiens (id, professionnel_id, nom, prenom, telephone, email, adresse)
- **chiens**: Chiens des propriétaires (id, proprietaire_id, nom, race, age, sexe, poids, antecedents_medicaux, photo_url)
- **seances**: Séances effectuées (id, chien_id, professionnel_id, date, duree, type, notes)
- **compte_rendus**: Comptes-rendus des séances (id, seance_id, observations, points_positifs, points_travailler, exercices_demandes, prochaine_seance, email_envoye)
- **evaluations**: Évaluations comportementales (id, chien_id, peur_anxiete, reactivite, obeissance, sociabilite, notes_libres)
- **programmes**: Programmes éducatifs (id, chien_id, titre, description)
- **phases**: Phases du programme (id, programme_id, titre, description, statut, ordre)
- **objectifs**: Objectifs de phase (id, phase_id, description, valide)
- **exercices**: Bibliothèque d'exercices (id, titre, description, frequence, video_url)
- **exercices_chien**: Exercices attribués (id, chien_id, exercice_id, assigned_at, commentaires)
- **rendez_vous**: Rendez-vous planifiés (id, proprietaire_id, chien_id, professionnel_id, date_heure, duree, type, statut, rappel_envoye)
- **factures**: Factures (id, proprietaire_id, professionnel_id, numero, montant, statut, date_emission)
- **parametres**: Paramètres utilisateur (id, professionnel_id, nom_entreprise, couleur_principale, couleur_secondaire)

## Core Systems

### Authentication
- **Status**: Implemented
- **Location**: src/hooks/useAuth.tsx
- **Description**: Authentification par email/mot de passe via Supabase Auth. Context React pour gérer l'état d'authentification.

### Client Management
- **Status**: Implemented
- **Location**: src/app/(app)/clients/
- **Description**: Gestion des propriétaires et de leurs chiens. Chaque chien a une fiche détaillée avec photo, onglets (Fiche, Évaluation, Séances/CR).

### Voice Dictation & AI Reports
- **Status**: Implemented
- **Location**: src/app/(app)/dictée/page.tsx
- **Description**: Dictée vocale via Web Speech API, génération de comptes-rendus structurés avec IA (simulation en V1). Support de chien présélectionné via URL param.

### Floating Dictation Button
- **Status**: Implemented
- **Location**: src/components/FloatingDictationButton.tsx
- **Description**: Bouton flottant vert accessible depuis toutes les pages avec menu d'accès rapide.

### Agenda/Scheduling
- **Status**: Implemented
- **Location**: src/app/(app)/agenda/page.tsx
- **Description**: Vue calendrier jour/semaine/mois, création de rendez-vous, dialogue de détail avec option "Créer CR" pour les séances passées.

### Behavioral Evaluation
- **Status**: Implemented
- **Location**: src/app/(app)/clients/[id]/page.tsx
- **Description**: Grille d'évaluation (peur/anxiété, réactivité, obéissance, sociabilité) avec graphiques d'évolution via Recharts.

### Educational Programs
- **Status**: Implemented
- **Location**: src/app/(app)/programmes/page.tsx
- **Description**: Programmes personnalisés avec phases, objectifs et progression. Progression manuelle (non automatique).

### Exercise Library
- **Status**: Implemented
- **Location**: src/app/(app)/exercices/page.tsx
- **Description**: Bibliothèque d'exercices prédéfinis et personnalisables, attribution aux chiens.

### Invoicing
- **Status**: Implemented
- **Location**: src/app/(app)/facturation/page.tsx
- **Description**: Création de factures, suivi des paiements (pending/paid/partial). Export PDF.

### Settings
- **Status**: Implemented
- **Location**: src/app/(app)/parametres/page.tsx
- **Description**: Paramètres du profil, informations entreprise, personnalisation des couleurs, export RGPD.

### PWA Support
- **Status**: Implemented
- **Location**: public/manifest.json, public/sw.js, public/offline.html
- **Description**: Installation sur mobile, mode hors-ligne, service worker pour caching.

### Landing Page
- **Status**: Implemented
- **Location**: public/landing.html
- **Description**: Page marketing avec démo interactive de dictée vocale (3 essais, Web Speech API).

## Current State

### Completed Features
- [x] Authentification (email/password)
- [x] Dashboard principal avec statistiques
- [x] Gestion des clients (propriétaires + chiens)
- [x] Photo des chiens avec upload et compression automatique
- [x] Auto-sauvegarde des dictées (localStorage)
- [x] Détail client avec onglets (Fiche, Évaluation, Séances/CR)
- [x] Évaluation comportementale avec graphiques
- [x] Agenda avec vues jour/semaine/mois
- [x] Dialogues de détail rendez-vous avec option CR
- [x] Dictée vocale + génération de comptes-rendus
- [x] Bouton flottant "Dictée rapide" accessible partout
- [x] Menu latéral avec section "Séances / CR"
- [x] Programmes éducatifs par phases
- [x] Bibliothèque d'exercices
- [x] Attributions d'exercices aux chiens
- [x] Facturation (création, suivi, export)
- [x] Paramètres et personnalisation
- [x] 3 programmes pré-installés (éducation, réactivité, anxiété) avec duplication
- [x] Navigation responsive avec sidebar
- [x] Export RGPD (CSV)
- [x] PWA avec installation mobile
- [x] Landing page marketing avec démo

### Planned for V2
- [ ] Espace client maître (portail)
- [ ] Paiement Stripe
- [ ] Synchronisation Google Calendar
- [ ] Validation des exercices par le maître
- [ ] Verrouillage automatique des phases
- [ ] Mode hors-ligne complet
- [ ] Application mobile native
- [ ] Intégration API Claude réelle pour CR

## Maintenance Log

- 2026-06-10: Création du projet BehavPet V1
  - Initialisation de la base de données (16 tables)
  - Implémentation de l'authentification
  - Création du dashboard et de toutes les pages principales
  - Insertion des données de démonstration

- 2026-06-10: Ajout des fonctionnalités dictée/CR
  - Bouton flottant "Dictée rapide" sur toutes les pages
  - Menu latéral avec section "Séances / CR"
  - Photo des chiens avec upload
  - Onglet "Séances & Comptes-rendus" dans fiche chien
  - Dialogue de détail dans agenda avec option "Créer CR"
  - Page dictée avec présélection du chien via URL
  - Landing page marketing avec démo interactive
  - Support PWA complet

- 2026-06-10: Corrections et améliorations UX
  - Correction /login 404 → redirection vers /auth
  - Correction chargement infini mobile (hydration)
  - Correction navigation mobile (hamburger menu)
  - Nouvelle charte graphique (teal #0F766E / gold #D97706)
  - Auto-sauvegarde dictées (localStorage, 24h)
  - Compression photos automatique (500px / 200 Ko)
  - Dialogue "Mot de passe oublié" dans auth
  - Skeleton screens pour chargement

- 2026-06-10: Repositionnement et finalisation
  - Landing page repositionnée (éducateurs canins, gagner du temps)
  - Nouvelle grille tarifaire (Freemium 0€, Pro 19€, Sociétés 59€)
  - 3 programmes pré-installés avec duplication
  - Design épuré avec header/footer

- 2026-06-10: Personnalisation PDF
  - Upload logo dans Paramètres
  - Coordonnées entreprise (téléphone, email, SIRET)
  - 3 templates PDF (Sobre, Moderne, Accent doré)
  - Intégration logo/coordonnées dans génération PDF
