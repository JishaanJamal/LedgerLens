import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { NavTab } from '../types';

export type LanguageCode = 'en' | 'hi' | 'es' | 'fr' | 'de' | 'ar' | 'zh' | 'ur';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', dir: 'ltr' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', dir: 'ltr' },
  { code: 'fr', label: 'French', nativeLabel: 'Français', dir: 'ltr' },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
  { code: 'zh', label: 'Chinese', nativeLabel: '中文', dir: 'ltr' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', dir: 'rtl' },
];

export interface TranslationDict {
  loadingApp: string;
  sync: string;
  signIn: string;
  signingIn: string;
  signInGoogle: string;
  connectingAccount: string;
  signOut: string;
  securityButton: string;
  securityShort: string;
  navGroups: {
    salesService: string;
    marketingAiData: string;
    platformGovernance: string;
  };
  nav: Record<NavTab, string>;
  signInScreen: {
    safetyNav: string;
    salesPipelineNav: string;
    predictiveAiNav: string;
    automationNav: string;
    safetyBannerTitle: string;
    eyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    privateWorkspace: string;
    bullet1: string;
    bullet2: string;
    bullet3: string;
    archLabel: string;
    archTitle: string;
    stat1Title: string;
    stat1Desc: string;
    stat2Title: string;
    stat2Desc: string;
    stat3Title: string;
    stat3Desc: string;
    stat4Title: string;
    stat4Desc: string;
  };
  home: {
    workspaceReady: string;
    emptyTitle: string;
    emptySubtitle: string;
    loadSample: string;
    loadingSample: string;
    addFirstLead: string;
    executiveOverview: string;
    revenueCommand: string;
    generateBrief: string;
    generatingBrief: string;
    openPipeline: string;
    activeDeals: string;
    weightedForecast: string;
    probabilityAdjusted: string;
    closedWon: string;
    winRate: string;
    openServiceCases: string;
    accountsAtRisk: string;
    activeWorkflows: string;
    totalRuns: string;
    pipelineByStage: string;
    pipelineByStageDesc: string;
    openBoard: string;
    attentionRequired: string;
    attentionRequiredDesc: string;
    viewCases: string;
    allHealthy: string;
    topOpportunities: string;
    topOpportunitiesDesc: string;
    runAiForecast: string;
    colOpportunity: string;
    colAccount: string;
    colStage: string;
    colRisk: string;
    colCloseDate: string;
    colAmount: string;
  };
  dataExchange: {
    adminOnlyTitle: string;
    lockedHeading: string;
    pageTitle: string;
    pageSubtitle: string;
    uploadTitle: string;
    linkTitle: string;
    downloadsTitle: string;
  };
}

const en: TranslationDict = {
  loadingApp: 'Loading LedgerLens...',
  sync: 'Sync',
  signIn: 'Sign in',
  signingIn: 'Signing in...',
  signInGoogle: 'Sign in with Google',
  connectingAccount: 'Connecting account...',
  signOut: 'Sign out',
  securityButton: 'Safety & Security · DPDP',
  securityShort: 'Security',
  navGroups: {
    salesService: 'Sales & Service',
    marketingAiData: 'Marketing, AI & Data',
    platformGovernance: 'Platform & Governance',
  },
  nav: {
    home: 'Command Home',
    leads: 'Leads',
    opportunities: 'Opportunities',
    accounts: 'Accounts & Contacts',
    partners: 'Territories & Partners',
    cases: 'Service & Field Ops',
    marketing: 'Campaigns & Commerce',
    agents: 'Agentforce',
    workflows: 'Workflow Engine',
    analytics: 'Analytics & Data 360',
    collaboration: 'Team Channels',
    platform: 'Platform Builder',
    compliance: 'Safety & Compliance',
    'data-exchange': 'Data Exchange (Admin)',
    hub: 'Explorer & ROI Hub',
    horizon: 'Coming Features',
    releases: 'Releases & Rollback',
    settings: 'Settings & Data',
  },
  signInScreen: {
    safetyNav: 'Safety & Security',
    salesPipelineNav: 'Sales Pipeline',
    predictiveAiNav: 'Predictive AI',
    automationNav: 'Automation',
    safetyBannerTitle: 'IT Safety & Security Controls',
    eyebrow: 'Enterprise Revenue Operations · Predictive Analytics · Workflow Engine',
    heroTitle: 'Run your entire customer lifecycle from one intelligent system.',
    heroSubtitle:
      'Manage leads, pipeline opportunities, Customer 360 accounts, and service cases alongside AI revenue forecasting, automated trigger workflows, and near-future conversation intelligence.',
    privateWorkspace: 'Private workspace synced per account',
    bullet1: 'End-to-end Leads, Accounts, Contacts, Opportunities Kanban, and Service Cloud.',
    bullet2: 'Real-time AI scoring, deal risk prediction, churn forecasts, and resolution drafts.',
    bullet3: 'No-code workflow automation builder plus near-future transcript ingestion and quota simulator.',
    archLabel: 'Unified Revenue Architecture',
    archTitle: 'Built for high-velocity sales desks, customer success leaders, and RevOps teams.',
    stat1Title: '6 Stages',
    stat1Desc: 'Kanban pipeline with weighted deal math and risk reviews',
    stat2Title: '9 AI Flows',
    stat2Desc: 'Lead scoring, forecasts, call extraction, and resolution drafting',
    stat3Title: 'Rule Engine',
    stat3Desc: 'Trigger-condition-action automation with live run audit logs',
    stat4Title: 'Horizon Lab',
    stat4Desc: 'Voice note ingestion, usage billing CPQ, and quota simulator',
  },
  home: {
    workspaceReady: 'Workspace Ready',
    emptyTitle: 'Start building your revenue workspace',
    emptySubtitle:
      'Your private CRM database is connected and empty. Load a realistic enterprise dataset to explore live pipelines, AI forecasting, service escalations, and automated workflows—or begin by adding your first lead.',
    loadSample: 'Load Enterprise Sample Data',
    loadingSample: 'Loading sample dataset...',
    addFirstLead: 'Add First Lead',
    executiveOverview: 'Executive Overview',
    revenueCommand: 'Revenue Command',
    generateBrief: 'Generate AI Executive Brief',
    generatingBrief: 'Generating brief...',
    openPipeline: 'Open Pipeline',
    activeDeals: 'active deals',
    weightedForecast: 'Weighted Forecast',
    probabilityAdjusted: 'Probability adjusted',
    closedWon: 'Closed Won',
    winRate: 'Win rate',
    openServiceCases: 'Open Service Cases',
    accountsAtRisk: 'accounts at risk',
    activeWorkflows: 'Active Workflows',
    totalRuns: 'total runs',
    pipelineByStage: 'Pipeline by Stage',
    pipelineByStageDesc: 'Total opportunity value across active funnel stages',
    openBoard: 'Open board',
    attentionRequired: 'Attention Required',
    attentionRequiredDesc: 'At-risk accounts and escalated cases',
    viewCases: 'View cases',
    allHealthy: 'All accounts are healthy and no cases are open.',
    topOpportunities: 'Top Active Opportunities',
    topOpportunitiesDesc: 'Sorted by deal value across open pipeline stages',
    runAiForecast: 'Run AI Forecast',
    colOpportunity: 'Opportunity',
    colAccount: 'Account',
    colStage: 'Stage',
    colRisk: 'Risk',
    colCloseDate: 'Close Date',
    colAmount: 'Amount',
  },
  dataExchange: {
    adminOnlyTitle: 'Admin Only',
    lockedHeading: 'Admin Access Required',
    pageTitle: 'Data Exchange',
    pageSubtitle:
      'Upload, inspect, and import Excel, CSV, Parquet, JSON, ZIP archives, or direct public links — and export complete workspace backups.',
    uploadTitle: 'Upload Data File',
    linkTitle: 'Import from Link',
    downloadsTitle: 'Download Workspace Data (Admin Only)',
  },
};

