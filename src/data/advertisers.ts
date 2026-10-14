export type CampaignStatus =
  | "active"
  | "paused"
  | "ativa"
  | "pausada"
  | "encerrada";

export type Campaign = {
  id: string;
  name: string;
  advertiserId: string;
  programIds: string[];
  startDate: string;
  endDate: string;
  ctr: number;
  status: CampaignStatus;
  impressions: number;
  clicks: number;
  reach: number;
  budget: number;
  spent: number;
  period?: string;
  qrPlacements?: string[];
};

export type LeadStatus = "new" | "contacted" | "converted" | "lost";

export type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  campaignName: string;
  date: string;
  status: LeadStatus;
};

export type Advertiser = {
  id: string;
  name: string;
  contactEmail: string;
  industry: string;
  logo: string;
};

export const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const formatNumber = (value: number) =>
  value.toLocaleString("pt-BR");

export const initialLeads: Lead[] = [
  {
    id: "l1",
    name: "Maria Oliveira",
    email: "maria.oliveira@email.com",
    phone: "(11) 98888-1234",
    campaignName: "Festival de Inverno",
    date: "Há 2 horas",
    status: "new",
  },
  {
    id: "l2",
    name: "João Santos",
    email: "joao.santos@email.com",
    phone: "(21) 99666-5678",
    campaignName: "Semana do Esporte",
    date: "Há 5 horas",
    status: "contacted",
  },
  {
    id: "l3",
    name: "Ana Pereira",
    email: "ana.pereira@email.com",
    phone: "(31) 99777-9012",
    campaignName: "Festival de Inverno",
    date: "Ontem",
    status: "converted",
  },
  {
    id: "l4",
    name: "Carlos Lima",
    email: "carlos.lima@email.com",
    phone: "(41) 99555-3456",
    campaignName: "Semana do Esporte",
    date: "Há 3 dias",
    status: "lost",
  },
];
