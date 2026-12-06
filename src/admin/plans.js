// Configuração comercial da área "Clientes & Assinaturas".
// Edite apenas este arquivo para mudar planos, preços e o contato de suporte.

export const PLANS = [
  { name: 'Básico', price: 29.9, billingCycle: 'monthly', deviceLimit: 1 },
  { name: 'Pro', price: 49.9, billingCycle: 'monthly', deviceLimit: 3 },
  { name: 'Pro Anual', price: 499, billingCycle: 'yearly', deviceLimit: 3 },
];

export const DEFAULT_PLAN = PLANS[0].name;

export const BILLING_CYCLES = ['monthly', 'yearly'];

// Quantos dias antes do vencimento o cliente passa a "Vence em breve".
export const EXPIRING_SOON_DAYS = 7;

// Número de suporte (mesmo usado em Preferências), só dígitos com DDI.
export const SUPPORT_WHATSAPP = '5547988956417';

export const DEFAULT_DEVICE_CATEGORY = 'scooter';

// Cor da marca do WhatsApp (botões de contato). Não é cor da Malveon, por isso fica aqui.
export const WHATSAPP_GREEN = '#25D366';
