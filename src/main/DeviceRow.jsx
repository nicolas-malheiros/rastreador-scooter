import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { makeStyles } from 'tss-react/mui';
import {
  Avatar,
  Box,
  Card,
  CardActionArea,
  Chip,
  Collapse,
  IconButton,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import RouteIcon from '@mui/icons-material/Route';
import LockIcon from '@mui/icons-material/Lock';
import PlaceIcon from '@mui/icons-material/Place';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { devicesActions, errorsActions } from '../store';
import { formatStatus, getStatusColor } from '../common/util/formatter';
import { useTranslation } from '../common/components/LocalizationProvider';
import { mapIconKey, mapIcons } from '../map/core/preloadImages';
import { useAdministrator } from '../common/util/permissions';
import { useAttributePreference } from '../common/util/preferences';
import fetchOrThrow from '../common/util/fetchOrThrow';

dayjs.extend(relativeTime);

const useStyles = makeStyles()((theme) => ({
  icon: {
    width: '32px',
    height: '32px',
    filter: 'brightness(0) invert(1)',
  },
  card: {
    borderRadius: 16,
    marginBottom: 8,
    marginRight: 8,
    marginLeft: 8,
    backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : '#ffffff',
    boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 2px 10px rgba(0,0,0,0.05)',
  },
  selectedCard: {
    border: `2px solid ${theme.palette.primary.main}`,
  },
  avatar: {
    width: 56,
    height: 56,
    backgroundColor: theme.palette.primary.main,
  },
  success: { color: theme.palette.success.main },
  warning: { color: theme.palette.warning.main },
  error: { color: theme.palette.error.main },
  neutral: { color: theme.palette.neutral.main },
}));

const DeviceRow = ({ devices, index }) => {
  const { classes, cx } = useStyles();
  const dispatch = useDispatch();
  const t = useTranslation();
  const navigate = useNavigate();

  const [anchorEl, setAnchorEl] = useState(null);

  const handleCommand = async (type) => {
    setAnchorEl(null);
    const confirmKey =
      type === 'engineStop' ? 'deviceEngineBlockConfirm' : 'deviceEngineUnblockConfirm';
    if (window.confirm(t(confirmKey))) {
      try {
        await fetchOrThrow('/api/commands/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: item.id, type }),
        });
      } catch (error) {
        dispatch(errorsActions.push(error.message));
      }
    }
  };

  const admin = useAdministrator();
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  const item = devices[index];
  const position = useSelector((state) => state.session.positions[item.id]);

  const devicePrimary = useAttributePreference('devicePrimary', 'name');

  const primaryValue = item[devicePrimary] || item.name;

  const secondaryText = () => {
    let status;
    if (item.status === 'online' || !item.lastUpdate) {
      status = formatStatus(item.status, t);
    } else {
      status = dayjs(item.lastUpdate).fromNow();
    }
    return <span className={classes[getStatusColor(item.status)]}>{status}</span>;
  };

  const renderBatteryIcon = () => {
    if (!position || !position.attributes.hasOwnProperty('batteryLevel')) return null;
    const level = position.attributes.batteryLevel;
    return level > 20 ? (
      <BatteryFullIcon fontSize="small" />
    ) : (
      <BatteryAlertIcon fontSize="small" />
    );
  };

  const getBatteryColor = () => {
    if (!position || !position.attributes.hasOwnProperty('batteryLevel')) return 'default';
    if (position.attributes.batteryLevel < 20) return 'error';
    if (position.attributes.batteryLevel < 70) return 'warning';
    return 'success';
  };

  return (
    <div style={{ position: 'relative' }}>
      <Card
        elevation={0}
        className={cx(classes.card, selectedDeviceId === item.id && classes.selectedCard)}
      >
        <CardActionArea
          onClick={() => dispatch(devicesActions.selectId(item.id))}
          disabled={!admin && item.disabled}
          sx={{ padding: 2, display: 'flex', alignItems: 'center', gap: 2 }}
        >
          <Avatar className={classes.avatar}>
            <img className={classes.icon} src={mapIcons[mapIconKey(item.category)]} alt="" />
          </Avatar>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle1" fontWeight="bold" noWrap>
              {primaryValue}
            </Typography>
            <Typography variant="body2" color="textSecondary" noWrap>
              {secondaryText()}
            </Typography>
          </Box>

          {position && (
            <Box
              sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'flex-end' }}
            >
              {position.attributes.hasOwnProperty('ignition') && (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={
                    <VpnKeyIcon
                      fontSize="small"
                      className={position.attributes.ignition ? classes.success : classes.neutral}
                    />
                  }
                  label={t(position.attributes.ignition ? 'deviceIgnitionOn' : 'deviceIgnitionOff')}
                  color={position.attributes.ignition ? 'success' : 'default'}
                  sx={{ height: 24, fontSize: '0.7rem' }}
                />
              )}
              {position.attributes.hasOwnProperty('batteryLevel') && (
                <Chip
                  size="small"
                  variant="filled"
                  icon={renderBatteryIcon()}
                  label={`${position.attributes.batteryLevel}%`}
                  color={getBatteryColor()}
                  sx={{ height: 24, fontSize: '0.7rem' }}
                />
              )}
              {!position.attributes.power && position.attributes.hasOwnProperty('batteryLevel') && (
                <Chip
                  size="small"
                  variant="filled"
                  color="error"
                  icon={<ReportProblemIcon fontSize="small" />}
                  label={t('devicePowerCut')}
                  sx={{ height: 24, fontSize: '0.7rem', animation: 'pulse 1.5s infinite' }}
                />
              )}
            </Box>
          )}
        </CardActionArea>
        <Collapse in={selectedDeviceId === item.id} timeout="auto" unmountOnExit>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-around',
              gap: 4,
              py: 3,
              px: 2,
              borderTop: '1px solid rgba(128,128,128,0.1)',
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <IconButton
                color="primary"
                onClick={() => navigate(`/reports/combined?deviceId=${item.id}`)}
              >
                <RouteIcon />
              </IconButton>
              <Typography variant="caption">{t('deviceActionHistory')}</Typography>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <IconButton color="error" onClick={(e) => setAnchorEl(e.currentTarget)}>
                <LockIcon />
              </IconButton>
              <Typography variant="caption">{t('deviceActionBlock')}</Typography>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <IconButton color="primary" onClick={() => navigate('/geofences')}>
                <PlaceIcon />
              </IconButton>
              <Typography variant="caption">{t('sharedGeofences')}</Typography>
            </Box>
          </Box>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
            <MenuItem onClick={() => handleCommand('engineStop')} sx={{ color: 'error.main' }}>
              {t('deviceEngineBlock')}
            </MenuItem>
            <MenuItem onClick={() => handleCommand('engineResume')} sx={{ color: 'success.main' }}>
              {t('deviceEngineUnblock')}
            </MenuItem>
          </Menu>
        </Collapse>
      </Card>
      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default DeviceRow;
