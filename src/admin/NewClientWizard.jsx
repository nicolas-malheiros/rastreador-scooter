import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  FormControlLabel,
  Step,
  StepLabel,
  Stepper,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from '../settings/components/SettingsMenu';
import PasswordField from '../common/components/PasswordField';
import { useCatch } from '../reactHelper';
import { useAdministrator } from '../common/util/permissions';
import { errorsActions } from '../store';
import { createUser, linkDeviceByImei } from './clientsApi';
import { DEFAULT_PLAN } from './plans';
import { addCycle, formatBRL, formatDate, getPlan } from './subscription';
import useAdminTranslation from './components/useAdminTranslation';
import PlanFields from './components/PlanFields';

const STEP_CLIENT = 0;
const STEP_PLAN = 1;
const STEP_DEVICE = 2;
const STEP_REVIEW = 3;

const initialPlan = () => {
  const plan = getPlan(DEFAULT_PLAN);
  return {
    plan: plan.name,
    planPrice: plan.price,
    billingCycle: plan.billingCycle,
    deviceLimit: plan.deviceLimit,
    expirationTime: addCycle(dayjs(), plan.billingCycle).endOf('day').toISOString(),
    notes: '',
  };
};

const ReviewRow = ({ label, value }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.5 }}>
    <Typography variant="body2" color="textSecondary">
      {label}
    </Typography>
    <Typography variant="body2" fontWeight={600} align="right" sx={{ wordBreak: 'break-word' }}>
      {value || '—'}
    </Typography>
  </Box>
);

