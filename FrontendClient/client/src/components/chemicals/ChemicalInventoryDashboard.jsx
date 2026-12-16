import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Beaker,
  CalendarDays,
  ChevronRight,
  FlaskConical,
  PackagePlus,
  Plus,
  RefreshCw,
  Shield,
} from 'lucide-react';
import ChemicalDialog from './components/ChemicalDialog';
import ChemicalWarnings from './components/ChemicalWarnings';
import OperatorWorkspace from './components/OperatorWorkspace';
import StaffWorkspace from './components/StaffWorkspace';
import {
  DashboardShell,
  HeaderActions,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from './components/InventoryStyles';
import useChemicalInventory from './hooks/useChemicalInventory';

export default function ChemicalInventoryDashboard({ initialRole = 'dashboard' }) {
  const [role, setRole] = useState(initialRole);
  const [activeView, setActiveView] = useState('Overview');
  const [dialog, setDialog] = useState(null);
  const inventory = useChemicalInventory();

  const mainBranchSlug =
    inventory.branches.find((branch) => branch.isMain)?.slug;

  useEffect(() => {
    setRole(initialRole);
    setActiveView(initialRole === 'staff' ? 'Staff Workspace' : 'Overview');
  }, [initialRole]);

  const submitDialog = async (values) => {
    const succeeded = await inventory.submitDialog(
      dialog.mode,
      values,
      dialog.chemical
    );
    if (succeeded) setDialog(null);
    return succeeded;
  };

  return (
    <DashboardShell className="chem-modern-shell">
      <div className="chem-content">
        <div className="chem-topbar">
          <div className="chem-breadcrumb">
            <span>Supply operations</span>
            <ChevronRight size={14} aria-hidden="true" />
            <strong>{role === 'staff' ? 'Staff Workspace' : activeView}</strong>
          </div>
          <span className="chem-date">
            <CalendarDays size={16} aria-hidden="true" />
            {new Intl.DateTimeFormat('en-KE', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'Africa/Nairobi',
            }).format(new Date())}
          </span>
        </div>
        <PageHeader>
          <div>
            <div className="eyebrow">
              <Beaker size={15} /> SUPPLY OPERATIONS
            </div>
            <h1>
              {role === 'staff'
                ? 'Staff supply workspace'
                : activeView === 'Overview'
                  ? 'Stock overview'
                  : activeView}
            </h1>
            <p>
              {role === 'staff'
                ? 'Request supplies, view pickup locations, and confirm collection.'
                : 'Monitor stock, record usage and keep branch supplies in check.'}
            </p>
          </div>

          {role === 'dashboard' ? (
            <HeaderActions>
              <SecondaryButton
                type="button"
                onClick={() => inventory.loadDashboard(true)}
                disabled={inventory.refreshing}
              >
                <RefreshCw
                  size={16}
                  className={inventory.refreshing ? 'spin' : ''}
                />
                Refresh
              </SecondaryButton>
              <SecondaryButton type="button" onClick={() => setDialog({ mode: 'receive' })}>
                <PackagePlus size={16} /> Receive stock
              </SecondaryButton>
              <SecondaryButton type="button" onClick={() => setDialog({ mode: 'usage' })}>
                <FlaskConical size={16} /> Record usage
              </SecondaryButton>
              <SecondaryButton type="button" onClick={() => setDialog({ mode: 'transfer' })}>
                <ArrowLeftRight size={16} /> Distribute stock
              </SecondaryButton>
              <PrimaryButton
                type="button"
                onClick={() => setDialog({ mode: 'add' })}
              >
                <Plus size={17} /> Add chemical
              </PrimaryButton>
            </HeaderActions>
          ) : (
            <HeaderActions>
              <SecondaryButton
                type="button"
                onClick={() => setDialog({ mode: 'request_ppe' })}
              >
                <Shield size={16} /> Request PPE
              </SecondaryButton>
              <PrimaryButton
                type="button"
                onClick={() => setDialog({ mode: 'request_chemical' })}
              >
                <FlaskConical size={17} /> Request chemicals
              </PrimaryButton>
            </HeaderActions>
          )}
        </PageHeader>

        {inventory.error && (
          <div className="error-banner" role="alert">
            <AlertCircle size={18} />
            <span>{inventory.error}</span>
            <button type="button" onClick={() => inventory.loadDashboard(true)}>
              Try again
            </button>
          </div>
        )}

        {role === 'dashboard' && (
          <ChemicalWarnings
            chemicals={inventory.chemicals}
            requests={inventory.ppeRequests}
            branches={inventory.branches}
            onReviewInventory={() => setActiveView('Inventory')}
            onReviewRequests={() => setActiveView('Transfers')}
          />
        )}

        {role === 'staff' ? (
          <StaffWorkspace
            branches={inventory.branches}
            ppeRequests={inventory.ppeRequests}
            selectedBranchId={inventory.selectedBranchId}
            onBranchChange={inventory.setSelectedBranchId}
            onRequest={(mode) => setDialog({ mode, sidePanel: true })}
            onReceive={() => setDialog({ mode: 'receive', sidePanel: true })}
            onTransfer={() => setDialog({ mode: 'transfer', sidePanel: true })}
            onConfirmPickup={(requestId) =>
              setDialog({
                mode: 'pickup',
                sidePanel: true,
                requestId,
              })
            }
          />
        ) : (
          <OperatorWorkspace
            activeView={activeView}
            chemicals={inventory.chemicals}
            branches={inventory.branches}
            summary={inventory.summary}
            ppeRequests={inventory.ppeRequests}
            transactions={inventory.transactions}
            loading={inventory.loading}
            selectedBranchId={inventory.selectedBranchId}
            onBranchChange={inventory.setSelectedBranchId}
            onDialog={setDialog}
            onUpdateRequest={inventory.updateRequest}
          />
        )}
      </div>

      {dialog && (
        <ChemicalDialog
          mode={dialog.mode}
          requests={inventory.ppeRequests}
          sidePanel={Boolean(dialog.sidePanel)}
          requestId={dialog.requestId}
          chemical={dialog.chemical}
          chemicals={inventory.chemicals}
          branches={inventory.branches}
          mainBranchSlug={mainBranchSlug}
          branchId={
            inventory.selectedBranchId === 'all'
              ? inventory.branchId
              : inventory.selectedBranchId
          }
          onClose={() => setDialog(null)}
          onSubmit={submitDialog}
        />
      )}
    </DashboardShell>
  );
}
