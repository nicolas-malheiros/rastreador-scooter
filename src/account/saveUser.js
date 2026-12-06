import fetchOrThrow from '../common/util/fetchOrThrow';

// O Traccar exige o objeto completo no PUT: relê o usuário e aplica só a mudança pedida.
const saveUser = async (userId, change) => {
  const current = await (await fetchOrThrow(`/api/users/${userId}`)).json();
  const response = await fetchOrThrow(`/api/users/${userId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(change(current)),
  });
  return response.json();
};

export default saveUser;
