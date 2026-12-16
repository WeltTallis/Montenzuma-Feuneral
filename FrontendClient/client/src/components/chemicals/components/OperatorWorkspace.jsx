import React, { useMemo, useState } from 'react';
import ActivityFeed from './ActivityFeed';
import BranchList from './BranchList';
import InventoryTable from './InventoryTable';
import RequestQueue from './RequestQueue';
import SummaryCards from './SummaryCards';
import ChemicalUsageCharts from './ChemicalUsageCharts';

export default function OperatorWorkspace({
  activeView,
  chemicals,
  branches,
  summary,
  ppeRequests,
  transactions,
  loading,
  selectedBranchId,
  onBranchChange,
  onDialog,
  onUpdateRequest,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');

  const categories = useMemo(
    () => [...new Set(
      chemicals.map((chemical) => chemical.category).filter(Boolean)
    )].sort(),
    [chemicals]
  );
  const filteredChemicals = useMemo(
    () => chemicals.filter((chemical) => {
      const matchesBranch =
        selectedBranchId === 'all' ||
        String(chemical.branch_id) === String(selectedBranchId);
      const matchesSearch =
        `${chemical.chemical_name || ''} ${chemical.category || ''} ${chemical.batch_number || ''}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());
      const matchesCategory =
        category === 'all' || chemical.category === category;
      const lowStock =
        Number(chemical.current_stock ?? chemical.quantity_available) <=
        Number(chemical.min_stock_level || 0);
      const matchesStock =
        stockFilter === 'all' ||
        (stockFilter === 'low' ? lowStock : !lowStock);
      return matchesBranch && matchesSearch && matchesCategory && matchesStock;
    }),
    [chemicals, selectedBranchId, search, category, stockFilter]
  );

  const branchName =
    branches.find(
      (branch) => String(branch.id) === String(selectedBranchId)
    )?.name;
  const mainBranchSlug = branches.find((branch) => branch.isMain)?.slug;
  const branchTransactions =
    selectedBranchId === 'all'
      ? transactions
      : transactions.filter(
          (transaction) =>
            String(transaction.branch_id) === String(selectedBranchId)
        );

  const tableProps = {
    chemicals: filteredChemicals,
    loading,
    branchName,
    search,
    onSearch: setSearch,
    categories,
    category,
    onCategory: setCategory,
    stockFilter,
    onStockFilter: setStockFilter,
    onAdd: () => onDialog({ mode: 'add' }),
    onReceive: (chemical) => onDialog({ mode: 'receive', chemical }),
    onUse: (chemical) => onDialog({ mode: 'usage', chemical }),
    onEdit: (chemical) => onDialog({ mode: 'edit', chemical }),
    onTransfer: (chemical) => onDialog({ mode: 'transfer', chemical }),
    mainBranchSlug,
  };

  if (activeView === 'Transfers') {
    return (
      <RequestQueue
        requests={ppeRequests}
        onMarkReady={(requestId) => onUpdateRequest(requestId, 'confirmed')}
      />
    );
  }

  if (activeView === 'Branches') {
    return (
      <div className="dashboard-layout">
        <BranchList
          branches={branches}
          chemicals={chemicals}
          selectedBranchId={selectedBranchId}
          onSelect={onBranchChange}
        />
        <main className="inventory-main">
          <InventoryTable {...tableProps} />
        </main>
      </div>
    );
  }

  if (activeView === 'Inventory') {
    return (
      <main className="inventory-main">
        <InventoryTable {...tableProps} />
      </main>
    );
  }

  return (
    <>
      <SummaryCards
        chemicals={chemicals}
        summary={summary}
        ppeRequests={ppeRequests}
      />
      <ChemicalUsageCharts
        transactions={transactions}
        chemicals={chemicals}
        branches={branches}
      />
      <div className="dashboard-layout">
        <BranchList
          branches={branches}
          chemicals={chemicals}
          selectedBranchId={selectedBranchId}
          onSelect={onBranchChange}
        />
        <main className="inventory-main">
          <InventoryTable {...tableProps} />
          <ActivityFeed transactions={branchTransactions} loading={loading} />
        </main>
      </div>
    </>
  );
}
