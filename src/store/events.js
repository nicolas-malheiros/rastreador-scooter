import { createSlice } from '@reduxjs/toolkit';

// Até quando o usuário já viu os alertas (ms). Persistido no aparelho pela tela de Alertas.
export const ALERTS_LAST_READ_KEY = 'alertsLastRead';

const readLastRead = () => {
  try {
    return Number(window.localStorage.getItem(ALERTS_LAST_READ_KEY)) || 0;
  } catch {
    return 0;
  }
};

const eventTime = (event) => new Date(event.eventTime || event.serverTime || 0).getTime();

const { reducer, actions } = createSlice({
  name: 'events',
  initialState: {
    items: [],
    lastReadTime: readLastRead(),
  },
  reducers: {
    add(state, action) {
      state.items.unshift(...action.payload);
      state.items.splice(50);
    },
    delete(state, action) {
      state.items = state.items.filter((item) => item.id !== action.payload.id);
    },
    deleteAll(state) {
      state.items = [];
    },
    markAllRead(state, action) {
      state.lastReadTime = action.payload ?? Date.now();
    },
  },
});

// Quantos alertas chegaram desde a última visita à aba Alertas (badge da barra inferior).
export const selectUnreadAlertsCount = (state) =>
  state.events.items.filter((event) => eventTime(event) > state.events.lastReadTime).length;

export { actions as eventsActions };
export { reducer as eventsReducer };
