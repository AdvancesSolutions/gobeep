export interface Voucher {
  id: string;
  name: string;
  description: string;
  brand: string;
  discount: string;
  stock: number;
  redeemed: number;
  category: string;
  image?: string;
  product?: string;
  status?: string;
  cost?: number;
}

export const initialVouchers: Voucher[] = [
  { id: 'v1', name: '10% OFF', description: 'Desconto em qualquer produto', brand: 'Magazine Luiza', discount: '10%', stock: 500, redeemed: 123, category: 'Varejo' },
  { id: 'v2', name: 'Frete Grátis', description: 'Frete grátis para todo Brasil', brand: 'Amazon Brasil', discount: 'Frete Grátis', stock: 200, redeemed: 87, category: 'E-commerce' },
  { id: 'v3', name: 'R$ 20 OFF', description: 'Desconto em pedidos acima de R$ 50', brand: 'iFood', discount: 'R$ 20', stock: 1000, redeemed: 452, category: 'Alimentação' },
  { id: 'v4', name: '2x1 Cinema', description: 'Compre 1 ingresso, leve 2', brand: 'Cinemark', discount: '2x1', stock: 300, redeemed: 198, category: 'Entretenimento' },
];