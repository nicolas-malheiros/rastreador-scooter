import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Card,
  Typography,
  Box,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import LocationSearchingIcon from '@mui/icons-material/LocationSearching';
import ReportFilter from './components/ReportFilter';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import ResizeHandle from './components/ResizeHandle';
import { useCatchCallback } from '../reactHelper';
import MapView from '../map/core/MapView';
import useReportStyles from './common/useReportStyles';
import TableShimmer from '../common/components/TableShimmer';
import MapCamera from '../map/MapCamera';
import MapGeofence from '../map/MapGeofence';
import { formatTime } from '../common/util/formatter';
import { prefixString } from '../common/util/stringUtils';
import { useAttributePreference } from '../common/util/preferences';
import usePersistedState from '../common/util/usePersistedState';
import ColumnSelect from './components/ColumnSelect';
import MapMarkers from '../map/MapMarkers';
import MapRouteCoordinates from '../map/MapRouteCoordinates';
import MapScale from '../map/MapScale';
import AddressValue from '../common/components/AddressValue';
import formatEventData from './common/formatEventData';
import { eventIconKey } from '../map/core/preloadImages';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { deviceEquality } from '../common/util/deviceEquality';

const columnsArray = [
  ['eventTime', 'positionFixTime'],
  ['type', 'sharedType'],
  ['address', 'positionAddress'],
  ['attributes', 'commandData'],
];
const columnsMap = new Map(columnsArray);

const eventPosition = (item, event) => item.positions.find((p) => p.id === event.positionId);

const CombinedReportPage = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const devices = useSelector(
    (state) => state.devices.items,
    deviceEquality(['id', 'name', 'uniqueId']),
  );
  const speedUnit = useAttributePreference('speedUnit');

  const [columns, setColumns] = usePersistedState('combinedColumns', [
    'eventTime',
    'type',
    'attributes',
  ]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  const itemsCoordinates = useMemo(() => items.flatMap((item) => item.route), [items]);

  const selectedPosition = selected && eventPosition(selected.item, selected.event);

  const markers = items.flatMap((item) =>
    item.events
      .map((event) => ({ event, position: eventPosition(item, event) }))
      .filter(({ position }) => position != null)
      .map(({ event, position }) => ({
        latitude: position.latitude,
        longitude: position.longitude,
        image: eventIconKey(event.type),
      })),
  );

  const onShow = useCatchCallback(async ({ deviceIds, groupIds, from, to }) => {
    const query = new URLSearchParams({ from, to });
    deviceIds.forEach((deviceId) => query.append('deviceId', deviceId));
    groupIds.forEach((groupId) => query.append('groupId', groupId));
    setSelected(null);
    setLoading(true);
    try {
      const response = await fetchOrThrow(`/api/reports/combined?${query.toString()}`);
      setItems(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const formatValue = (item, event, key) => {
    const value = event[key];
    switch (key) {
      case 'eventTime':
        return formatTime(value, 'seconds');
      case 'type':
        return t(prefixString('event', value));
      case 'address': {
        const position = eventPosition(item, event);
        if (position) {
          return (
            <AddressValue
              latitude={position.latitude}
              longitude={position.longitude}
              originalAddress={position.address}
            />
          );
        }
        return '';
      }
      case 'attributes':
        return formatEventData(event, {
          deviceUniqueId: devices[item.deviceId]?.uniqueId,
          speedUnit,
          t,
        });
      default:
        return value;
    }
  };

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportCombined']}>
      <div className={classes.container}>
        {Boolean(items.length) && (
          <>
            <div className={classes.containerMap}>
              <MapView>
                <MapGeofence />
                {items.map((item) => (
                  <MapRouteCoordinates
                    key={item.deviceId}
                    name={devices[item.deviceId].name}
                    coordinates={item.route}
                    deviceId={item.deviceId}
                  />
                ))}
                <MapMarkers markers={markers} />
              </MapView>
              <MapScale />
              {selectedPosition ? (
                <MapCamera
                  latitude={selectedPosition.latitude}
                  longitude={selectedPosition.longitude}
                />
              ) : (
                <MapCamera coordinates={itemsCoordinates} />
              )}
            </div>
            <ResizeHandle />
          </>
        )}
        <div className={classes.containerMain}>
          <div className={classes.header}>
            <ReportFilter onShow={onShow} deviceType="multiple" loading={loading}>
              {!isMobile && (
                <ColumnSelect
                  columns={columns}
                  setColumns={setColumns}
                  columnsArray={columnsArray}
                />
              )}
            </ReportFilter>
          </div>
          {isMobile ? (
            <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {!loading &&
                items.flatMap((item) =>
                  item.events.map((event) => (
                    <Card
                      key={event.id}
                      sx={{
                        p: 2,
                        borderRadius: 4,
                        bgcolor:
                          theme.palette.mode === 'dark'
                            ? 'rgba(255,255,255,0.05)'
                            : 'background.paper',
                        boxShadow:
                          theme.palette.mode === 'dark' ? 'none' : '0 2px 8px rgba(0,0,0,0.05)',
                        border:
                          selected?.event === event
                            ? `2px solid ${theme.palette.primary.main}`
                            : '2px solid transparent',
                      }}
                      onClick={() => {
                        if (event.positionId) {
                          setSelected({ item, event });
                        }
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="subtitle2" fontWeight="bold">
                          {devices[item.deviceId].name}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          {formatValue(item, event, 'eventTime')}
                        </Typography>
                      </Box>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 'bold',
                          color: theme.palette.mode === 'dark' ? '#93c5fd' : '#2563eb',
                          mb: 0.5,
                        }}
                      >
                        {formatValue(item, event, 'type')}
                      </Typography>
                      {columns.includes('address') && (
                        <Typography variant="caption" color="textSecondary">
                          {formatValue(item, event, 'address')}
                        </Typography>
                      )}
                    </Card>
                  )),
                )}
            </Box>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell className={classes.columnAction} />
                  <TableCell>{t('sharedDevice')}</TableCell>
                  {columns.map((key) => (
                    <TableCell key={key}>{t(columnsMap.get(key))}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading ? (
                  items.flatMap((item) =>
                    item.events.map((event, index) => (
                      <TableRow key={event.id}>
                        <TableCell className={classes.columnAction} padding="none">
                          {(event.positionId &&
                            (selected?.event === event ? (
                              <IconButton size="small" onClick={() => setSelected(null)}>
                                <GpsFixedIcon fontSize="small" />
                              </IconButton>
                            ) : (
                              <IconButton size="small" onClick={() => setSelected({ item, event })}>
                                <LocationSearchingIcon fontSize="small" />
                              </IconButton>
                            ))) ||
                            ''}
                        </TableCell>
                        <TableCell>{index ? '' : devices[item.deviceId].name}</TableCell>
                        {columns.map((key) => (
                          <TableCell key={key}>{formatValue(item, event, key)}</TableCell>
                        ))}
                      </TableRow>
                    )),
                  )
                ) : (
                  <TableShimmer columns={columns.length + 2} />
                )}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </PageLayout>
  );
};

export default CombinedReportPage;