const NewClientWizard = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const t = useAdminTranslation();

  const admin = useAdministrator();
  const openIdForced = useSelector((state) => state.session.server.openIdForce);

  const [step, setStep] = useState(STEP_CLIENT);
  const [client, setClient] = useState({ name: '', email: '', phone: '', password: '' });
  const [plan, setPlan] = useState(initialPlan);
  const [paymentReceived, setPaymentReceived] = useState(true);
  const [device, setDevice] = useState({ uniqueId: '', name: '' });
  const [busy, setBusy] = useState(false);

  const steps = [
    t('subscriptionStepClient'),
    t('subscriptionStepPlan'),
    t('subscriptionStepDevice'),
    t('subscriptionStepReview'),
  ];

  const stepValid = () => {
    switch (step) {
      case STEP_CLIENT:
        return Boolean(
          client.name.trim() && client.email.trim() && (client.password || openIdForced),
        );
      case STEP_PLAN:
        return Boolean(plan.plan && plan.expirationTime);
      default:
        return true;
    }
  };

  const handleCreate = useCatch(async () => {
    setBusy(true);
    try {
      const attributes = {
        plan: plan.plan,
        planPrice: plan.planPrice === '' ? 0 : Number(plan.planPrice),
        billingCycle: plan.billingCycle,
        ...(plan.notes ? { notes: plan.notes } : {}),
        ...(paymentReceived ? { lastPaymentAt: new Date().toISOString() } : {}),
      };
      const created = await createUser({
        name: client.name.trim(),
        email: client.email.trim(),
        phone: client.phone.trim(),
        ...(client.password ? { password: client.password } : {}),
        expirationTime: plan.expirationTime,
        // Só o administrador pode definir o limite; para gerentes o Traccar recusa o campo.
        ...(admin ? { deviceLimit: plan.deviceLimit } : {}),
        attributes,
      });
      if (device.uniqueId.trim()) {
        try {
          await linkDeviceByImei({
            userId: created.id,
            uniqueId: device.uniqueId,
            name: device.name,
            admin,
          });
        } catch (error) {
          dispatch(errorsActions.push(`${t('subscriptionDeviceLinkFailed')} ${error.message}`));
        }
      }
      navigate(`/admin/clients/${created.id}`, { replace: true });
    } finally {
      setBusy(false);
    }
  });

  const renderStep = () => {
    switch (step) {
      case STEP_CLIENT:
        return (
          <>
            <TextField
              label={t('sharedName')}
              value={client.name}
              onChange={(e) => setClient({ ...client, name: e.target.value })}
              autoFocus
              fullWidth
            />
            <TextField
              label={t('userEmail')}
              type="email"
              value={client.email}
              onChange={(e) => setClient({ ...client, email: e.target.value })}
              helperText={t('subscriptionEmailHelp')}
              fullWidth
            />
            <TextField
              label={t('sharedPhone')}
              value={client.phone}
              onChange={(e) => setClient({ ...client, phone: e.target.value })}
              placeholder="(47) 99999-9999"
              slotProps={{ htmlInput: { inputMode: 'tel' } }}
              fullWidth
            />
            {!openIdForced && (
              <PasswordField
                label={t('userPassword')}
                value={client.password}
                onChange={(e) => setClient({ ...client, password: e.target.value })}
              />
            )}
          </>
        );
      case STEP_PLAN:
        return (
          <>
            <PlanFields value={plan} onChange={setPlan} admin={admin} />
            <FormControlLabel
              control={
                <Switch
                  checked={paymentReceived}
                  onChange={(e) => setPaymentReceived(e.target.checked)}
                />
              }
              label={t('subscriptionPaymentReceived')}
            />
          </>
        );
      case STEP_DEVICE:
        return (
          <>
            <Typography variant="body2" color="textSecondary">
              {t('subscriptionDeviceOptional')}
            </Typography>
            <TextField
              label={t('subscriptionImei')}
              value={device.uniqueId}
              onChange={(e) => setDevice({ ...device, uniqueId: e.target.value })}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              fullWidth
            />
            <TextField
              label={t('subscriptionDeviceName')}
              value={device.name}
              onChange={(e) => setDevice({ ...device, name: e.target.value })}
              placeholder={client.name ? `Scooter ${client.name.split(' ')[0]}` : ''}
              fullWidth
            />
          </>
        );
      default:
        return (
          <Box>
            <ReviewRow label={t('sharedName')} value={client.name} />
            <ReviewRow label={t('userEmail')} value={client.email} />
            <ReviewRow label={t('sharedPhone')} value={client.phone} />
            <ReviewRow label={t('subscriptionPlan')} value={plan.plan} />
            <ReviewRow
              label={t('subscriptionPlanPrice')}
              value={`${formatBRL(plan.planPrice)} / ${t(plan.billingCycle === 'yearly' ? 'subscriptionYearly' : 'subscriptionMonthly')}`}
            />
            <ReviewRow
              label={t('userDeviceLimit')}
              value={
                admin
                  ? String(plan.deviceLimit === -1 ? t('subscriptionUnlimited') : plan.deviceLimit)
                  : t('subscriptionServerDefault')
              }
            />
            <ReviewRow
              label={t('subscriptionExpiration')}
              value={formatDate(plan.expirationTime)}
            />
            <ReviewRow
              label={t('subscriptionLastPayment')}
              value={paymentReceived ? formatDate(new Date()) : ''}
            />
            <ReviewRow label={t('sharedDevice')} value={device.uniqueId.trim()} />
          </Box>
        );
    }
  };

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['admTitle', 'adminNewClient']}>
      <Container maxWidth="sm" sx={{ py: 2 }}>
        <Stepper activeStep={step} alternativeLabel sx={{ mb: 2 }}>
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
        <Card
          elevation={0}
          sx={{
            borderRadius: (theme) => `${theme.malveon.radius.card}px`,
            border: 1,
            borderColor: 'divider',
          }}
        >
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {renderStep()}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, pt: 1 }}>
              <Button
                onClick={() =>
                  step === STEP_CLIENT ? navigate('/admin/clients') : setStep(step - 1)
                }
                disabled={busy}
              >
                {step === STEP_CLIENT ? t('sharedCancel') : t('subscriptionBack')}
              </Button>
              {step < STEP_REVIEW ? (
                <Button
                  variant="contained"
                  onClick={() => setStep(step + 1)}
                  disabled={!stepValid()}
                >
                  {step === STEP_DEVICE && !device.uniqueId.trim()
                    ? t('subscriptionSkip')
                    : t('subscriptionNext')}
                </Button>
              ) : (
                <Button variant="contained" onClick={handleCreate} disabled={busy}>
                  {t('subscriptionCreate')}
                </Button>
              )}
            </Box>
          </CardContent>
        </Card>
      </Container>
    </PageLayout>
  );
};

export default NewClientWizard;
