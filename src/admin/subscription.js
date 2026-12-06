import dayjs from 'dayjs';
import { PLANS, EXPIRING_SOON_DAYS, SUPPORT_WHATSAPP } from './plans';
import tokens from '../common/theme/tokens';

export const STATUS_ACTIVE = 'active';
export const STATUS_EXPIRING = 'expiring';
export const STATUS_EXPIRED = 'expired';
export const STATUS_SUSPENDED = 'suspended';

export const STATUSES = [STATUS_ACTIVE, STATUS_EXPIRING, STATUS_EXPIRED, STATUS_SUSPENDED];

export const STATUS_COLORS = {
  [STATUS_ACTIVE]: tokens.brand.main,
  [STATUS_EXPIRING]: tokens.warning,
  [STATUS_EXPIRED]: tokens.danger,
  [STATUS_SUSPENDED]: tokens.status.offline,
};

export const STATUS_LABEL_KEYS = {
  [STATUS_ACTIVE]: 'subscriptionStatusActive',
  [STATUS_EXPIRING]: 'subscriptionStatusExpiring',
  [STATUS_EXPIRED]: 'subscriptionStatusExpired',
  [STATUS_SUSPENDED]: 'subscriptionStatusSuspended',
};

// Ordem usada para listar primeiro quem precisa de atenção.
const STATUS_PRIORITY = {
  [STATUS_EXPIRED]: 0,
  [STATUS_EXPIRING]: 1,
  [STATUS_ACTIVE]: 2,
  [STATUS_SUSPENDED]: 3,
};

const normalizePlanName = (name) =>
  (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

// Aceita o nome com ou sem acento ("Basico" gravado por scripts antigos = "Básico").
export const getPlan = (name) =>
  PLANS.find((plan) => normalizePlanName(plan.name) === normalizePlanName(name));

// Nome do plano para exibir: o nome oficial de plans.js, ou o texto gravado se for um plano avulso.
export const planLabel = (user) => {
  const name = getAttributes(user).plan;
  return getPlan(name)?.name || name || '';
};

export const getAttributes = (user) => user?.attributes || {};

export const getBillingCycle = (user) => {
  const attributes = getAttributes(user);
  return attributes.billingCycle || getPlan(attributes.plan)?.billingCycle || 'monthly';
};

export const getPlanPrice = (user) => {
  const attributes = getAttributes(user);
  const price = Number(attributes.planPrice);
  if (attributes.planPrice !== undefined && attributes.planPrice !== '' && !Number.isNaN(price)) {
    return price;
  }
  return getPlan(attributes.plan)?.price || 0;
};

// Valor mensal equivalente, para o MRR.
export const getMonthlyValue = (user) => {
  const price = getPlanPrice(user);
  return getBillingCycle(user) === 'yearly' ? price / 12 : price;
};

// Dias até o vencimento (negativo se já venceu); null quando não há vencimento.
export const getDaysLeft = (user, now = dayjs()) => {
  if (!user?.expirationTime) {
    return null;
  }
  return Math.ceil(dayjs(user.expirationTime).diff(now, 'hour', true) / 24);
};

export const getStatus = (user, now = dayjs()) => {
  if (user?.disabled) {
    return STATUS_SUSPENDED;
  }
  if (!user?.expirationTime) {
    return STATUS_ACTIVE;
  }
  if (!dayjs(user.expirationTime).isAfter(now)) {
    return STATUS_EXPIRED;
  }
  return getDaysLeft(user, now) <= EXPIRING_SOON_DAYS ? STATUS_EXPIRING : STATUS_ACTIVE;
};

export const compareClients = (a, b) => {
  const byStatus = STATUS_PRIORITY[getStatus(a)] - STATUS_PRIORITY[getStatus(b)];
  if (byStatus !== 0) {
    return byStatus;
  }
  const expA = a.expirationTime ? dayjs(a.expirationTime).valueOf() : Infinity;
  const expB = b.expirationTime ? dayjs(b.expirationTime).valueOf() : Infinity;
  if (expA !== expB) {
    return expA - expB;
  }
  return (a.name || '').localeCompare(b.name || '');
};

// Texto curto do vencimento ("Vence em 3 dias", "Vence amanhã", "Venceu há 2 dias"...).
export const describeExpiration = (user, t, now = dayjs()) => {
  const days = getDaysLeft(user, now);
  if (days === null) {
    return t('subscriptionNoExpiration');
  }
  if (!dayjs(user.expirationTime).isAfter(now)) {
    const ago = Math.max(
      0,
      now.startOf('day').diff(dayjs(user.expirationTime).startOf('day'), 'day'),
    );
    if (ago === 0) return t('subscriptionExpiredToday');
    return ago === 1 ? t('admExpiredOneDayAgo') : t('subscriptionExpiredAgo', { days: ago });
  }
  if (dayjs(user.expirationTime).isSame(now, 'day')) {
    return t('subscriptionExpiresToday');
  }
  return days === 1 ? t('admExpiresInOneDay') : t('subscriptionDaysLeft', { days });
};

export const addCycle = (date, billingCycle) =>
  dayjs(date).add(1, billingCycle === 'yearly' ? 'year' : 'month');

// Nova data de vencimento ao renovar: soma um ciclo a partir do vencimento atual,
// ou a partir de hoje se a assinatura já venceu (ou não tinha vencimento).
export const getRenewedExpiration = (user, now = dayjs()) => {
  const current = user?.expirationTime ? dayjs(user.expirationTime) : null;
  const base = current && current.isAfter(now) ? current : now;
  return addCycle(base, getBillingCycle(user)).endOf('day');
};

export const applyRenewal = (user, now = dayjs()) => ({
  ...user,
  expirationTime: getRenewedExpiration(user, now).toISOString(),
  attributes: { ...getAttributes(user), lastPaymentAt: now.toISOString() },
});

export const computeSummary = (users) => {
  const summary = { active: 0, expiring: 0, expired: 0, suspended: 0, mrr: 0 };
  users.forEach((user) => {
    const status = getStatus(user);
    summary[status] += 1;
    if (status === STATUS_ACTIVE || status === STATUS_EXPIRING) {
      summary.mrr += getMonthlyValue(user);
    }
  });
  return summary;
};

const currencyFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatBRL = (value) => currencyFormat.format(Number(value) || 0);

export const formatDate = (value) => (value ? dayjs(value).format('DD/MM/YYYY') : '');

// Valor para <input type="date"> (data local).
export const toDateInput = (value) => (value ? dayjs(value).format('YYYY-MM-DD') : '');

export const fromDateInput = (value) => (value ? dayjs(value).endOf('day').toISOString() : null);

const onlyDigits = (value) => (value || '').replace(/\D/g, '');

export const whatsappLink = (phone, message) => {
  let digits = onlyDigits(phone);
  if (digits && digits.length <= 11) {
    digits = `55${digits}`;
  }
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
};

export const supportWhatsappLink = (message) => whatsappLink(SUPPORT_WHATSAPP, message);

export const matchesKeyword = (user, keyword) => {
  if (!keyword) {
    return true;
  }
  const needle = keyword.trim().toLowerCase();
  const digits = onlyDigits(keyword);
  return (
    (user.name || '').toLowerCase().includes(needle) ||
    (user.email || '').toLowerCase().includes(needle) ||
    (getAttributes(user).plan || '').toLowerCase().includes(needle) ||
    (digits.length > 0 && onlyDigits(user.phone).includes(digits))
  );
};
