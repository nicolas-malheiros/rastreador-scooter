import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, Link } from '@mui/material';
import { useTranslation } from './LocalizationProvider';
import { useCatch } from '../../reactHelper';
import { formatAddress } from '../util/formatter';
import { usePreference } from '../util/preferences';
import fetchOrThrow from '../util/fetchOrThrow';

// "-26,9165; -49,0622" (pt-BR: vírgula decimal, ponto e vírgula entre os números).
const coordinateFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});
const shortCoordinates = (latitude, longitude) =>
  `${coordinateFormatter.format(Number(latitude))}; ${coordinateFormatter.format(Number(longitude))}`;

// Endereços já resolvidos, por coordenada arredondada (~11 m), para não repetir o geocode
// a cada atualização de posição da scooter parada.
const geocodeCache = new Map();
const cacheKey = (latitude, longitude) =>
  `${Number(latitude).toFixed(4)},${Number(longitude).toFixed(4)}`;

const geocode = async (latitude, longitude, signal) => {
  const key = cacheKey(latitude, longitude);
  if (geocodeCache.has(key)) return geocodeCache.get(key);
  const query = new URLSearchParams({ latitude, longitude });
  const response = await fetchOrThrow(`/api/server/geocode?${query.toString()}`, { signal });
  const address = (await response.text()).trim();
  if (address) geocodeCache.set(key, address);
  return address;
};

// `autoLoad`: busca o endereço sozinho (sheet da scooter). Sem ele, mantém o link
// "Mostrar endereço" (tabelas de relatório, para não disparar um geocode por linha).
const AddressValue = ({ latitude, longitude, originalAddress, autoLoad = false }) => {
  const t = useTranslation();

  const addressEnabled = useSelector((state) => state.session.server.geocoderEnabled);
  const coordinateFormat = usePreference('coordinateFormat');

  const [address, setAddress] = useState();
  const [autoState, setAutoState] = useState('idle'); // idle | loading | failed

  useEffect(() => {
    setAddress(originalAddress);
  }, [latitude, longitude, originalAddress]);

  useEffect(() => {
    if (!autoLoad || originalAddress || !addressEnabled || latitude == null || longitude == null) {
      setAutoState('idle');
      return undefined;
    }
    const cached = geocodeCache.get(cacheKey(latitude, longitude));
    if (cached) {
      setAddress(cached);
      setAutoState('idle');
      return undefined;
    }
    const controller = new AbortController();
    setAutoState('loading');
    const timer = setTimeout(() => {
      geocode(latitude, longitude, controller.signal)
        .then((value) => {
          if (controller.signal.aborted) return;
          setAddress(value || undefined);
          setAutoState(value ? 'idle' : 'failed');
        })
        .catch(() => {
          if (!controller.signal.aborted) setAutoState('failed');
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [autoLoad, originalAddress, addressEnabled, latitude, longitude]);

  const showAddress = useCatch(async (event) => {
    event.preventDefault();
    const query = new URLSearchParams({ latitude, longitude });
    const response = await fetchOrThrow(`/api/server/geocode?${query.toString()}`);
    setAddress(await response.text());
  });

  if (address) {
    return address;
  }
  if (autoLoad) {
    if (autoState === 'loading') return t('sheetAddressLoading');
    // Sem geocoder (ou sem resposta): texto amigável e coordenadas curtas como apoio.
    return (
      <>
        {t('sheetAddressUnavailable')}
        <Box
          component="span"
          sx={{ display: 'block', color: 'text.secondary', typography: 'caption', mt: 0.25 }}
        >
          {shortCoordinates(latitude, longitude)}
        </Box>
      </>
    );
  }
  if (addressEnabled) {
    return (
      <Link href="#" onClick={showAddress}>
        {t('sharedShowAddress')}
      </Link>
    );
  }
  return formatAddress({ latitude, longitude }, coordinateFormat);
};

export default AddressValue;