const hi: TranslationDict = {
  loadingApp: 'LedgerLens लोड हो रहा है...',
  sync: 'सिंक',
  signIn: 'साइन इन',
  signingIn: 'साइन इन हो रहा है...',
  signInGoogle: 'Google से साइन इन करें',
  connectingAccount: 'खाता जुड़ रहा है...',
  signOut: 'साइन आउट',
  securityButton: 'सुरक्षा और DPDP',
  securityShort: 'सुरक्षा',
  navGroups: {
    salesService: 'सेल्स और सर्विस',
    marketingAiData: 'मार्केटिंग, AI और डेटा',
    platformGovernance: 'प्लेटफ़ॉर्म और शासन',
  },
  nav: {
    home: 'कमांड होम',
    leads: 'लीड्स',
    opportunities: 'अवसर (पाइपलाइन)',
    accounts: 'अकाउंट्स और संपर्क',
    partners: 'क्षेत्र और साझेदार',
    cases: 'सर्विस और फ़ील्ड ऑप्स',
    marketing: 'अभियान और कॉमर्स',
    agents: 'एजेंटफ़ोर्स',
    workflows: 'वर्कफ़्लो इंजन',
    analytics: 'एनालिटिक्स और डेटा 360',
    collaboration: 'टीम चैनल',
    platform: 'प्लेटफ़ॉर्म बिल्डर',
    compliance: 'सुरक्षा और अनुपालन',
    'data-exchange': 'डेटा एक्सचेंज (एडमिन)',
    hub: 'एक्सप्लोरर और ROI हब',
    horizon: 'आगामी सुविधाएँ',
    releases: 'रिलीज़ और रोलबैक',
    settings: 'सेटिंग्स और डेटा',
  },
  signInScreen: {
    safetyNav: 'सुरक्षा और अनुपालन',
    salesPipelineNav: 'सेल्स पाइपलाइन',
    predictiveAiNav: 'प्रिडिक्टिव AI',
    automationNav: 'ऑटोमेशन',
    safetyBannerTitle: 'IT सुरक्षा एवं गोपनीयता नियंत्रण',
    eyebrow: 'एंटरप्राइज़ रेवेन्यू ऑपरेशंस · प्रिडिक्टिव एनालिटिक्स · वर्कफ़्लो इंजन',
    heroTitle: 'एक ही स्मार्ट सिस्टम से अपने संपूर्ण ग्राहक जीवनचक्र को संचालित करें।',
    heroSubtitle:
      'AI पूर्वानुमान, स्वचालित वर्कफ़्लो और आधुनिक संवाद विश्लेषण के साथ लीड्स, पाइपलाइन अवसरों, कस्टमर 360 अकाउंट्स और सर्विस केस को प्रबंधित करें।',
    privateWorkspace: 'प्रत्येक खाते के लिए सुरक्षित निजी कार्यक्षेत्र',
    bullet1: 'लीड्स, अकाउंट्स, संपर्क, कैनबन पाइपलाइन और सर्विस क्लाउड।',
    bullet2: 'रीयल-टाइम AI स्कोरिंग, डील जोखिम अनुमान, चर्न पूर्वानुमान और समाधान ड्राफ्ट।',
    bullet3: 'नो-कोड वर्कफ़्लो बिल्डर, कॉल ट्रांसक्रिप्ट विश्लेषण और कोटा सिम्युलेटर।',
    archLabel: 'एकीकृत रेवेन्यू आर्किटेक्चर',
    archTitle: 'तेज़ बिक्री टीमों, ग्राहक सफलता प्रमुखों और RevOps के लिए निर्मित।',
    stat1Title: '6 चरण',
    stat1Desc: 'भारित मूल्य गणना और जोखिम समीक्षा के साथ कैनबन पाइपलाइन',
    stat2Title: '9 AI फ़्लो',
    stat2Desc: 'लीड स्कोरिंग, पूर्वानुमान, कॉल विश्लेषण और समाधान ड्राफ्टिंग',
    stat3Title: 'नियम इंजन',
    stat3Desc: 'लाइव ऑडिट लॉग के साथ ट्रिगर-शर्त-कार्य स्वचालन',
    stat4Title: 'होराइज़न लैब',
    stat4Desc: 'वॉइस नोट्स विश्लेषण, उपयोग बिलिंग और कोटा सिम्युलेटर',
  },
  home: {
    workspaceReady: 'कार्यक्षेत्र तैयार',
    emptyTitle: 'अपना रेवेन्यू कार्यक्षेत्र बनाना शुरू करें',
    emptySubtitle:
      'आपका निजी CRM डेटाबेस तैयार है और अभी खाली है। लाइव पाइपलाइन, AI पूर्वानुमान और ऑटोमेशन देखने के लिए नमूना डेटा लोड करें या पहली लीड जोड़ें।',
    loadSample: 'नमूना डेटा लोड करें',
    loadingSample: 'नमूना डेटा लोड हो रहा है...',
    addFirstLead: 'पहली लीड जोड़ें',
    executiveOverview: 'कार्यकारी अवलोकन',
    revenueCommand: 'रेवेन्यू कमांड',
    generateBrief: 'AI कार्यकारी सारांश बनाएं',
    generatingBrief: 'सारांश बन रहा है...',
    openPipeline: 'सक्रिय पाइपलाइन',
    activeDeals: 'सक्रिय सौदे',
    weightedForecast: 'भारित पूर्वानुमान',
    probabilityAdjusted: 'संभावना समायोजित',
    closedWon: 'जीते गए सौदे',
    winRate: 'जीत दर',
    openServiceCases: 'खुले सर्विस केस',
    accountsAtRisk: 'जोखिम वाले अकाउंट्स',
    activeWorkflows: 'सक्रिय वर्कफ़्लो',
    totalRuns: 'कुल रन',
    pipelineByStage: 'चरण के अनुसार पाइपलाइन',
    pipelineByStageDesc: 'सक्रिय फ़नल चरणों में कुल अवसर मूल्य',
    openBoard: 'बोर्ड खोलें',
    attentionRequired: 'ध्यान आवश्यक',
    attentionRequiredDesc: 'जोखिम वाले अकाउंट्स और गंभीर केस',
    viewCases: 'केस देखें',
    allHealthy: 'सभी अकाउंट्स स्वस्थ हैं और कोई केस खुला नहीं है।',
    topOpportunities: 'शीर्ष सक्रिय अवसर',
    topOpportunitiesDesc: 'सक्रिय पाइपलाइन में मूल्य के अनुसार क्रमबद्ध',
    runAiForecast: 'AI पूर्वानुमान चलाएं',
    colOpportunity: 'अवसर',
    colAccount: 'अकाउंट',
    colStage: 'चरण',
    colRisk: 'जोखिम',
    colCloseDate: 'समाप्ति तिथि',
    colAmount: 'राशि',
  },
  dataExchange: {
    adminOnlyTitle: 'केवल एडमिन',
    lockedHeading: 'एडमिन अनुमति आवश्यक',
    pageTitle: 'डेटा एक्सचेंज',
    pageSubtitle:
      'Excel, CSV, Parquet, JSON, ZIP फ़ाइलें या सीधे सार्वजनिक लिंक अपलोड व इम्पोर्ट करें और पूरा कार्यक्षेत्र बैकअप डाउनलोड करें।',
    uploadTitle: 'डेटा फ़ाइल अपलोड करें',
    linkTitle: 'लिंक से इम्पोर्ट करें',
    downloadsTitle: 'कार्यक्षेत्र डेटा डाउनलोड करें (केवल एडमिन)',
  },
};

