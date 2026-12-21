import React, { useState, useEffect, memo } from 'react';
import { ShoppingBag, Sparkles, X, ExternalLink, QrCode } from 'lucide-react';
import { Socket } from 'socket.io-client';

export interface ProductBannerData {
  id?: string;
  name: string;
  imageUrl: string;
  price: string;
  affiliateUrl?: string;
  description?: string;
  duration?: number;
  triggeredAt?: number;
}

interface TVProductBannerProps {
  socket?: Socket | null;
}

const buildQrImage = (url: string): string => {
  const data = encodeURIComponent(url);
  return 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=' + data;
};

export const TVProductBanner: React.FC<TVProductBannerProps> = memo(function TVProductBanner({ socket }) {
  const [product, setProduct] = useState<ProductBannerData | null>(null);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!socket) return;

    const handleShow = (data: ProductBannerData) => {
      if (data && data.name && data.imageUrl) {
        setProduct(data);
        setProgress(100);
      }
    };

    const handleDismiss = () => {
      setProduct(null);
    };

    socket.on('show_product_banner', handleShow);
    socket.on('dismiss_product_banner', handleDismiss);

    return () => {
      socket.off('show_product_banner', handleShow);
      socket.off('dismiss_product_banner', handleDismiss);
    };
  }, [socket]);

  // Auto-dismiss countdown
  useEffect(() => {
    if (!product) return;
    const duration = product.duration || 25000;
    const interval = 100;
    const step = (interval / duration) * 100;

    const timer = setInterval(() => {
      setProgress(prev => {
        if (prev <= step) {
          clearInterval(timer);
          setProduct(null);
          return 0;
        }
        return prev - step;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [product]);

  if (!product) return null;

  const targetUrl = product.affiliateUrl || 'https://beepapp.com.br/shop';
  const qrUrl = buildQrImage(targetUrl);

  return (
    <div className="fixed bottom-8 right-10 z-[120] max-w-2xl w-[620px] pointer-events-auto animate-slide-up">
      <div className="relative rounded-3xl overflow-hidden bg-[#0c0c14]/95 border-2 border-amber-500/80 shadow-[0_20px_70px_rgba(0,0,0,0.85),0_0_35px_rgba(245,158,11,0.35)] backdrop-blur-xl p-6">
        
        {/* Progress Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-white/10">
          <div 
            className="h-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 transition-all duration-100 ease-linear shadow-[0_0_10px_rgba(245,158,11,0.8)]"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Top Header Tag */}
        <div className="flex items-center justify-between mb-4 mt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black shadow-[0_0_15px_rgba(245,158,11,0.6)]">
              <ShoppingBag size={18} strokeWidth={2.5} />
            </div>
            <span className="font-black text-xs tracking-wider uppercase bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-transparent drop-shadow">
              Shop-the-Look • Visto na TV
            </span>
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
          </div>

          <button
            onClick={() => setProduct(null)}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-all cursor-pointer"
            title="Fechar"
          >
            <X size={15} />
          </button>
        </div>

        {/* Card Body */}
        <div className="flex items-center gap-5">
          {/* Product Image */}
          <div className="relative w-36 h-36 rounded-2xl overflow-hidden bg-black/80 shrink-0 border border-amber-500/40 shadow-xl group">
            <img 
              src={product.imageUrl} 
              alt={product.name} 
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/300x300?text=Look'; }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
          </div>

          {/* Product Info */}
          <div className="flex-1 flex flex-col justify-center min-w-0">
            <h3 className="text-xl font-black text-white leading-snug line-clamp-2 drop-shadow-md mb-1.5">
              {product.name}
            </h3>

            <div className="inline-flex items-center gap-2 mb-2">
              <span className="text-2xl font-black text-gradient-gold drop-shadow-lg tracking-tight">
                {product.price}
              </span>
            </div>

            <p className="text-xs text-white/80 font-medium leading-relaxed mb-1">
              Gostou do look do apresentador? Escaneie ou abra seu BeepApp!
            </p>
          </div>

          {/* QR Code Container */}
          <div className="shrink-0 flex flex-col items-center bg-white p-2.5 rounded-2xl shadow-[0_0_25px_rgba(255,255,255,0.25)] border-2 border-amber-400/80 animate-pulse-subtle">
            <img 
              src={qrUrl} 
              alt="QR Code do Produto" 
              className="w-24 h-24 object-contain"
            />
            <span className="text-[10px] font-black text-black uppercase tracking-wider mt-1 flex items-center gap-1">
              <QrCode size={10} /> Escanear
            </span>
          </div>
        </div>

      </div>
    </div>
  );
});
