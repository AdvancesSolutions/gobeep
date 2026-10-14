import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Dimensions, TextInput, Alert, Modal, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { BarChart3, Megaphone, Users, Building2, UserCheck, ArrowLeft, Plus, Pause, Play, Check, PencilLine, TrendingUp, TrendingDown, QrCode } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown, SlideInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

// ── Dados do Banco de Dados Simulado ─────────────────────────────────────────
import { advertisers, getAdvertiserCampaigns, formatNumber, initialLeads, Lead } from '../constants/advertisers';
import { io } from 'socket.io-client';
import Constants from 'expo-constants';

const hostIp = Constants.expoConfig?.hostUri?.split(':')[0] || '10.0.2.2';
const socket = io(`http://${hostIp}:3002`);

const currentAdvertiserId = "adv1"; // Coca-Cola Brasil
const advertiserData = advertisers.find(a => a.id === currentAdvertiserId) || advertisers[0];
const initialCampaigns = getAdvertiserCampaigns(currentAdvertiserId);

// ── Sub-screens ───────────────────────────────────────────────────────────────
import { Campaign } from '../constants/advertisers';

const MetricsTab = ({ activeCampaigns, totals, leads, liveInteractions }: { activeCampaigns: Campaign[], totals: any, leads: Lead[], liveInteractions: number }) => (
  <View className="px-5 pt-4 gap-4">
    <View className="flex-row flex-wrap gap-3">
      <Animated.View entering={FadeInDown.delay(0).springify()} className="bg-card rounded-2xl border border-border p-4 relative overflow-hidden" style={{ width: (width - 52) / 2 }}>
        {liveInteractions > 0 && (
          <View className="absolute inset-0 bg-green-500/10 pointer-events-none" />
        )}
        <View className="flex-row items-center gap-1.5 mb-1.5">
           <View className="w-1.5 h-1.5 rounded-full bg-green-500" />
           <Text className="text-[9px] font-bold text-green-500 uppercase">Segunda Tela</Text>
        </View>
        <Text className="text-xl font-black text-foreground mt-0">{formatNumber(liveInteractions)}</Text>
        <Text className="text-[10px] text-muted-foreground">Engajamentos Live</Text>
      </Animated.View>
      {[
        { label: "Impressões", value: formatNumber(totals.impressions), desc: "Campanhas ativas" },
        { label: "Cliques", value: formatNumber(totals.clicks), desc: "Taxa média 3,4%" },
        { label: "ROI", value: `${totals.roi}x`, desc: "Retorno médio" },
      ].map((s, i) => (
        <Animated.View key={s.label} entering={FadeInDown.delay((i + 1) * 60).springify()} className="bg-card rounded-2xl border border-border p-4" style={{ width: (width - 52) / 2 }}>
          <Text className="text-xs text-muted-foreground">{s.label}</Text>
          <Text className="text-xl font-black text-foreground mt-2">{s.value}</Text>
          <Text className="text-[10px] text-muted-foreground">{s.desc}</Text>
        </Animated.View>
      ))}
    </View>

    <Animated.View entering={FadeInDown.delay(300).springify()} className="bg-card rounded-2xl border border-border p-4 mt-2">
      <View className="flex-row items-center justify-between mb-4">
        <View>
          <Text className="text-sm font-semibold text-foreground">Leads Recentes</Text>
          <Text className="text-[10px] text-muted-foreground">Últimos contatos interessados</Text>
        </View>
        <Text className="text-[10px] font-bold text-primary">VER TODOS</Text>
      </View>
      <View className="gap-3">
        {leads.slice(0, 3).map((lead) => (
          <View key={lead.id} className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-3">
              <View className="w-8 h-8 rounded-full bg-primary/10 items-center justify-center">
                <Text className="text-xs font-bold text-primary">{lead.name.charAt(0)}</Text>
              </View>
              <View>
                <Text className="text-xs font-bold text-foreground">{lead.name}</Text>
                <Text className="text-[10px] text-muted-foreground">{lead.campaignName}</Text>
              </View>
            </View>
            <View className={`px-2 py-0.5 rounded-full ${lead.status === 'converted' ? 'bg-emerald-500/15' : lead.status === 'new' ? 'bg-blue-500/15' : lead.status === 'lost' ? 'bg-rose-500/15' : 'bg-amber-500/15'}`}>
              <Text className={`text-[9px] font-bold ${lead.status === 'converted' ? 'text-emerald-500' : lead.status === 'new' ? 'text-blue-500' : lead.status === 'lost' ? 'text-rose-500' : 'text-amber-500'}`}>
                {lead.status.toUpperCase()}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </Animated.View>
  </View>
);

const AdsTab = ({ campaigns, onToggle, onOpenCreate, onTestAd, playingAdId, onEdit, adLayouts, selectedLayoutId, onSelectLayout }: { campaigns: Campaign[], onToggle: (id: string) => void, onOpenCreate: () => void, onTestAd: (camp: Campaign) => void, playingAdId: string | null, onEdit: (camp: Campaign) => void, adLayouts: { id: string; name: string }[], selectedLayoutId: string, onSelectLayout: (id: string) => void }) => (
  <View className="px-5 pt-4 gap-4">
    <Animated.View entering={FadeInDown.delay(100).springify()} className="bg-card rounded-2xl border border-border p-4">
      <View className="flex-row items-center justify-between mb-4">
        <View>
          <Text className="text-sm font-semibold text-foreground">Nova campanha</Text>
          <Text className="text-[10px] text-muted-foreground">Crie rapidamente no painel</Text>
        </View>
        <TouchableOpacity onPress={onOpenCreate} className="bg-primary px-3 py-1.5 rounded-lg flex-row items-center gap-1">
          <Plus size={14} color="#000" />
          <Text className="text-xs font-bold text-black">Criar</Text>
        </TouchableOpacity>
      </View>
      <View className="bg-muted rounded-xl p-3">
        <Text className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Simulador</Text>
        <Text className="text-xs text-foreground mb-2">Com R$ 10.000,00 você alcança aprox. 80.000 pessoas únicas.</Text>
      </View>
    </Animated.View>

    <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider mt-2">Suas Campanhas</Text>
    {campaigns.map((c, i) => (
      <Animated.View key={c.id} entering={FadeInDown.delay(150 + i * 50).springify()} className="bg-card rounded-2xl border border-border p-4">
        <View className="flex-row justify-between mb-3">
          <View>
            <Text className="text-sm font-bold text-foreground">{c.name}</Text>
            <Text className="text-[10px] text-muted-foreground mt-0.5">{c.startDate} - {c.endDate}</Text>
          </View>
          <TouchableOpacity onPress={() => onToggle(c.id)} className="w-8 h-8 rounded-xl bg-card-dark items-center justify-center">
            {c.status === "ativa" ? <Pause size={14} color="#fff" /> : <Play size={14} color="#fff" />}
          </TouchableOpacity>
        </View>
        <View className="flex-row items-center gap-2 mb-3">
          <View className={`px-2 py-0.5 rounded-full ${c.status === "ativa" ? "bg-emerald-500/15" : c.status === "pausada" ? "bg-muted" : "bg-destructive/15"}`}>
            <Text className={`text-[9px] font-bold ${c.status === "ativa" ? "text-emerald-500" : c.status === "pausada" ? "text-muted-foreground" : "text-destructive"}`}>
              {c.status.toUpperCase()}
            </Text>
          </View>
          <Text className="text-[10px] font-bold text-muted-foreground">Gasto: R$ {formatNumber(c.spent)} / {formatNumber(c.budget)}</Text>
        </View>
        <View className="flex-row justify-between bg-muted/40 p-3 rounded-xl">
          <View className="items-center">
            <Text className="text-[10px] text-muted-foreground mb-0.5">Impressões</Text>
            <Text className="text-xs font-bold text-foreground">{formatNumber(c.impressions)}</Text>
          </View>
          <View className="items-center">
            <Text className="text-[10px] text-muted-foreground mb-0.5">Cliques</Text>
            <Text className="text-xs font-bold text-foreground">{formatNumber(c.clicks)}</Text>
          </View>
          <View className="items-center">
            <Text className="text-[10px] text-muted-foreground mb-0.5">ROI</Text>
            <Text className="text-xs font-bold text-foreground">{c.ctr}x</Text>
            </View>

            {/* Ações Rápidas */}
            <View className="border-t border-border pt-4 mt-2 gap-2">
              {/* Layout Selector */}
              {adLayouts.length > 0 && (
                <View className="mb-1">
                  <Text className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Formato TV</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} className="gap-2">
                    <View className="flex-row gap-2">
                      {adLayouts.map(l => (
                        <TouchableOpacity
                          key={l.id}
                          onPress={() => onSelectLayout(l.id)}
                          className={`px-3 py-1.5 rounded-lg border ${selectedLayoutId === l.id ? 'bg-primary/20 border-primary/40' : 'bg-muted border-transparent'}`}
                        >
                          <Text className={`text-[10px] font-bold ${selectedLayoutId === l.id ? 'text-primary' : 'text-muted-foreground'}`}>{l.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                </View>
              )}
              <View className="flex-row gap-2">
                <TouchableOpacity onPress={() => onTestAd(c)} className={`${playingAdId === c.id ? 'bg-red-500/20' : 'bg-primary/20'} px-4 py-2 rounded-lg flex-row items-center gap-2 flex-1`}>
                  {playingAdId === c.id ? <Pause size={16} color="#ef4444" /> : <Play size={16} color="#ffcc00" />}
                  <Text className={`${playingAdId === c.id ? 'text-red-500' : 'text-primary'} font-bold text-xs`}>
                    {playingAdId === c.id ? 'Parar na TV' : 'Testar na TV'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => onEdit(c)} className="bg-white/10 px-4 py-2 rounded-lg flex-row items-center gap-2">
                  <PencilLine size={16} color="#ffffff" />
                  <Text className="text-white font-bold text-xs">Editar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Animated.View>
    ))}
  </View>
);

// ── Main Screen ───────────────────────────────────────────────────────────────

type Tab = "metrics" | "ads" | "leads";
const tabs: { id: Tab; label: string; icon: any }[] = [
  { id: "metrics", label: "Métricas", icon: BarChart3 },
  { id: "ads", label: "Campanhas", icon: Megaphone },
  { id: "leads", label: "Leads", icon: UserCheck },
];

export default function AdvertiserDashboardScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<Tab>("metrics");
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialCampaigns);
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [liveInteractions, setLiveInteractions] = useState(0);

  // Modal de Criação / Edição
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCampId, setEditingCampId] = useState<string | null>(null);
  const [newCampName, setNewCampName] = useState('');
  const [newCampBudget, setNewCampBudget] = useState('');
  const [newCampType, setNewCampType] = useState<string>('L_BAR');
  const [newCampSize, setNewCampSize] = useState<'FULL' | 'HALF'>('FULL');
  const [newCampUrl, setNewCampUrl] = useState('https://images.unsplash.com/photo-1622322303027-142271fc1a77?w=1080&q=80');
  const [newCampTargetUrl, setNewCampTargetUrl] = useState('https://beepapp.com.br/download');

  // Ad layouts loaded from backend
  const [adLayouts, setAdLayouts] = useState<{ id: string; name: string }[]>([]);
  const [selectedLayoutId, setSelectedLayoutId] = useState('OVERLAY');

  // Ad testing state
  const [playingAdId, setPlayingAdId] = useState<string | null>(null);

  const simBudget = parseFloat(newCampBudget.replace(/[^0-9.]/g, '')) || 0;
  const simReach = Math.floor(simBudget * 8);
  const simImpressions = Math.floor(simBudget * 24);

  const handleCreateCampaign = () => {
    if (!newCampName || !newCampBudget) return;
    
    if (editingCampId) {
      setCampaigns(prev => prev.map(c => c.id === editingCampId ? {
        ...c,
        name: newCampName,
        budget: parseFloat(newCampBudget.replace(/[^0-9.]/g, '')),
        layout: `${newCampType}_${newCampSize}` as any,
        adUrl: newCampUrl,
        targetUrl: newCampTargetUrl
      } : c));
    } else {
      const newCamp: Campaign = {
        id: `c_new_${Date.now()}`,
        advertiserId: currentAdvertiserId,
        name: newCampName,
        programIds: ["g1"],
        status: "ativa",
        budget: parseFloat(newCampBudget.replace(/[^0-9.]/g, '')),
        spent: 0,
        impressions: 0,
        clicks: 0,
        reach: 0,
        startDate: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        endDate: 'Contínuo',
        layout: `${newCampType}_${newCampSize}` as any,
        adUrl: newCampUrl,
        targetUrl: newCampTargetUrl
      };
      setCampaigns(prev => [newCamp, ...prev]);
    }
    
    setShowCreateModal(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleOpenCreate = () => {
    setEditingCampId(null);
    setNewCampName('');
    setNewCampBudget('');
    setNewCampType('L_BAR');
    setNewCampSize('FULL');
    setNewCampUrl('https://images.unsplash.com/photo-1622322303027-142271fc1a77?w=1080&q=80');
    setNewCampTargetUrl('https://beepapp.com.br/download');
    setShowCreateModal(true);
  };

  const handleEditCampaign = (camp: Campaign) => {
    setEditingCampId(camp.id);
    setNewCampName(camp.name);
    setNewCampBudget(camp.budget.toString());
    const layoutType = camp.layout?.includes('HORIZONTAL') ? 'HORIZONTAL' : 'L_BAR';
    const layoutSize = camp.layout?.includes('HALF') ? 'HALF' : 'FULL';
    setNewCampType(layoutType);
    setNewCampSize(layoutSize);
    setNewCampUrl(camp.adUrl || 'https://images.unsplash.com/photo-1622322303027-142271fc1a77?w=1080&q=80');
    setNewCampTargetUrl(camp.targetUrl || 'https://beepapp.com.br/download');
    setShowCreateModal(true);
  };

  const handleTestAd = (camp: Campaign) => {
    if (playingAdId === camp.id) {
      socket.emit('tv_ad_end', { campaignId: camp.id, advertiserId: currentAdvertiserId });
      setPlayingAdId(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      socket.emit('tv_ad_start', { 
        campaignId: camp.id,
        id: camp.id,
        layout: selectedLayoutId, 
        adUrl: camp.adUrl || 'https://images.unsplash.com/photo-1622322303027-142271fc1a77?w=1080&q=80', 
        targetUrl: camp.targetUrl,
        advertiserId: currentAdvertiserId 
      });
      setPlayingAdId(camp.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  React.useEffect(() => {
    socket.on('new_lead', (leadData: Lead) => {
      setLeads((prev) => [leadData, ...prev]);
      setLiveInteractions((prev) => prev + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    });

    socket.on('new_recognition', () => {
      setLiveInteractions((prev) => prev + 1);
    });

    socket.on('poll_vote', () => {
      setLiveInteractions((prev) => prev + 1);
    });

    // Sincronização em tempo real com Dash e TV
    socket.on('campaign_status_sync', (data: { campaignId: string; status: 'active' | 'paused' }) => {
      if (data?.campaignId) {
        setCampaigns((prev) =>
          prev.map((c) => (c.id === data.campaignId ? { ...c, status: data.status === 'active' ? 'ativa' : 'pausada' } : c))
        );
        if (data.status === 'active') {
          setPlayingAdId(data.campaignId);
        } else {
          setPlayingAdId((curr) => (curr === data.campaignId ? null : curr));
        }
      }
    });

    socket.on('active_ads_update', (activeAds: { campaignId: string }[]) => {
      if (Array.isArray(activeAds)) {
        const activeIds = new Set(activeAds.map(a => a.campaignId));
        setCampaigns((prev) =>
          prev.map((c) => {
            if (activeIds.has(c.id)) {
              return { ...c, status: "ativa" };
            }
            return c;
          })
        );
      }
    });

    socket.emit('get_active_ads');

    return () => {
      socket.off('new_lead');
      socket.off('new_recognition');
      socket.off('poll_vote');
      socket.off('campaign_status_sync');
      socket.off('active_ads_update');
    };
  }, []);

  React.useEffect(() => {
    fetch(`http://${hostIp}:3002/admin/layouts`)
      .then(r => r.ok ? r.json() : [])
      .then((data: { id: string; name: string }[]) => {
        setAdLayouts(data);
        if (data.length > 0) setSelectedLayoutId(data[0].id);
      })
      .catch(() => {});
    socket.on('layouts_updated', (data: { id: string; name: string }[]) => {
      setAdLayouts(data);
    });
    return () => { socket.off('layouts_updated'); };
  }, []);

  const activeCampaigns = campaigns.filter((c) => c.status === "ativa" || c.status === "active");
  const totals = useMemo(() => {
    const impressions = activeCampaigns.reduce((sum, c) => sum + c.impressions, 0);
    const clicks = activeCampaigns.reduce((sum, c) => sum + c.clicks, 0);
    const reach = activeCampaigns.reduce((sum, c) => sum + c.reach, 0);
    const roi = activeCampaigns.length ? +(activeCampaigns.reduce((sum, c) => sum + c.ctr, 0) / activeCampaigns.length).toFixed(2) : 0;
    return { impressions, clicks, reach, roi };
  }, [activeCampaigns]);

  const toggleCampaign = (id: string) => {
    Haptics.impactAsync();
    const camp = campaigns.find(c => c.id === id);
    const newStatus = camp?.status === "ativa" ? "pausada" : "ativa";
    
    if (newStatus === "ativa") {
      socket.emit('tv_ad_start', {
        campaignId: id,
        id: id,
        layout: selectedLayoutId,
        adUrl: camp?.adUrl || 'https://images.unsplash.com/photo-1622322303027-142271fc1a77?w=1080&q=80',
        targetUrl: camp?.targetUrl,
        advertiserId: currentAdvertiserId
      });
      setPlayingAdId(id);
    } else {
      socket.emit('tv_ad_end', {
        campaignId: id,
        advertiserId: currentAdvertiserId
      });
      setPlayingAdId(null);
    }

    setCampaigns(prev => prev.map(c => c.id === id ? { ...c, status: newStatus } : c));
  };

  return (
    <View className="flex-1 bg-background">
      {/* Top Bar */}
      <View style={{ paddingTop: insets.top }} className="bg-card-dark px-5 pb-4">
        <View className="flex-row items-center justify-between mt-4">
          <View className="flex-row items-center gap-3">
            <TouchableOpacity onPress={() => router.back()} className="w-8 h-8 rounded-lg bg-white/10 items-center justify-center">
              <ArrowLeft size={16} color="rgba(255,255,255,0.7)" />
            </TouchableOpacity>
            <View>
              <Text className="text-[10px] text-card-dark-foreground/40 uppercase tracking-wider font-bold">Anunciante</Text>
              <Text className="text-base font-black text-card-dark-foreground">{advertiserData.name}</Text>
            </View>
          </View>
          <View className="flex-row items-center gap-1 bg-primary/20 px-2 py-1 rounded-lg">
            <Megaphone size={14} color="#ffcc00" />
            <Text className="text-[10px] font-bold text-primary">ATIVAS {activeCampaigns.length}</Text>
          </View>
        </View>
      </View>

      {/* Tab Bar */}
      <View className="flex-row bg-muted/50 mx-5 mt-4 mb-2 rounded-xl p-1">
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => { setActiveTab(tab.id); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 10,
                borderRadius: 8,
                backgroundColor: isActive ? '#1c1c1e' : 'transparent',
                shadowColor: isActive ? '#000' : 'transparent',
                shadowOpacity: 0.1,
                shadowRadius: 2,
                elevation: isActive ? 1 : 0
              }}
            >
              <tab.icon size={14} color={isActive ? "#3b82f6" : "#888"} />
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: isActive ? '#fff' : '#888' }}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Content */}
      <ScrollView contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 20, 40) }} showsVerticalScrollIndicator={false}>
        {activeTab === "metrics" && <MetricsTab activeCampaigns={activeCampaigns} totals={totals} leads={leads} liveInteractions={liveInteractions} />}
        {activeTab === "ads" && <AdsTab campaigns={campaigns} onToggle={toggleCampaign} onOpenCreate={handleOpenCreate} onTestAd={handleTestAd} playingAdId={playingAdId} onEdit={handleEditCampaign} adLayouts={adLayouts} selectedLayoutId={selectedLayoutId} onSelectLayout={setSelectedLayoutId} />}
        {activeTab === "leads" && (
          <View className="px-5 pt-4 gap-3">
            <Text className="text-sm font-bold text-foreground mb-2">Todos os Leads</Text>
            {leads.map((lead) => (
              <View key={lead.id} className="bg-card border border-border p-4 rounded-2xl">
                <View className="flex-row justify-between mb-2">
                  <Text className="font-bold text-foreground">{lead.name}</Text>
                  <View className={`px-2 py-0.5 rounded-full ${lead.status === 'new' ? 'bg-blue-500/15' : 'bg-emerald-500/15'}`}>
                    <Text className={`text-[9px] font-bold ${lead.status === 'new' ? 'text-blue-500' : 'text-emerald-500'}`}>
                      {lead.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text className="text-xs text-muted-foreground">{lead.email} | {lead.phone}</Text>
                <Text className="text-[10px] text-muted-foreground mt-1">Via {lead.campaignName} - {lead.date}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal Criar Campanha */}
      <Modal visible={showCreateModal} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 justify-end bg-black/80">
          <View className="bg-card rounded-t-3xl p-6" style={{ paddingBottom: Math.max(insets.bottom + 20, 20) }}>
            <View className="flex-row justify-between items-center mb-6">
              <Text className="text-xl font-black text-foreground">{editingCampId ? 'Editar Campanha' : 'Criar Nova Campanha'}</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)} className="bg-card p-2 rounded-full">
                <Text className="text-white font-bold text-lg leading-none">×</Text>
              </TouchableOpacity>
            </View>

            <View className="gap-4">
              <View>
                <Text className="text-xs font-bold text-muted-foreground mb-2">NOME DA CAMPANHA</Text>
                <TextInput
                  value={newCampName}
                  onChangeText={setNewCampName}
                  placeholder="Ex: Black Friday 2026"
                  placeholderTextColor="#666"
                  className="bg-background border border-border rounded-xl px-4 py-3 text-foreground font-bold"
                />
              </View>

              <View>
                <Text className="text-xs font-bold text-muted-foreground mb-2">ORÇAMENTO TOTAL (R$)</Text>
                <TextInput
                  value={newCampBudget}
                  onChangeText={setNewCampBudget}
                  placeholder="Ex: 5000"
                  placeholderTextColor="#666"
                  keyboardType="numeric"
                  className="bg-background border border-border rounded-xl px-4 py-3 text-foreground font-bold text-lg text-primary"
                />
              </View>

              <View>
                <Text className="text-xs font-bold text-muted-foreground mb-2">FORMATO</Text>
                <View className="flex-row gap-2">
                  <TouchableOpacity onPress={() => setNewCampType('L_BAR')} className={`flex-1 py-3 rounded-xl border items-center ${newCampType === 'L_BAR' ? 'bg-primary/20 border-primary' : 'bg-background border-border'}`}>
                    <Text className={`font-bold ${newCampType === 'L_BAR' ? 'text-primary' : 'text-muted-foreground'}`}>L-Bar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setNewCampType('HORIZONTAL')} className={`flex-1 py-3 rounded-xl border items-center ${newCampType === 'HORIZONTAL' ? 'bg-primary/20 border-primary' : 'bg-background border-border'}`}>
                    <Text className={`font-bold ${newCampType === 'HORIZONTAL' ? 'text-primary' : 'text-muted-foreground'}`}>Horizontal</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View>
                <Text className="text-xs font-bold text-muted-foreground mb-2">ÁREA OCUPADA</Text>
                <View className="flex-row gap-2">
                  <TouchableOpacity onPress={() => setNewCampSize('FULL')} className={`flex-1 py-3 rounded-xl border items-center ${newCampSize === 'FULL' ? 'bg-primary/20 border-primary' : 'bg-background border-border'}`}>
                    <Text className={`font-bold ${newCampSize === 'FULL' ? 'text-primary' : 'text-muted-foreground'}`}>Completo (Premium)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setNewCampSize('HALF')} className={`flex-1 py-3 rounded-xl border items-center ${newCampSize === 'HALF' ? 'bg-primary/20 border-primary' : 'bg-background border-border'}`}>
                    <Text className={`font-bold ${newCampSize === 'HALF' ? 'text-primary' : 'text-muted-foreground'}`}>Metade (Padrão)</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View>
                <Text className="text-xs font-bold text-muted-foreground mb-2">URL DA MÍDIA (IMAGEM/VÍDEO)</Text>
                <TextInput
                  value={newCampUrl}
                  onChangeText={setNewCampUrl}
                  placeholder="https://..."
                  placeholderTextColor="#666"
                  className="bg-background border border-border rounded-xl px-4 py-3 text-foreground font-bold"
                />
              </View>
              <View>
                <Text className="text-xs font-bold text-muted-foreground mb-2">LINK DE DESTINO (CALL TO ACTION)</Text>
                <TextInput
                  value={newCampTargetUrl}
                  onChangeText={setNewCampTargetUrl}
                  placeholder="https://sua-loja.com ou App Store..."
                  placeholderTextColor="#666"
                  className="bg-background border border-border rounded-xl px-4 py-3 text-foreground font-bold"
                />
                
                {/* Visualizador do QRCode dinâmico */}
                {newCampTargetUrl.trim().length > 0 && (
                  <Animated.View entering={FadeIn} className="mt-4 flex-row items-center bg-card p-3 rounded-xl border border-border">
                    <View className="bg-white p-2 rounded-lg mr-4">
                      <Image 
                        source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=80x80&data=${encodeURIComponent(newCampTargetUrl)}` }} 
                        style={{ width: 64, height: 64 }}
                      />
                    </View>
                    <View className="flex-1">
                      <View className="flex-row items-center gap-1.5 mb-1">
                        <QrCode size={14} color="#ffcc00" />
                        <Text className="text-xs font-bold text-primary">QR Code Gerado</Text>
                      </View>
                      <Text className="text-[10px] text-muted-foreground">Este QR Code será exibido na SmartTV redirecionando para a URL escolhida.</Text>
                    </View>
                  </Animated.View>
                )}
              </View>

              <View className="bg-primary/10 border border-primary/20 rounded-xl p-4 mt-2">
                <Text className="text-[10px] font-bold text-primary uppercase tracking-wider mb-2">Estimativa de Alcance (Simulador)</Text>
                <View className="flex-row justify-between">
                  <View>
                    <Text className="text-xs text-muted-foreground">Pessoas Únicas</Text>
                    <Text className="text-lg font-black text-foreground">{formatNumber(simReach)}</Text>
                  </View>
                  <View>
                    <Text className="text-xs text-muted-foreground">Impressões Tvs</Text>
                    <Text className="text-lg font-black text-foreground">{formatNumber(simImpressions)}</Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity onPress={handleCreateCampaign} className="bg-primary py-4 rounded-xl items-center mt-4">
                <Text className="text-black font-black text-lg">{editingCampId ? 'Salvar Alterações' : 'Lançar Campanha'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