const es: TranslationDict = {
  loadingApp: 'Cargando LedgerLens...',
  sync: 'Sincronizar',
  signIn: 'Iniciar sesión',
  signingIn: 'Iniciando sesión...',
  signInGoogle: 'Entrar con Google',
  connectingAccount: 'Conectando cuenta...',
  signOut: 'Cerrar sesión',
  securityButton: 'Seguridad · DPDP',
  securityShort: 'Seguridad',
  navGroups: {
    salesService: 'Ventas y Servicio',
    marketingAiData: 'Marketing, IA y Datos',
    platformGovernance: 'Plataforma y Gobernanza',
  },
  nav: {
    home: 'Inicio Ejecutivo',
    leads: 'Prospectos',
    opportunities: 'Oportunidades',
    accounts: 'Cuentas y Contactos',
    partners: 'Territorios y Socios',
    cases: 'Servicio y Campo',
    marketing: 'Campañas y Comercio',
    agents: 'Agentforce',
    workflows: 'Motor de Flujos',
    analytics: 'Analítica y Datos 360',
    collaboration: 'Canales de Equipo',
    platform: 'Constructor',
    compliance: 'Seguridad y Cumplimiento',
    'data-exchange': 'Intercambio de Datos',
    hub: 'Centro ROI y Roles',
    horizon: 'Próximas Funciones',
    releases: 'Versiones y Reversión',
    settings: 'Ajustes y Datos',
  },
  signInScreen: {
    safetyNav: 'Seguridad',
    salesPipelineNav: 'Pipeline',
    predictiveAiNav: 'IA Predictiva',
    automationNav: 'Automatización',
    safetyBannerTitle: 'Controles de Seguridad TI',
    eyebrow: 'Operaciones de Ingresos · Analítica Predictiva · Automatización',
    heroTitle: 'Gestiona todo el ciclo de vida del cliente en un solo sistema inteligente.',
    heroSubtitle:
      'Administra prospectos, oportunidades, cuentas 360 y casos de soporte junto con pronósticos de IA y flujos de trabajo automatizados.',
    privateWorkspace: 'Espacio privado sincronizado por cuenta',
    bullet1: 'Prospectos, cuentas, contactos, tablero Kanban y nube de servicio.',
    bullet2: 'Puntuación de IA en tiempo real, riesgo comercial y borradores de respuesta.',
    bullet3: 'Constructor de flujos sin código, análisis de llamadas y simulador de cuotas.',
    archLabel: 'Arquitectura Unificada de Ingresos',
    archTitle: 'Diseñado para equipos de ventas, éxito del cliente y RevOps.',
    stat1Title: '6 Etapas',
    stat1Desc: 'Pipeline Kanban con cálculo ponderado y revisión de riesgos',
    stat2Title: '9 Flujos IA',
    stat2Desc: 'Puntuación, pronósticos, extracción de llamadas y soporte',
    stat3Title: 'Motor Reglas',
    stat3Desc: 'Automatización con disparadores y registro de auditoría',
    stat4Title: 'Horizon Lab',
    stat4Desc: 'Notas de voz, facturación por uso y simulador de cuotas',
  },
  home: {
    workspaceReady: 'Espacio Listo',
    emptyTitle: 'Comienza a construir tu espacio de ingresos',
    emptySubtitle:
      'Tu base de datos CRM está conectada y vacía. Carga un conjunto de datos empresariales para explorar el pipeline o añade tu primer prospecto.',
    loadSample: 'Cargar Datos de Muestra',
    loadingSample: 'Cargando datos de muestra...',
    addFirstLead: 'Añadir Primer Prospecto',
    executiveOverview: 'Resumen Ejecutivo',
    revenueCommand: 'Control de Ingresos',
    generateBrief: 'Generar Resumen Ejecutivo IA',
    generatingBrief: 'Generando resumen...',
    openPipeline: 'Pipeline Abierto',
    activeDeals: 'tratos activos',
    weightedForecast: 'Pronóstico Ponderado',
    probabilityAdjusted: 'Ajustado por probabilidad',
    closedWon: 'Cerrados Ganados',
    winRate: 'Tasa de cierre',
    openServiceCases: 'Casos Abiertos',
    accountsAtRisk: 'cuentas en riesgo',
    activeWorkflows: 'Flujos Activos',
    totalRuns: 'ejecuciones totales',
    pipelineByStage: 'Pipeline por Etapa',
    pipelineByStageDesc: 'Valor total de oportunidades en etapas activas',
    openBoard: 'Abrir tablero',
    attentionRequired: 'Atención Requerida',
    attentionRequiredDesc: 'Cuentas en riesgo y casos escalados',
    viewCases: 'Ver casos',
    allHealthy: 'Todas las cuentas están saludables y no hay casos abiertos.',
    topOpportunities: 'Principales Oportunidades',
    topOpportunitiesDesc: 'Ordenadas por valor en el pipeline abierto',
    runAiForecast: 'Ejecutar Pronóstico IA',
    colOpportunity: 'Oportunidad',
    colAccount: 'Cuenta',
    colStage: 'Etapa',
    colRisk: 'Riesgo',
    colCloseDate: 'Cierre',
    colAmount: 'Importe',
  },
  dataExchange: {
    adminOnlyTitle: 'Solo Admin',
    lockedHeading: 'Acceso de Administrador Requerido',
    pageTitle: 'Intercambio de Datos',
    pageSubtitle:
      'Carga e importa Excel, CSV, Parquet, JSON, archivos ZIP o enlaces públicos y descarga respaldos completos.',
    uploadTitle: 'Subir Archivo de Datos',
    linkTitle: 'Importar desde Enlace',
    downloadsTitle: 'Descargar Datos del Espacio (Solo Admin)',
  },
};

