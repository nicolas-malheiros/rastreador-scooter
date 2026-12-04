import {
  FormControl,
  FormHelperText,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from '@mui/material';
import { BILLING_CYCLES, PLANS } from '../plans';
import { fromDateInput, getPlan, toDateInput } from '../subscription';
import useAdminTranslation from './useAdminTranslation';

const CYCLE_KEYS = { monthly: 'subscriptionMonthly', yearly: 'subscriptionYearly' };

// Campos de plano compartilhados entre o wizard e a página do cliente.
// value: { plan, planPrice, billingCycle, deviceLimit, expirationTime, notes }
const PlanFields = ({ value, onChange, admin, showExpiration = true, showNotes = true }) => {
  const t = useAdminTranslation();

  const set = (changes) => onChange({ ...value, ...changes });

  const handlePlan = (name) => {
    const plan = getPlan(name);
    if (plan) {
      set({
        plan: plan.name,
        planPrice: plan.price,
        billingCycle: plan.billingCycle,
        ...(admin ? { deviceLimit: plan.deviceLimit } : {}),
      });
    } else {
      set({ plan: name });
    }
  };

  const planNames = PLANS.map((plan) => plan.name);
  if (value.plan && !planNames.includes(value.plan)) {
    planNames.push(value.plan);
  }

  return (
    <>
      <FormControl fullWidth>
        <InputLabel>{t('subscriptionPlan')}</InputLabel>
        <Select
          label={t('subscriptionPlan')}
          value={value.plan || ''}
          onChange={(e) => handlePlan(e.target.value)}
        >
          {planNames.map((name) => (
            <MenuItem key={name} value={name}>
              {name}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <TextField
        type="number"
        label={t('subscriptionPlanPrice')}
        value={value.planPrice ?? ''}
        onChange={(e) => set({ planPrice: e.target.value === '' ? '' : Number(e.target.value) })}
        slotProps={{
          input: { startAdornment: <InputAdornment position="start">R$</InputAdornment> },
          htmlInput: { min: 0, step: '0.01', inputMode: 'decimal' },
        }}
        fullWidth
      />
      <FormControl fullWidth>
        <InputLabel>{t('subscriptionBillingCycle')}</InputLabel>
        <Select
          label={t('subscriptionBillingCycle')}
          value={value.billingCycle || 'monthly'}
          onChange={(e) => set({ billingCycle: e.target.value })}
        >
          {BILLING_CYCLES.map((cycle) => (
            <MenuItem key={cycle} value={cycle}>
              {t(CYCLE_KEYS[cycle])}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <TextField
        type="number"
        label={t('userDeviceLimit')}
        value={value.deviceLimit ?? ''}
        onChange={(e) => set({ deviceLimit: Number(e.target.value) })}
        disabled={!admin}
        helperText={
          admin ? t('subscriptionDeviceLimitHelp') : t('subscriptionDeviceLimitAdminOnly')
        }
        slotProps={{ htmlInput: { min: -1, step: 1, inputMode: 'numeric' } }}
        fullWidth
      />
      {showExpiration && (
        <FormControl fullWidth>
          <TextField
            type="date"
            label={t('subscriptionExpiration')}
            value={toDateInput(value.expirationTime)}
            onChange={(e) => set({ expirationTime: fromDateInput(e.target.value) })}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
          />
          {!admin && <FormHelperText>{t('subscriptionManagerExpirationHelp')}</FormHelperText>}
        </FormControl>
      )}
      {showNotes && (
        <TextField
          label={t('subscriptionNotes')}
          value={value.notes || ''}
          onChange={(e) => set({ notes: e.target.value })}
          multiline
          minRows={2}
          fullWidth
        />
      )}
    </>
  );
};

export default PlanFields;
