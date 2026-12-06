import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useManager } from '../common/util/permissions';

// Protege /settings/*, /reports/* e /admin/*: só administrador ou manager (revenda) entram.
// O cliente comum é mandado para o mapa, mesmo digitando a URL à mão.
const AdminRoute = ({ children }) => {
  const user = useSelector((state) => state.session.user);
  const manager = useManager();

  if (!user) {
    return null;
  }
  if (!manager) {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default AdminRoute;