const fr: TranslationDict = {
  loadingApp: 'Chargement de LedgerLens...',
  sync: 'Synchroniser',
  signIn: 'Connexion',
  signingIn: 'Connexion...',
  signInGoogle: 'Se connecter avec Google',
  connectingAccount: 'Connexion au compte...',
  signOut: 'Déconnexion',
  securityButton: 'Sécurité · DPDP',
  securityShort: 'Sécurité',
  navGroups: {
    salesService: 'Ventes & Service',
    marketingAiData: 'Marketing, IA & Données',
    platformGovernance: 'Plateforme & Gouvernance',
  },
  nav: {
    home: 'Tableau de bord',
    leads: 'Prospects',
    opportunities: 'Opportunités',
    accounts: 'Comptes & Contacts',
    partners: 'Territoires & Partenaires',
    cases: 'Service & Terrain',
    marketing: 'Campagnes & Commerce',
    agents: 'Agentforce',
    workflows: 'Automatisation',
    analytics: 'Analytique & Data 360',
    collaboration: 'Canaux d’équipe',
    platform: 'Plateforme',
    compliance: 'Sécurité & Conformité',
    'data-exchange': 'Échange de Données',
    hub: 'Hub ROI & Rôles',
    horizon: 'Fonctions à venir',
    releases: 'Versions & Retour',
    settings: 'Paramètres & Données',
  },
  signInScreen: {
    safetyNav: 'Sécurité',
    salesPipelineNav: 'Pipeline',
    predictiveAiNav: 'IA Prédictive',
    automationNav: 'Automatisation',
    safetyBannerTitle: 'Contrôles de Sécurité IT',
    eyebrow: 'Opérations Revenus · IA Prédictive · Moteur de Workflows',
    heroTitle: 'Pilotez tout votre cycle client depuis un seul système intelligent.',
    heroSubtitle:
      'Gérez prospects, opportunités, comptes 360 et tickets de support avec des prévisions IA et des flux automatisés.',
    privateWorkspace: 'Espace privé synchronisé par compte',
    bullet1: 'Prospects, comptes, contacts, Kanban des ventes et Service Cloud.',
    bullet2: 'Score IA en temps réel, risque commercial et brouillons de réponses.',
    bullet3: 'Automatisation sans code, analyse des appels et simulateur de quotas.',
    archLabel: 'Architecture Revenus Unifiée',
    archTitle: 'Conçu pour les équipes commerciales, succès client et RevOps.',
    stat1Title: '6 Étapes',
    stat1Desc: 'Pipeline Kanban avec valeur pondérée et suivi des risques',
    stat2Title: '9 Flux IA',
    stat2Desc: 'Scoring, prévisions, transcription et assistance client',
    stat3Title: 'Moteur Règles',
    stat3Desc: 'Déclencheurs automatisés avec journaux d’audit',
    stat4Title: 'Horizon Lab',
    stat4Desc: 'Notes vocales, facturation à l’usage et quotas',
  },
  home: {
    workspaceReady: 'Espace prêt',
    emptyTitle: 'Démarrez votre espace de revenus',
    emptySubtitle:
      'Votre base CRM est connectée et vide. Chargez des données de démonstration ou créez votre premier prospect.',
    loadSample: 'Charger des données d’exemple',
    loadingSample: 'Chargement des données...',
    addFirstLead: 'Ajouter un prospect',
    executiveOverview: 'Vue exécutive',
    revenueCommand: 'Pilotage des Revenus',
    generateBrief: 'Générer le brief exécutif IA',
    generatingBrief: 'Génération...',
    openPipeline: 'Pipeline ouvert',
    activeDeals: 'affaires actives',
    weightedForecast: 'Prévision pondérée',
    probabilityAdjusted: 'Ajustée selon probabilité',
    closedWon: 'Gagnées',
    winRate: 'Taux de gain',
    openServiceCases: 'Tickets ouverts',
    accountsAtRisk: 'comptes à risque',
    activeWorkflows: 'Workflows actifs',
    totalRuns: 'exécutions',
    pipelineByStage: 'Pipeline par étape',
    pipelineByStageDesc: 'Valeur totale des opportunités actives',
    openBoard: 'Ouvrir le tableau',
    attentionRequired: 'Attention requise',
    attentionRequiredDesc: 'Comptes à risque et tickets escaladés',
    viewCases: 'Voir les tickets',
    allHealthy: 'Tous les comptes sont sains et aucun ticket n’est ouvert.',
    topOpportunities: 'Principales Opportunités',
    topOpportunitiesDesc: 'Triées par montant dans le pipeline ouvert',
    runAiForecast: 'Lancer la prévision IA',
    colOpportunity: 'Opportunité',
    colAccount: 'Compte',
    colStage: 'Étape',
    colRisk: 'Risque',
    colCloseDate: 'Clôture',
    colAmount: 'Montant',
  },
  dataExchange: {
    adminOnlyTitle: 'Admin uniquement',
    lockedHeading: 'Accès Administrateur Requis',
    pageTitle: 'Échange de Données',
    pageSubtitle:
      'Importez Excel, CSV, Parquet, JSON, archives ZIP ou liens publics, et exportez des sauvegardes complètes.',
    uploadTitle: 'Importer un fichier',
    linkTitle: 'Importer depuis un lien',
    downloadsTitle: 'Télécharger les données (Admin uniquement)',
  },
};

