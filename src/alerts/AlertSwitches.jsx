import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, CircularProgress, Switch, Typography } from '@mui/material';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAsyncTask, useCatch } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { ListCard, ListRow } from '../account/components/ListCard';
import { ALERT_RULES, matchesRule } from './alertTypes';

const ruleState = (rule, notifications) => {
  const matches = rule.notifications.map((spec) =>
    notifications.filter((notification) => matchesRule(notification, spec)),
  );
  const on = matches.every((list) => list.length > 0);
  const own = matches.flat().filter((it) => it.attributes?.malveonRule === rule.key);
  // ligado só por regras de outra pessoa (admin): mostramos ligado, sem deixar desligar daqui
  const managed = on && own.length === 0;
  return { on, own, managed };
};

// "Me avise quando": cada interruptor cria/apaga as notificações do Traccar por baixo
// (canal web, e firebase quando o servidor tiver), valendo para todas as scooters do usuário.
const AlertSwitches = () => {
  const t = useTranslation();
  const readonly = useSelector((state) => Boolean(state.session.user.readonly));

  const [notifications, setNotifications] = useState(null);
  const [channels, setChannels] = useState('web');
  const [busy, setBusy] = useState(null);

  useAsyncTask(async ({ signal }) => {
    const [itemsResponse, notificatorsResponse] = await Promise.all([
      fetchOrThrow('/api/notifications', { signal }),
      fetchOrThrow('/api/notifications/notificators', { signal }),
    ]);
    setNotifications(await itemsResponse.json());
    const available = (await notificatorsResponse.json()).map((it) => it.type);
    setChannels(['web', 'firebase'].filter((it) => available.includes(it)).join(',') || 'web');
  }, []);

  const toggle = useCatch(async (rule, enable) => {
    setBusy(rule.key);
    try {
      if (enable) {
        const created = [];
        const state = ruleState(rule, notifications);
        if (!state.on) {
          for (const spec of rule.notifications) {
            const response = await fetchOrThrow('/api/notifications', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                type: spec.type,
                always: true,
                notificators: channels,
                description: t(rule.label),
                attributes: {
                  malveonRule: rule.key,
                  ...(spec.alarm ? { alarms: spec.alarm } : {}),
                },
              }),
            });
            created.push(await response.json());
          }
        }
        setNotifications((previous) => [...previous, ...created]);
      } else {
        const { own } = ruleState(rule, notifications);
        for (const notification of own) {
          await fetchOrThrow(`/api/notifications/${notification.id}`, { method: 'DELETE' });
        }
        const removed = new Set(own.map((it) => it.id));
        setNotifications((previous) => previous.filter((it) => !removed.has(it.id)));
      }
    } finally {
      setBusy(null);
    }
  });

  if (!notifications) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <>
      <ListCard title={t('alertsNotifyWhen')}>
        {ALERT_RULES.map((rule) => {
          const { on, managed } = ruleState(rule, notifications);
          return (
            <ListRow
              key={rule.key}
              labelRow
              icon={rule.icon}
              title={t(rule.label)}
              description={managed ? t('alertsRuleManaged') : t(rule.description)}
              end={
                busy === rule.key ? (
                  <CircularProgress size={24} sx={{ mx: 1.5 }} />
                ) : (
                  <Switch
                    edge="end"
                    checked={on}
                    disabled={readonly || managed || Boolean(busy)}
                    onChange={(event) => toggle(rule, event.target.checked)}
                    slotProps={{ input: { 'aria-label': t(rule.label) } }}
                  />
                )
              }
            />
          );
        })}
      </ListCard>
      <Typography variant="body2" color="text.secondary" sx={{ px: 1 }}>
        {readonly ? t('alertsRulesReadonly') : t('alertsRulesHint')}
      </Typography>
    </>
  );
};

export default AlertSwitches;
