// Textos da interface do MapLibre (dicas e rótulos dos controles nativos) traduzidos pelo nosso
// t(). O mapa é criado antes das traduções carregarem, então o dicionário é aplicado depois, e os
// controles leem os textos no `onAdd` (o MapView os readiciona quando o idioma muda).
const UI_KEYS = {
  'AttributionControl.ToggleAttribution': 'mapUiToggleAttribution',
  'AttributionControl.MapFeedback': 'mapUiMapFeedback',
  'FullscreenControl.Enter': 'mapUiFullscreenEnter',
  'FullscreenControl.Exit': 'mapUiFullscreenExit',
  'GeolocateControl.FindMyLocation': 'mapMyLocation',
  'GeolocateControl.LocationNotAvailable': 'mapUiLocationNotAvailable',
  'Map.Title': 'mapUiMapTitle',
  'Marker.Title': 'mapUiMarkerTitle',
  'NavigationControl.ResetBearing': 'mapUiResetBearing',
  'NavigationControl.ZoomIn': 'mapUiZoomIn',
  'NavigationControl.ZoomOut': 'mapUiZoomOut',
  'Popup.Close': 'mapUiPopupClose',
  'GlobeControl.Enable': 'mapUiGlobeEnable',
  'GlobeControl.Disable': 'mapUiGlobeDisable',
  'TerrainControl.Enable': 'mapUiTerrainEnable',
  'TerrainControl.Disable': 'mapUiTerrainDisable',
  'CooperativeGesturesHandler.WindowsHelpText': 'mapUiGesturesWindows',
  'CooperativeGesturesHandler.MacHelpText': 'mapUiGesturesMac',
  'CooperativeGesturesHandler.MobileHelpText': 'mapUiGesturesMobile',
};

const applyMapLocale = (map, t) => {
  const locale = { ...map._locale };
  Object.entries(UI_KEYS).forEach(([uiKey, key]) => {
    const text = t(key);
    if (text) {
      locale[uiKey] = text;
    }
  });
  map._locale = locale;
  // O rótulo acessível do mapa é definido na criação; atualiza o que já está na página.
  const title = locale['Map.Title'];
  map.getCanvas().setAttribute('aria-label', title);
  map
    .getContainer()
    .querySelectorAll('[role="region"]')
    .forEach((element) => element.setAttribute('aria-label', title));
};

export default applyMapLocale;