const de: TranslationDict = {
  loadingApp: 'LedgerLens wird geladen...',
  sync: 'Sync',
  signIn: 'Anmelden',
  signingIn: 'Anmeldung...',
  signInGoogle: 'Mit Google anmelden',
  connectingAccount: 'Konto wird verbunden...',
  signOut: 'Abmelden',
  securityButton: 'Sicherheit · DPDP',
  securityShort: 'Sicherheit',
  navGroups: {
    salesService: 'Vertrieb & Service',
    marketingAiData: 'Marketing, KI & Daten',
    platformGovernance: 'Plattform & Governance',
  },
  nav: {
    home: 'Übersicht',
    leads: 'Leads',
    opportunities: 'Chancen',
    accounts: 'Kunden & Kontakte',
    partners: 'Gebiete & Partner',
    cases: 'Service & Außendienst',
    marketing: 'Kampagnen & Handel',
    agents: 'Agentforce',
    workflows: 'Workflow-Engine',
    analytics: 'Analysen & Data 360',
    collaboration: 'Team-Kanäle',
    platform: 'Plattform-Builder',
    compliance: 'Sicherheit & Compliance',
    'data-exchange': 'Datenaustausch (Admin)',
    hub: 'Explorer & ROI Hub',
    horizon: 'Kommende Funktionen',
    releases: 'Releases & Rollback',
    settings: 'Einstellungen & Daten',
  },
  signInScreen: {
    safetyNav: 'Sicherheit',
    salesPipelineNav: 'Pipeline',
    predictiveAiNav: 'Prognose-KI',
    automationNav: 'Automatisierung',
    safetyBannerTitle: 'IT-Sicherheits- & Datenschutzstandards',
    eyebrow: 'Revenue Operations · Prädiktive Analysen · Workflow-Engine',
    heroTitle: 'Steuern Sie Ihren gesamten Kundenlebenszyklus in einem System.',
    heroSubtitle:
      'Verwalten Sie Leads, Pipeline-Chancen, Kunden-360-Profile und Supportfälle mit KI-Prognosen und automatisierten Workflows.',
    privateWorkspace: 'Privater Arbeitsbereich pro Konto',
    bullet1: 'Leads, Konten, Kontakte, Kanban-Pipeline und Service Cloud.',
    bullet2: 'KI-Lead-Scoring, Risikoanalyse, Abwanderungsprognose und Antworten.',
    bullet3: 'No-Code-Workflows, Gesprächsanalyse und Quoten-Simulator.',
    archLabel: 'Einheitliche Umsatzarchitektur',
    archTitle: 'Entwickelt für Vertriebsteams, Customer Success und RevOps.',
    stat1Title: '6 Phasen',
    stat1Desc: 'Kanban-Pipeline mit gewichteter Bewertung und Risikoanalyse',
    stat2Title: '9 KI-Flows',
    stat2Desc: 'Scoring, Prognosen, Transkript-Analyse und Support-Entwürfe',
    stat3Title: 'Regel-Engine',
    stat3Desc: 'Automatisierte Abläufe mit Audit-Protokollen',
    stat4Title: 'Horizon Lab',
    stat4Desc: 'Sprachnotizen, nutzungsbasierte Abrechnung und Simulator',
  },
  home: {
    workspaceReady: 'Arbeitsbereich bereit',
    emptyTitle: 'Starten Sie Ihren Revenue-Arbeitsbereich',
    emptySubtitle:
      'Ihre CRM-Datenbank ist verbunden und leer. Laden Sie Beispieldaten oder fügen Sie Ihren ersten Lead hinzu.',
    loadSample: 'Beispieldaten laden',
    loadingSample: 'Beispieldaten werden geladen...',
    addFirstLead: 'Ersten Lead hinzufügen',
    executiveOverview: 'Management-Übersicht',
    revenueCommand: 'Umsatz-Cockpit',
    generateBrief: 'KI-Executive-Brief erstellen',
    generatingBrief: 'Wird erstellt...',
    openPipeline: 'Offene Pipeline',
    activeDeals: 'aktive Deals',
    weightedForecast: 'Gewichtete Prognose',
    probabilityAdjusted: 'Wahrscheinlichkeitsangepasst',
    closedWon: 'Gewonnen',
    winRate: 'Abschlussquote',
    openServiceCases: 'Offene Fälle',
    accountsAtRisk: 'gefährdete Konten',
    activeWorkflows: 'Aktive Workflows',
    totalRuns: 'Durchläufe gesamt',
    pipelineByStage: 'Pipeline nach Phase',
    pipelineByStageDesc: 'Gesamtwert über aktive Verkaufsphasen',
    openBoard: 'Board öffnen',
    attentionRequired: 'Handlungsbedarf',
    attentionRequiredDesc: 'Gefährdete Konten und eskalierte Fälle',
    viewCases: 'Fälle ansehen',
    allHealthy: 'Alle Konten sind gesund und es sind keine Fälle offen.',
    topOpportunities: 'Top-Verkaufschancen',
    topOpportunitiesDesc: 'Nach Deal-Wert sortiert',
    runAiForecast: 'KI-Prognose starten',
    colOpportunity: 'Chance',
    colAccount: 'Konto',
    colStage: 'Phase',
    colRisk: 'Risiko',
    colCloseDate: 'Abschluss',
    colAmount: 'Betrag',
  },
  dataExchange: {
    adminOnlyTitle: 'Nur Admin',
    lockedHeading: 'Administratorzugriff erforderlich',
    pageTitle: 'Datenaustausch',
    pageSubtitle:
      'Excel, CSV, Parquet, JSON, ZIP-Archive oder öffentliche Links hochladen und vollständige Backups herunterladen.',
    uploadTitle: 'Datei hochladen',
    linkTitle: 'Über Link importieren',
    downloadsTitle: 'Workspace-Daten herunterladen (Nur Admin)',
  },
};

