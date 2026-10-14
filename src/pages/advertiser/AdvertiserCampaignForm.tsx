import { useState } from "framer-motion";
import { X, QrCode, Tv, Smartphone, Bell, MapPin, Calendar, DollarSign, Target } from "lucide-react";
import type { Campaign } from "@/data/advertisers";

interface CampaignFormProps {
  campaign?: Campaign;
  onClose: () => void;
  onSave: (data: Partial<Campaign>) => void;
}

const qrPlacements = [
  { id: "tv_overlay", icon: "📺", label: "Durante o programa", desc: "QR Code sobreposto na tela da TV" },
  { id: "mobile", icon: "📱", label: "No celular", desc: "Enviado para o app dos telespectadores" },
  { id: "push", icon: "🔔", label: "Notificação push", desc: "Como notificação no dispositivo" },
  { id: "map", icon: "🗺️", label: "No mapa do dashboard", desc: "Exibido no painel de espectadores" },
];

export default function AdvertiserCampaignForm({ campaign, onClose, onSave }: CampaignFormProps) {
  const [name, setName] = useState(campaign?.name || "");
  const [budget, setBudget] = useState(campaign?.budget?.toString() || "");
  const [startDate, setStartDate] = useState(campaign?.startDate || "");
  const [endDate, setEndDate] = useState(campaign?.endDate || "");
  const [selectedPlacements, setSelectedPlacements] = useState<string[]>(campaign?.qrPlacements || ["tv_overlay"]);

  const togglePlacement = (id: string) => {
    setSelectedPlacements(prev =>
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ name, budget: Number(budget), startDate, endDate, qrPlacements: selectedPlacements });
    onClose();
  };

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 9999,
      backgroundColor: "rgba(0,0,0,0.7)",
      backdropFilter: "blur(8px)",
      display: "flex", alignItems: "flex-end", justifyContent: "center"
    }}>
      <div style={{
        width: "100%", maxWidth: 480, maxHeight: "90vh",
        backgroundColor: "hsl(var(--card))",
        borderRadius: "24px 24px 0 0",
        border: "1px solid hsl(var(--border))",
        overflowY: "auto",
      }}>
        <form onSubmit={handleSubmit}>
          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 20px 0" }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>{campaign ? "Editar Campanha" : "Nova Campanha"}</h2>
              <p style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.5 }}>Preencha os dados da campanha</p>
            </div>
            <button type="button" onClick={onClose} style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "50%", width: 36, height: 36, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <X size={18} />
            </button>
          </div>

          <div style={{ padding: "20px 20px 32px", display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Nome */}
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 6 }}>
                <Target size={12} style={{ display: "inline", marginRight: 4 }} />
                Nome da Campanha
              </label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                required
                placeholder="Ex: Promoção de Verão"
                style={{
                  width: "100%", padding: "12px 14px", borderRadius: 12,
                  border: "1px solid hsl(var(--border))",
                  backgroundColor: "hsl(var(--background))",
                  color: "inherit", fontSize: 14, outline: "none", boxSizing: "border-box"
                }}
              />
            </div>

            {/* Orçamento */}
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 6 }}>
                <DollarSign size={12} style={{ display: "inline", marginRight: 4 }} />
                Orçamento (R$)
              </label>
              <input
                value={budget}
                onChange={e => setBudget(e.target.value)}
                type="number"
                required
                min="100"
                placeholder="5000"
                style={{
                  width: "100%", padding: "12px 14px", borderRadius: 12,
                  border: "1px solid hsl(var(--border))",
                  backgroundColor: "hsl(var(--background))",
                  color: "inherit", fontSize: 14, outline: "none", boxSizing: "border-box"
                }}
              />
            </div>

            {/* Período */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 6 }}>
                  <Calendar size={12} style={{ display: "inline", marginRight: 4 }} />
                  Início
                </label>
                <input
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  type="date"
                  required
                  style={{
                    width: "100%", padding: "12px 14px", borderRadius: 12,
                    border: "1px solid hsl(var(--border))",
                    backgroundColor: "hsl(var(--background))",
                    color: "inherit", fontSize: 14, outline: "none", boxSizing: "border-box"
                  }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 6 }}>
                  Término
                </label>
                <input
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  type="date"
                  required
                  style={{
                    width: "100%", padding: "12px 14px", borderRadius: 12,
                    border: "1px solid hsl(var(--border))",
                    backgroundColor: "hsl(var(--background))",
                    color: "inherit", fontSize: 14, outline: "none", boxSizing: "border-box"
                  }}
                />
              </div>
            </div>

            {/* QR Code Placement */}
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, opacity: 0.6, textTransform: "uppercase", letterSpacing: 0.5, display: "block", marginBottom: 10 }}>
                <QrCode size={12} style={{ display: "inline", marginRight: 4 }} />
                Onde exibir o QR Code?
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {qrPlacements.map(p => {
                  const selected = selectedPlacements.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePlacement(p.id)}
                      style={{
                        display: "flex", alignItems: "center", gap: 12,
                        padding: "12px 14px", borderRadius: 12,
                        border: `1.5px solid ${selected ? "hsl(var(--primary))" : "hsl(var(--border))"}`,
                        backgroundColor: selected ? "hsl(var(--primary) / 0.1)" : "hsl(var(--background))",
                        cursor: "pointer", textAlign: "left", transition: "all 0.15s"
                      }}
                    >
                      <span style={{ fontSize: 20 }}>{p.icon}</span>
                      <div style={{ flex: 1 }}>
                        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: selected ? "hsl(var(--primary))" : "inherit" }}>{p.label}</p>
                        <p style={{ margin: "2px 0 0", fontSize: 11, opacity: 0.5 }}>{p.desc}</p>
                      </div>
                      <div style={{
                        width: 18, height: 18, borderRadius: "50%",
                        border: `2px solid ${selected ? "hsl(var(--primary))" : "hsl(var(--border))"}`,
                        backgroundColor: selected ? "hsl(var(--primary))" : "transparent",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        flexShrink: 0
                      }}>
                        {selected && <div style={{ width: 6, height: 6, borderRadius: "50%", backgroundColor: "#000" }} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Salvar */}
            <button type="submit" style={{
              width: "100%", padding: "15px", borderRadius: 16,
              backgroundColor: "hsl(var(--primary))",
              color: "#000", fontWeight: 900, fontSize: 16,
              border: "none", cursor: "pointer", marginTop: 4
            }}>
              {campaign ? "Salvar Alterações" : "Criar Campanha"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
