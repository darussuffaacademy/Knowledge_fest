import React from 'react';
import { ADMIN_TABS } from '../../constants';
import { useFirebase } from '../../hooks/useFirebase';
import AdminOverview from './AdminOverview';
import ManagersManagement from './ManagersManagement';
import ProgrammesManagement from './ProgrammesManagement';
import ParticipantsOwnership from './ParticipantsOwnership';
import AccessPermissions from './AccessPermissions';
import ManagerContinuity from './ManagerContinuity';
import AuditLogsPage from './AuditLogsPage';
import BackupRestorePage from './BackupRestorePage';
import AdminSystemSettings from './AdminSystemSettings';

const AdminConsole: React.FC = () => {
  const { adminActiveTab } = useFirebase();

  switch (adminActiveTab) {
    case ADMIN_TABS.MANAGERS:
      return <ManagersManagement />;
    case ADMIN_TABS.PROGRAMMES:
      return <ProgrammesManagement />;
    case ADMIN_TABS.PARTICIPANTS_OWNERSHIP:
      return <ParticipantsOwnership />;
    case ADMIN_TABS.ACCESS_PERMISSIONS:
      return <AccessPermissions />;
    case ADMIN_TABS.MANAGER_CONTINUITY:
      return <ManagerContinuity />;
    case ADMIN_TABS.AUDIT_LOGS:
      return <AuditLogsPage />;
    case ADMIN_TABS.BACKUP_RESTORE:
      return <BackupRestorePage />;
    case ADMIN_TABS.SYSTEM_SETTINGS:
      return <AdminSystemSettings />;
    case ADMIN_TABS.OVERVIEW:
    default:
      return <AdminOverview />;
  }
};

export default AdminConsole;