const ar: TranslationDict = {
  loadingApp: 'جاري تحميل LedgerLens...',
  sync: 'مزامنة',
  signIn: 'تسجيل الدخول',
  signingIn: 'جاري الدخول...',
  signInGoogle: 'الدخول باستخدام Google',
  connectingAccount: 'جاري ربط الحساب...',
  signOut: 'تسجيل الخروج',
  securityButton: 'الأمان و DPDP',
  securityShort: 'الأمان',
  navGroups: {
    salesService: 'المبيعات والخدمة',
    marketingAiData: 'التسويق والذكاء والبيانات',
    platformGovernance: 'المنصة والحوكمة',
  },
  nav: {
    home: 'لوحة القيادة',
    leads: 'العملاء المحتملون',
    opportunities: 'الفرص البيعية',
    accounts: 'الحسابات وجهات الاتصال',
    partners: 'المناطق والشركاء',
    cases: 'الخدمة والعمليات الميدانية',
    marketing: 'الحملات والتجارة',
    agents: 'وكلاء الذكاء الاصطناعي',
    workflows: 'محرك سير العمل',
    analytics: 'التحليلات وبيانات 360',
    collaboration: 'قنوات الفريق',
    platform: 'منشئ المنصة',
    compliance: 'الأمان والامتثال',
    'data-exchange': 'تبادل البيانات (المشرف)',
    hub: 'مركز العائد والأدوار',
    horizon: 'المزايا القادمة',
    releases: 'الإصدارات والتراجع',
    settings: 'الإعدادات والبيانات',
  },
  signInScreen: {
    safetyNav: 'الأمان والامتثال',
    salesPipelineNav: 'خط المبيعات',
    predictiveAiNav: 'الذكاء التنبؤي',
    automationNav: 'الأتمتة',
    safetyBannerTitle: 'ضوابط أمان تقنية المعلومات والخصوصية',
    eyebrow: 'عمليات الإيرادات · التحليلات التنبؤية · محرك الأتمتة',
    heroTitle: 'أدر دورة حياة العملاء بالكامل من نظام ذكي واحد.',
    heroSubtitle:
      'قم بإدارة العملاء المحتملين والفرص والحسابات وتذاكر الدعم مع توقعات الذكاء الاصطناعي وسير العمل الآلي.',
    privateWorkspace: 'مساحة عمل خاصة متزامنة لكل حساب',
    bullet1: 'إدارة العملاء المحتملين والحسابات ولوحة الصفقات وخدمة العملاء.',
    bullet2: 'تقييم ذكي فوري وتوقع مخاطر الصفقات وصياغة الحلول.',
    bullet3: 'أتمتة بدون كود وتحليل المكالمات ومحاكي الحصص.',
    archLabel: 'بنية إيرادات موحدة',
    archTitle: 'مصممة لفرق المبيعات السريعة ونجاح العملاء وعمليات الإيرادات.',
    stat1Title: '6 مراحل',
    stat1Desc: 'لوحة صفقات بحساب القيمة المرجحة وتقييم المخاطر',
    stat2Title: '9 مسارات ذكاء',
    stat2Desc: 'تقييم العملاء والتوقعات وتحليل المكالمات وصياغة الردود',
    stat3Title: 'محرك قواعد',
    stat3Desc: 'أتمتة حسب الشروط مع سجلات تدقيق فورية',
    stat4Title: 'مختبر أفق',
    stat4Desc: 'تحويل الملاحظات الصوتية والفوترة حسب الاستخدام',
  },
  home: {
    workspaceReady: 'مساحة العمل جاهزة',
    emptyTitle: 'ابدأ ببناء مساحة عمل الإيرادات',
    emptySubtitle:
      'قاعدة بياناتك متصلة وفارغة حالياً. حمّل بيانات تجريبية لاستكشاف المزايا أو أضف أول عميل محتمل.',
    loadSample: 'تحميل بيانات تجريبية',
    loadingSample: 'جاري التحميل...',
    addFirstLead: 'إضافة أول عميل',
    executiveOverview: 'نظرة تنفيذية',
    revenueCommand: 'قيادة الإيرادات',
    generateBrief: 'إنشاء ملخص تنفيذي ذكي',
    generatingBrief: 'جاري الإنشاء...',
    openPipeline: 'الصفقات المفتوحة',
    activeDeals: 'صفقة نشطة',
    weightedForecast: 'التوقع المرجح',
    probabilityAdjusted: 'معدّل حسب الاحتمالية',
    closedWon: 'الصفقات الرابحة',
    winRate: 'نسبة النجاح',
    openServiceCases: 'التذاكر المفتوحة',
    accountsAtRisk: 'حسابات معرضة للخطر',
    activeWorkflows: 'مسارات عمل نشطة',
    totalRuns: 'إجمالي التشغيل',
    pipelineByStage: 'الصفقات حسب المرحلة',
    pipelineByStageDesc: 'إجمالي قيمة الفرص عبر المراحل النشطة',
    openBoard: 'فتح اللوحة',
    attentionRequired: 'تتطلب اهتماماً',
    attentionRequiredDesc: 'الحسابات عالية المخاطر والتذاكر المصعّدة',
    viewCases: 'عرض التذاكر',
    allHealthy: 'جميع الحسابات سليمة ولا توجد تذاكر مفتوحة.',
    topOpportunities: 'أبرز الفرص النشطة',
    topOpportunitiesDesc: 'مرتبة حسب قيمة الصفقة',
    runAiForecast: 'تشغيل التوقع الذكي',
    colOpportunity: 'الفرصة',
    colAccount: 'الحساب',
    colStage: 'المرحلة',
    colRisk: 'المخاطر',
    colCloseDate: 'تاريخ الإغلاق',
    colAmount: 'القيمة',
  },
  dataExchange: {
    adminOnlyTitle: 'للمشرف فقط',
    lockedHeading: 'يتطلب صلاحية المشرف',
    pageTitle: 'تبادل البيانات',
    pageSubtitle:
      'رفع واستيراد ملفات Excel و CSV و Parquet و JSON و ZIP أو الروابط العامة، وتنزيل نسخ احتياطية كاملة.',
    uploadTitle: 'رفع ملف بيانات',
    linkTitle: 'الاستيراد من رابط',
    downloadsTitle: 'تنزيل بيانات مساحة العمل (للمشرف فقط)',
  },
};

