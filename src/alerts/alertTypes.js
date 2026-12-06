import { createElement } from 'react';
import PowerIcon from '@mui/icons-material/PowerSettingsNew';
import PowerOffIcon from '@mui/icons-material/PowerOff';
import DirectionsRunIcon from '@mui/icons-material/ElectricScooter';
import LocalParkingIcon from '@mui/icons-material/LocalParking';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import WarningIcon from '@mui/icons-material/WarningAmber';
import SignalOffIcon from '@mui/icons-material/SignalCellularConnectedNoInternet0Bar';
import SignalOnIcon from '@mui/icons-material/SignalCellularAlt';
import SpeedIcon from '@mui/icons-material/Speed';
import LockIcon from '@mui/icons-material/LockOutlined';
import NotificationsIcon from '@mui/icons-material/NotificationsNone';

// ícones como elementos prontos (nada de criar componente durante o render)
const icon = (Component) => createElement(Component, { fontSize: 'small' });

// Como cada evento do Traccar aparece no feed: ícone, cor (token) e frase ({device}, {place}).
const TYPES = {
  ignitionOn: { icon: icon(PowerIcon), tone: 'moving', phrase: 'alertsEventIgnitionOn' },
  ignitionOff: { icon: icon(PowerOffIcon), tone: 'offline', phrase: 'alertsEventIgnitionOff' },
  deviceMoving: { icon: icon(DirectionsRunIcon), tone: 'moving', phrase: 'alertsEventMoving' },
  deviceStopped: { icon: icon(LocalParkingIcon), tone: 'stopped', phrase: 'alertsEventStopped' },
  geofenceEnter: { icon: icon(LoginIcon), tone: 'stopped', phrase: 'alertsEventPlaceEnter' },
  geofenceExit: { icon: icon(LogoutIcon), tone: 'warning', phrase: 'alertsEventPlaceExit' },
  deviceOnline: { icon: icon(SignalOnIcon), tone: 'moving', phrase: 'alertsEventOnline' },
  deviceOffline: { icon: icon(SignalOffIcon), tone: 'offline', phrase: 'alertsEventOffline' },
  deviceUnknown: { icon: icon(SignalOffIcon), tone: 'offline', phrase: 'alertsEventOffline' },
  deviceOverspeed: { icon: icon(SpeedIcon), tone: 'warning', phrase: 'alertsEventOverspeed' },
  commandResult: { icon: icon(LockIcon), tone: 'stopped', phrase: 'alertsEventCommand' },
  queuedCommandSent: { icon: icon(LockIcon), tone: 'stopped', phrase: 'alertsEventCommand' },
};

const ALARMS = {
  powerCut: { icon: icon(BatteryAlertIcon), tone: 'danger', phrase: 'alertsEventPowerCut' },
  powerOff: { icon: icon(BatteryAlertIcon), tone: 'danger', phrase: 'alertsEventPowerCut' },
  lowBattery: { icon: icon(BatteryAlertIcon), tone: 'warning', phrase: 'alertsEventLowBattery' },
};

const FALLBACK = { icon: icon(NotificationsIcon), tone: 'offline', phrase: null };

export const describeEvent = (event) => {
  if (event.type === 'alarm') {
    return (
      ALARMS[event.attributes?.alarm] || {
        icon: icon(WarningIcon),
        tone: 'danger',
        phrase: 'alertsEventAlarm',
      }
    );
  }
  return TYPES[event.type] || FALLBACK;
};

// Cor do tom a partir dos tokens (theme.malveon).
export const toneColor = (malveon, tone) => {
  if (tone === 'danger') return malveon.danger;
  if (tone === 'warning') return malveon.warning;
  return malveon.status[tone] || malveon.status.offline;
};

export const eventTime = (event) => new Date(event.eventTime || event.serverTime || 0).getTime();

// Interruptores de "Me avise quando": cada um vira uma (ou mais) notificação no Traccar.
// O atributo `malveonRule` marca as que o app criou (só essas são apagadas ao desligar).
export const ALERT_RULES = [
  {
    key: 'ignition',
    label: 'alertsRuleIgnition',
    description: 'alertsRuleIgnitionText',
    icon: icon(PowerIcon),
    notifications: [{ type: 'ignitionOn' }],
  },
  {
    key: 'moving',
    label: 'alertsRuleMoving',
    description: 'alertsRuleMovingText',
    icon: icon(DirectionsRunIcon),
    notifications: [{ type: 'deviceMoving' }],
  },
  {
    key: 'places',
    label: 'alertsRulePlaces',
    description: 'alertsRulePlacesText',
    icon: icon(LoginIcon),
    notifications: [{ type: 'geofenceEnter' }, { type: 'geofenceExit' }],
  },
  {
    key: 'powerCut',
    label: 'alertsRulePowerCut',
    description: 'alertsRulePowerCutText',
    icon: icon(BatteryAlertIcon),
    notifications: [{ type: 'alarm', alarm: 'powerCut' }],
  },
  {
    key: 'offline',
    label: 'alertsRuleOffline',
    description: 'alertsRuleOfflineText',
    icon: icon(SignalOffIcon),
    notifications: [{ type: 'deviceOffline' }],
  },
];

// A notificação do Traccar cobre este item do interruptor?
export const matchesRule = (notification, spec) => {
  if (notification.type !== spec.type) return false;
  if (!spec.alarm) return true;
  const alarms = (notification.attributes?.alarms || '').split(/[, ]+/);
  return alarms.includes(spec.alarm);
};
