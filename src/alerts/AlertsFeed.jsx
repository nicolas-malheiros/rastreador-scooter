import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  Box,
  Card,
  CircularProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import NotificationsIcon from '@mui/icons-material/NotificationsNoneOutlined';
import EmptyState from '../common/components/EmptyState';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatNotificationTitle } from '../common/util/formatter';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useRestriction } from '../common/util/permissions';
import { eventsActions } from '../store';
import { ALERTS_LAST_READ_KEY } from '../store/events';
import { describeEvent, eventTime, toneColor } from './alertTypes';

const HISTORY_DAYS = 7;

const fill = (text, values) =>
  Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, value),
    text,
  );

const dayLabel = (time, t) => {
  const day = dayjs(time);
  if (day.isSame(dayjs(), 'day')) return t('alertsToday');
  if (day.isSame(dayjs().subtract(1, 'day'), 'day')) return t('alertsYesterday');
  return day.format('dddd, D MMM');
};

const EventRow = ({ event, unread }) => {
  const t = useTranslation();
  const theme = useTheme();
  const { malveon } = theme;
  const navigate = useNavigate();
  const devices = useSelector((state) => state.devices.items);
  const geofences = useSelector((state) => state.geofences.items);

  const { icon, tone, phrase } = describeEvent(event);
  const color = toneColor(malveon, tone);
  const device = devices[event.deviceId]?.name || t('alertsYourScooter');
  const place = geofences[event.geofenceId]?.name || t('alertsAPlace');

  const title = phrase
    ? fill(t(phrase), { device, place })
    : `${device} · ${formatNotificationTitle(t, {
        type: event.type,
        attributes: { alarms: event.attributes?.alarm },
      })}`;

  const content = (
    <>
      <ListItemAvatar sx={{ minWidth: 56 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: `${malveon.radius.pill}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color,
            backgroundColor: alpha(color, 0.14),
          }}
        >
          {icon}
        </Box>
      </ListItemAvatar>
      <ListItemText
        primary={title}
        secondary={dayjs(event.eventTime).format('HH:mm')}
        slotProps={{
          primary: {
            sx: {
              fontWeight: unread
                ? malveon.typography.weight.semibold
                : malveon.typography.weight.medium,
              overflowWrap: 'anywhere',
            },
          },
        }}
      />
      {unread && (
        <Box
          aria-label={t('alertsNew')}
          sx={{
            width: 10,
            height: 10,
            ml: 1,
            flexShrink: 0,
            borderRadius: `${malveon.radius.pill}px`,
            backgroundColor: 'primary.main',
          }}
        />
      )}
    </>
  );

  if (event.id && event.positionId) {
    return (
      <ListItem disablePadding>
        <ListItemButton onClick={() => navigate(`/event/${event.id}`)} sx={{ minHeight: 64 }}>
          {content}
        </ListItemButton>
      </ListItem>
    );
  }
  return <ListItem sx={{ minHeight: 64 }}>{content}</ListItem>;
};

// Feed de alertas: eventos ao vivo (state.events) + últimos 7 dias do servidor, agrupados por dia.
const AlertsFeed = ({ onOpenRules }) => {
  const t = useTranslation();
  const dispatch = useDispatch();
  const { malveon } = useTheme();
  const disableReports = useRestriction('disableReports');

  const live = useSelector((state) => state.events.items);
  const deviceIds = useSelector((state) => Object.keys(state.devices.items).join(','));
  const lastReadTime = useSelector((state) => state.events.lastReadTime);

  // "novo" = chegou depois da visita anterior (fotografado ao abrir a tela)
  const [readBefore] = useState(lastReadTime);
  const [history, setHistory] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      if (!deviceIds || disableReports) {
        setHistory([]);
        return;
      }
      const query = new URLSearchParams({
        from: dayjs().subtract(HISTORY_DAYS, 'day').startOf('day').toISOString(),
        to: dayjs().toISOString(),
      });
      deviceIds.split(',').forEach((id) => query.append('deviceId', id));
      try {
        const response = await fetchOrThrow(`/api/reports/events?${query.toString()}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        setHistory(await response.json());
      } catch (error) {
        // sem histórico (ex.: sem permissão de relatórios): o feed mostra só o que chegar ao vivo
        if (error.name !== 'AbortError') setHistory([]);
      }
    };
    load();
    return () => controller.abort();
  }, [deviceIds, disableReports]);

  // abriu a tela: tudo o que está aqui conta como visto (zera o badge)
  useEffect(() => {
    const now = Date.now();
    window.localStorage.setItem(ALERTS_LAST_READ_KEY, String(now));
    dispatch(eventsActions.markAllRead(now));
  }, [dispatch, live.length]);

  const groups = useMemo(() => {
    const byId = new Map();
    [...(history || []), ...live].forEach((event) => {
      byId.set(event.id ?? `${event.type}-${event.eventTime}-${event.deviceId}`, event);
    });
    const sorted = [...byId.values()].sort((a, b) => eventTime(b) - eventTime(a));
    const result = [];
    sorted.forEach((event) => {
      const key = dayjs(eventTime(event)).format('YYYY-MM-DD');
      const last = result[result.length - 1];
      if (last?.key === key) {
        last.events.push(event);
      } else {
        result.push({ key, time: eventTime(event), events: [event] });
      }
    });
    return result;
  }, [history, live]);

  if (history === null) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!groups.length) {
    return (
      <EmptyState
        icon={<NotificationsIcon />}
        title={t('alertsEmptyTitle')}
        description={t('alertsEmptyText')}
        actionLabel={t('alertsEmptyAction')}
        onAction={onOpenRules}
        sx={{ minHeight: 'auto', py: 8 }}
      />
    );
  }

  return groups.map((group) => (
    <Box component="section" key={group.key} sx={{ mb: 3 }}>
      <Typography
        component="h2"
        color="text.secondary"
        sx={{
          px: 1,
          mb: 1,
          fontSize: malveon.typography.size.sm,
          fontWeight: malveon.typography.weight.semibold,
          '&::first-letter': { textTransform: 'uppercase' },
        }}
      >
        {dayLabel(group.time, t)}
      </Typography>
      <Card
        elevation={0}
        sx={{
          borderRadius: `${malveon.radius.card}px`,
          border: `1px solid ${malveon.surface.border}`,
          boxShadow: malveon.shadow.sm,
        }}
      >
        <List
          disablePadding
          sx={{ '& > li + li': { borderTop: `1px solid ${malveon.surface.border}` } }}
        >
          {group.events.map((event) => (
            <EventRow
              key={event.id ?? `${event.type}-${event.eventTime}`}
              event={event}
              unread={eventTime(event) > readBefore}
            />
          ))}
        </List>
      </Card>
    </Box>
  ));
};

export default AlertsFeed;