const zh: TranslationDict = {
  loadingApp: '正在加载 LedgerLens...',
  sync: '同步',
  signIn: '登录',
  signingIn: '登录中...',
  signInGoogle: '使用 Google 登录',
  connectingAccount: '正在连接账户...',
  signOut: '退出登录',
  securityButton: '安全与 DPDP',
  securityShort: '安全',
  navGroups: {
    salesService: '销售与服务',
    marketingAiData: '营销、AI 与数据',
    platformGovernance: '平台与治理',
  },
  nav: {
    home: '总览控制台',
    leads: '潜在客户',
    opportunities: '商机管道',
    accounts: '客户与联系人',
    partners: '区域与合作伙伴',
    cases: '客服与现场服务',
    marketing: '营销与电商',
    agents: 'Agentforce 智能体',
    workflows: '工作流引擎',
    analytics: '分析与数据 360',
    collaboration: '团队频道',
    platform: '平台构建器',
    compliance: '安全与合规',
    'data-exchange': '数据交换（管理员）',
    hub: '角色与 ROI 中心',
    horizon: '即将推出',
    releases: '版本与回滚',
    settings: '设置与数据',
  },
  signInScreen: {
    safetyNav: '安全与合规',
    salesPipelineNav: '销售管道',
    predictiveAiNav: '预测 AI',
    automationNav: '自动化',
    safetyBannerTitle: 'IT 安全与隐私合规控制',
    eyebrow: '企业营收运营 · 预测分析 · 工作流引擎',
    heroTitle: '在一个智能系统中管理完整的客户生命周期。',
    heroSubtitle:
      '结合 AI 营收预测、自动化工作流与对话智能，统一管理线索、商机、客户 360 与服务工单。',
    privateWorkspace: '按账户独立同步的私有工作区',
    bullet1: '全流程线索、客户、联系人、商机看板与服务云。',
    bullet2: '实时 AI 评分、交易风险评估、流失预测与回复草稿。',
    bullet3: '无代码工作流构建器、通话摘要提取与配额模拟器。',
    archLabel: '统一营收架构',
    archTitle: '专为高效销售团队、客户成功与 RevOps 打造。',
    stat1Title: '6 个阶段',
    stat1Desc: '加权金额计算与风险审查的看板管道',
    stat2Title: '9 个 AI 流程',
    stat2Desc: '线索评分、营收预测、纪要提取与客服草拟',
    stat3Title: '规则引擎',
    stat3Desc: '带实时审计日志的条件触发自动化',
    stat4Title: 'Horizon 实验室',
    stat4Desc: '语音记录解析、按量计费与配额模拟',
  },
  home: {
    workspaceReady: '工作区就绪',
    emptyTitle: '开始构建您的营收工作区',
    emptySubtitle: '您的私有 CRM 数据库已连接且为空。加载示例数据快速体验，或添加第一位潜在客户。',
    loadSample: '加载示例数据',
    loadingSample: '正在加载...',
    addFirstLead: '添加第一位线索',
    executiveOverview: '高管总览',
    revenueCommand: '营收指挥台',
    generateBrief: '生成 AI 执行简报',
    generatingBrief: '生成中...',
    openPipeline: '进行中管道',
    activeDeals: '笔活跃交易',
    weightedForecast: '加权预测',
    probabilityAdjusted: '按概率调整',
    closedWon: '已赢单',
    winRate: '赢单率',
    openServiceCases: '待处理工单',
    accountsAtRisk: '个风险客户',
    activeWorkflows: '活跃工作流',
    totalRuns: '次累计执行',
    pipelineByStage: '按阶段统计管道',
    pipelineByStageDesc: '活跃漏斗各阶段的商机总金额',
    openBoard: '打开看板',
    attentionRequired: '需要关注',
    attentionRequiredDesc: '风险客户与升级工单',
    viewCases: '查看工单',
    allHealthy: '所有客户状态健康，当前无待处理工单。',
    topOpportunities: '核心活跃商机',
    topOpportunitiesDesc: '按商机金额排序',
    runAiForecast: '运行 AI 预测',
    colOpportunity: '商机',
    colAccount: '客户',
    colStage: '阶段',
    colRisk: '风险',
    colCloseDate: '预计成交',
    colAmount: '金额',
  },
  dataExchange: {
    adminOnlyTitle: '仅限管理员',
    lockedHeading: '需要管理员权限',
    pageTitle: '数据交换',
    pageSubtitle: '上传与导入 Excel、CSV、Parquet、JSON、ZIP 或公开链接，并下载完整工作区备份。',
    uploadTitle: '上传数据文件',
    linkTitle: '从链接导入',
    downloadsTitle: '下载工作区数据（仅限管理员）',
  },
};

