import fetchOrThrow from '../common/util/fetchOrThrow';
import { DEFAULT_DEVICE_CATEGORY } from './plans';

const jsonBody = (body) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const fetchUsers = async (signal) => {
  const response = await fetchOrThrow('/api/users', { signal });
  return response.json();
};

export const fetchUser = async (id, signal) => {
  const response = await fetchOrThrow(`/api/users/${id}`, { signal });
  return response.json();
};

export const createUser = async (user) => {
  const response = await fetchOrThrow('/api/users', { method: 'POST', ...jsonBody(user) });
  return response.json();
};

// O Traccar exige o objeto completo no PUT. Relemos o usuário do servidor antes
// de salvar para não sobrescrever campos alterados em outra tela.
export const updateUser = async (id, change) => {
  const current = await fetchUser(id);
  const next = change(current);
  const response = await fetchOrThrow(`/api/users/${id}`, { method: 'PUT', ...jsonBody(next) });
  return response.json();
};

export const fetchUserDevices = async (userId, signal) => {
  const query = new URLSearchParams({ userId });
  const response = await fetchOrThrow(`/api/devices?${query.toString()}`, { signal });
  return response.json();
};

// Conta dispositivos de vários usuários com poucas requisições simultâneas.
export const fetchDeviceCounts = async (userIds, signal, onCount) => {
  const queue = [...userIds];
  const worker = async () => {
    while (queue.length && !signal?.aborted) {
      const userId = queue.shift();
      try {
        const devices = await fetchUserDevices(userId, signal);
        onCount(userId, devices.length);
      } catch (error) {
        if (error.name === 'AbortError') {
          return;
        }
        onCount(userId, null);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
};

const findDeviceByUniqueId = async (uniqueId, admin) => {
  const query = new URLSearchParams({ uniqueId });
  const response = await fetchOrThrow(`/api/devices?${query.toString()}`);
  const devices = await response.json();
  if (devices.length) {
    return devices[0];
  }
  if (admin) {
    // A busca por uniqueId só vê dispositivos ligados ao próprio admin; "all" vê todos.
    const allResponse = await fetchOrThrow('/api/devices?all=true');
    const all = await allResponse.json();
    return all.find((device) => device.uniqueId === uniqueId);
  }
  return undefined;
};

// Usa o dispositivo existente com esse IMEI ou cria um novo, e vincula ao cliente.
export const linkDeviceByImei = async ({ userId, uniqueId, name, admin }) => {
  const imei = uniqueId.trim();
  let device = await findDeviceByUniqueId(imei, admin);
  if (!device) {
    const response = await fetchOrThrow('/api/devices', {
      method: 'POST',
      ...jsonBody({
        name: name?.trim() || imei,
        uniqueId: imei,
        category: DEFAULT_DEVICE_CATEGORY,
      }),
    });
    device = await response.json();
  }
  await fetchOrThrow('/api/permissions', {
    method: 'POST',
    ...jsonBody({ userId, deviceId: device.id }),
  });
  return device;
};

export const unlinkDevice = async (userId, deviceId) =>
  fetchOrThrow('/api/permissions', { method: 'DELETE', ...jsonBody({ userId, deviceId }) });
