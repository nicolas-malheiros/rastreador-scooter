import { TableCell, TableRow } from '@mui/material';
import InboxIcon from '@mui/icons-material/InboxOutlined';
import EmptyState from '../../common/components/EmptyState';
import { useTranslation } from '../../common/components/LocalizationProvider';

// Linha de "nada por aqui" para as tabelas do Modo administrador.
const TableEmptyRow = ({ columns, title, description }) => {
  const t = useTranslation();
  return (
    <TableRow>
      <TableCell colSpan={columns} sx={{ borderBottom: 'none' }}>
        <EmptyState
          icon={<InboxIcon />}
          title={title || t('admTableEmpty')}
          description={description}
          sx={{ minHeight: 'auto', py: 4 }}
        />
      </TableCell>
    </TableRow>
  );
};

export default TableEmptyRow;