const ur: TranslationDict = {
  loadingApp: 'LedgerLens لوڈ ہو رہا ہے...',
  sync: 'سنک',
  signIn: 'سائن ان',
  signingIn: 'سائن ان ہو رہا ہے...',
  signInGoogle: 'Google سے سائن ان کریں',
  connectingAccount: 'اکاؤنٹ منسلک ہو رہا ہے...',
  signOut: 'سائن آؤٹ',
  securityButton: 'سیکیورٹی اور DPDP',
  securityShort: 'سیکیورٹی',
  navGroups: {
    salesService: 'سیلز اور سروس',
    marketingAiData: 'مارکیٹنگ، AI اور ڈیٹا',
    platformGovernance: 'پلیٹ فارم اور گورننس',
  },
  nav: {
    home: 'کمانڈ ہوم',
    leads: 'لیڈز',
    opportunities: 'مواقع (پائپ لائن)',
    accounts: 'اکاؤنٹس اور رابطے',
    partners: 'علاقے اور شراکت دار',
    cases: 'سروس اور فیلڈ آپس',
    marketing: 'مہمات اور کامرس',
    agents: 'ایجنٹ فورس',
    workflows: 'ورک فلو انجن',
    analytics: 'اینالیٹکس اور ڈیٹا 360',
    collaboration: 'ٹیم چینلز',
    platform: 'پلیٹ فارم بلڈر',
    compliance: 'حفاظت اور تعمیل',
    'data-exchange': 'ڈیٹا ایکسچینج (ایڈمن)',
    hub: 'ایکسپلورر اور ROI ہب',
    horizon: 'آنے والے فیچرز',
    releases: 'ریلیز اور رول بیک',
    settings: 'سیٹنگز اور ڈیٹا',
  },
  signInScreen: {
    safetyNav: 'حفاظت اور سیکیورٹی',
    salesPipelineNav: 'سیلز پائپ لائن',
    predictiveAiNav: 'پریڈیکٹیو AI',
    automationNav: 'آٹومیشن',
    safetyBannerTitle: 'IT حفاظت اور رازداری کنٹرولز',
    eyebrow: 'انٹرپرائز ریونیو آپریشنز · پریڈیکٹیو اینالیٹکس · ورک فلو انجن',
    heroTitle: 'ایک ہی ذہین نظام سے اپنے پورے کسٹمر لائف سائیکل کو چلائیں۔',
    heroSubtitle:
      'AI پیش گوئی، خودکار ورک فلو اور گفتگو کے تجزیے کے ساتھ لیڈز، مواقع، اکاؤنٹس اور سپورٹ کیسز کا انتظام کریں۔',
    privateWorkspace: 'ہر اکاؤنٹ کے لیے الگ محفوظ ورک اسپیس',
    bullet1: 'لیڈز، اکاؤنٹس، رابطے، کانبان پائپ لائن اور سروس کلاؤڈ۔',
    bullet2: 'ریئل ٹائم AI اسکورنگ، ڈیل خطرے کی پیش گوئی اور حل کے مسودے۔',
    bullet3: 'بغیر کوڈ ورک فلو بلڈر، کال تجزیہ اور کوٹہ سمیلیٹر۔',
    archLabel: 'متحد ریونیو آرکیٹیکچر',
    archTitle: 'تیز رفتار سیلز ٹیموں اور کسٹمر سکسس لیڈرز کے لیے تیار کردہ۔',
    stat1Title: '6 مراحل',
    stat1Desc: 'وزنی قیمت کے حساب اور خطرے کے جائزے کے ساتھ کانبان پائپ لائن',
    stat2Title: '9 AI فلوز',
    stat2Desc: 'لیڈ اسکورنگ، پیش گوئیاں، کال تجزیہ اور جواب کی تیاری',
    stat3Title: 'رول انجن',
    stat3Desc: 'لائیو آڈٹ لاگز کے ساتھ خودکار قوانین',
    stat4Title: 'ہورائزن لیب',
    stat4Desc: 'وائس نوٹس کا تجزیہ، استعمال پر بلنگ اور کوٹہ سمیلیٹر',
  },
  home: {
    workspaceReady: 'ورک اسپیس تیار ہے',
    emptyTitle: 'اپنا ریونیو ورک اسپیس بنانا شروع کریں',
    emptySubtitle:
      'آپ کا نجی CRM ڈیٹا بیس منسلک اور خالی ہے۔ فیچرز دیکھنے کے لیے نمونہ ڈیٹا لوڈ کریں یا پہلی لیڈ شامل کریں۔',
    loadSample: 'نمونہ ڈیٹا لوڈ کریں',
    loadingSample: 'لوڈ ہو رہا ہے...',
    addFirstLead: 'پہلی لیڈ شامل کریں',
    executiveOverview: 'ایگزیکٹو جائزہ',
    revenueCommand: 'ریونیو کمانڈ',
    generateBrief: 'AI ایگزیکٹو خلاصہ بنائیں',
    generatingBrief: 'خلاصہ بن رہا ہے...',
    openPipeline: 'کھلی پائپ لائن',
    activeDeals: 'فعال ڈیلز',
    weightedForecast: 'وزنی پیش گوئی',
    probabilityAdjusted: 'امکان کے مطابق',
    closedWon: 'جیتی گئی ڈیلز',
    winRate: 'جیت کی شرح',
    openServiceCases: 'کھلے کیسز',
    accountsAtRisk: 'خطرے والے اکاؤنٹس',
    activeWorkflows: 'فعال ورک فلو',
    totalRuns: 'کل رنز',
    pipelineByStage: 'مرحلے کے لحاظ سے پائپ لائن',
    pipelineByStageDesc: 'فعال مراحل میں کل مواقع کی مالیت',
    openBoard: 'بورڈ کھولیں',
    attentionRequired: 'توجہ درکار',
    attentionRequiredDesc: 'خطرے والے اکاؤنٹس اور اہم کیسز',
    viewCases: 'کیسز دیکھیں',
    allHealthy: 'تمام اکاؤنٹس بہتر ہیں اور کوئی کیس کھلا نہیں۔',
    topOpportunities: 'نمایاں فعال مواقع',
    topOpportunitiesDesc: 'ڈیل کی مالیت کے لحاظ سے ترتیب',
    runAiForecast: 'AI پیش گوئی چلائیں',
    colOpportunity: 'موقع',
    colAccount: 'اکاؤنٹ',
    colStage: 'مرحلہ',
    colRisk: 'خطرہ',
    colCloseDate: 'آخری تاریخ',
    colAmount: 'رقم',
  },
  dataExchange: {
    adminOnlyTitle: 'صرف ایڈمن',
    lockedHeading: 'ایڈمن رسائی درکار ہے',
    pageTitle: 'ڈیٹا ایکسچینج',
    pageSubtitle:
      'Excel، CSV، Parquet، JSON، ZIP فائلیں یا عوامی لنکس اپ لوڈ کریں اور مکمل ورک اسپیس بیک اپ ڈاؤن لوڈ کریں۔',
    uploadTitle: 'ڈیٹا فائل اپ لوڈ کریں',
    linkTitle: 'لنک سے درآمد کریں',
    downloadsTitle: 'ورک اسپیس ڈیٹا ڈاؤن لوڈ کریں (صرف ایڈمن)',
  },
};

const DICTIONARIES: Record<LanguageCode, TranslationDict> = {
  en,
  hi,
  es,
  fr,
  de,
  ar,
  zh,
  ur,
};

const STORAGE_KEY = 'ledgerlens_lang';

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (code: LanguageCode) => void;
  t: TranslationDict;
  dir: 'ltr' | 'rtl';
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => {},
  t: en,
  dir: 'ltr',
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as LanguageCode | null;
      if (saved && saved in DICTIONARIES) return saved;
    } catch {
      // Ignore storage errors
    }
    return 'en';
  });

  const option = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0],
    [language]
  );

  useEffect(() => {
    document.documentElement.lang = option.code;
    document.documentElement.dir = option.dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, option.code);
    } catch {
      // Ignore storage errors
    }
  }, [option]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage: setLanguageState,
      t: DICTIONARIES[language],
      dir: option.dir,
    }),
    [language, option.dir]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
