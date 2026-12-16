import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../../../api/axios';
import {
  getBranchId,
  getBranchSlug,
  getParentTenantSlug,
  getTenantSlug,
} from '../../../utils/globalAuth';
import { useSocket } from '../../../utils/context/socketContext';

const responseData = (response) => response?.data?.data ?? response?.data ?? [];

export default function useChemicalInventory() {
  const { socket, connected } = useSocket();
  const [chemicals, setChemicals] = useState([]);
  const [branches, setBranches] = useState([]);
  const [summary, setSummary] = useState({});
  const [transactions, setTransactions] = useState([]);
  const [ppeRequests, setPpeRequests] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const tenantSlug = getParentTenantSlug() || getTenantSlug();
      const branchResponse = tenantSlug
        ? await api.get(`/tenant/${tenantSlug}/branches`)
        : null;
      const branchPayload = branchResponse ? responseData(branchResponse) : [];
      const branchData = Array.isArray(branchPayload)
        ? branchPayload
        : branchPayload?.branches || [];

      const normalizedBranches = branchData
        .map((branch) => ({
          id: branch.branch_slug ?? branch.branch_id ?? branch.id,
          slug: branch.branch_slug ?? branch.branch_id ?? branch.id,
          isMain: !branch.parent_branch_id,
          name: branch.branch_name ?? branch.name,
          location: branch.branch_location ?? branch.location ?? '',
        }))
        .filter((branch) => branch.id != null && branch.name);

      const activeBranchSlug =
        getBranchSlug() ||
        normalizedBranches.find((branch) => branch.isMain)?.slug ||
        tenantSlug;
      const mainBranch =
        normalizedBranches.find((branch) => branch.isMain) ||
        { slug: activeBranchSlug };

      if (!normalizedBranches.length && activeBranchSlug) {
        normalizedBranches.push({
          id: activeBranchSlug,
          slug: activeBranchSlug,
          isMain: true,
          name: 'Current branch',
          location: '',
        });
      }
      setBranches(normalizedBranches);

      const selectedBranch =
        selectedBranchId === 'all'
          ? null
          : normalizedBranches.find(
              (branch) => String(branch.id) === String(selectedBranchId)
            );
      const targetBranches =
        selectedBranchId === 'all'
          ? normalizedBranches
          : [
              selectedBranch || {
                id: selectedBranchId,
                slug: selectedBranchId,
                isMain: false,
                name: 'Selected branch',
              },
            ];
      const scopes = targetBranches.length
        ? targetBranches
        : [{
            id: activeBranchSlug || 'all',
            slug: activeBranchSlug,
            isMain: true,
            name: 'Current branch',
          }];

      const branchDataSets = await Promise.all(
        scopes.map(async (branch) => {
          const config = branch.slug
            ? {
                headers: {
                  'x-tenant-slug': mainBranch.slug,
                  'x-branch-slug': branch.slug,
                },
              }
            : undefined;
          const [chemicalResponse, summaryResponse, requestResponse] =
            await Promise.all([
              api.get('/chemicals', config),
              api.get('/chemicals/dashboard/summary', config),
              api.get('/chemicals/ppe-requests', config),
            ]);
          const branchChemicals = responseData(chemicalResponse);
          const branchSummary = responseData(summaryResponse);
          const branchRequests = responseData(requestResponse);

          return {
            branchId: branch.id,
            branchName: branch.name,
            branchSlug: branch.slug,
            isMain: branch.isMain,
            chemicals: (Array.isArray(branchChemicals) ? branchChemicals : [])
              .map((chemical) => ({
                ...chemical,
                branch_id: branch.id,
                branch_slug: branch.slug,
                branch_name: branch.name,
                is_main_warehouse: branch.isMain,
              })),
            summary:
              branchSummary && !Array.isArray(branchSummary)
                ? branchSummary
                : {},
            requests: (Array.isArray(branchRequests) ? branchRequests : [])
              .map((request) => ({
                ...request,
                branch_name: request.branch_name || branch.name,
                branch_slug: request.branch_slug || branch.slug,
                branch_id: request.branch_id ?? branch.id,
              })),
          };
        })
      );

      const chemicalData = branchDataSets.flatMap((data) => data.chemicals);
      const summaryData = branchDataSets.reduce(
        (totals, data) => ({
          total_chemicals:
            totals.total_chemicals +
            Number(data.summary.total_chemicals || data.chemicals.length),
          low_stock_count:
            totals.low_stock_count +
            Number(data.summary.low_stock_count || 0),
          total_usage_30d:
            totals.total_usage_30d +
            Number(data.summary.total_usage_30d || 0),
          recent_transactions: totals.recent_transactions.concat(
            (Array.isArray(data.summary.recent_transactions)
              ? data.summary.recent_transactions
              : []
            ).map((transaction) => ({
              ...transaction,
              branch_id: data.branchId,
              branch_slug: data.branchSlug,
              branch_name: data.branchName,
            }))
          ),
        }),
        {
          total_chemicals: 0,
          low_stock_count: 0,
          total_usage_30d: 0,
          recent_transactions: [],
        }
      );

      setChemicals(chemicalData);
      setSummary(summaryData);
      setTransactions(summaryData.recent_transactions);
      setPpeRequests(
        branchDataSets.flatMap((data) => data.requests)
      );
    } catch (loadError) {
      const message =
        loadError?.response?.data?.message ||
        loadError?.message ||
        'Could not load chemical inventory.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedBranchId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!socket || !connected) return;
    const refresh = () => loadDashboard(true);
    const events = [
      'notification:chemical-request-created',
      'notification:chemical-request-updated',
      'notification:chemical-stock-received',
      'notification:chemical-stock-transferred',
      'notification:chemical-stock-used',
      'notification:chemical-low-stock',
      'notification:material:used',
      'notification:material:low-stock',
    ];
    events.forEach((event) => socket.on(event, refresh));
    return () => {
      events.forEach((event) => socket.off(event, refresh));
    };
  }, [socket, connected, loadDashboard]);

  const submitDialog = useCallback(
    async (mode, values, chemical) => {
      try {
        const tenantSlug = getParentTenantSlug() || getTenantSlug();
        const mainBranch =
          branches.find((branch) => branch.isMain) ||
          { slug: getBranchSlug() || tenantSlug };
        const currentBranch =
          selectedBranchId === 'all'
            ? branches.find(
                (branch) =>
                  branch.slug === (getBranchSlug() || tenantSlug)
              ) || mainBranch
            : branches.find(
                (branch) => String(branch.id) === String(selectedBranchId)
              ) || mainBranch;
        const writeBranch =
          mode === 'add' ||
          mode === 'receive' ||
          mode === 'transfer'
            ? mainBranch.slug
            : mode === 'usage'
              ? chemical?.branch_slug || currentBranch.slug
              : currentBranch.slug;
        const config = writeBranch
          ? {
              headers: {
                'x-tenant-slug': mainBranch.slug,
                'x-branch-slug': writeBranch,
              },
            }
          : undefined;

        if (mode === 'add') await api.post('/chemicals', values, config);
        if (mode === 'edit') {
          await api.put(`/chemicals/${chemical.chemical_id}`, values, config);
        }
        if (mode === 'receive') {
          const chemicalId =
            chemical?.chemical_id || values.chemical_id;
          await api.post(
            `/chemicals/${chemicalId}/receive`,
            values,
            config
          );
        }
        if (mode === 'usage') {
          await api.post('/chemicals/usage', values, config);
        }
        if (
          mode === 'ppe' ||
          mode === 'request_ppe' ||
          mode === 'request_chemical'
        ) {
          await api.post('/chemicals/ppe-requests', values, config);
        }
        if (mode === 'transfer') {
          await api.post('/chemicals/transfers', values, config);
        }
        if (mode === 'pickup') {
          await api.put(
            `/chemicals/ppe-requests/${values.request_id}`,
            {
              status: 'collected',
              notes: values.picked_up_by
                ? `Picked up by ${values.picked_up_by}`
                : undefined,
            },
            config
          );
        }

        const successMessage =
          mode === 'usage'
            ? 'Chemical usage recorded.'
            : mode === 'ppe' ||
                mode === 'request_ppe' ||
                mode === 'request_chemical'
              ? 'Supply request submitted.'
              : mode === 'pickup'
                ? 'Chemical pickup confirmed.'
              : mode === 'transfer'
                ? 'Stock distributed to branch.'
                : 'Inventory updated.';
        toast.success(successMessage);
        await loadDashboard(true);
        return true;
      } catch (submitError) {
        const message =
          submitError?.response?.data?.message ||
          submitError?.message ||
          'The change could not be saved.';
        toast.error(message);
        return false;
      }
    },
    [branches, loadDashboard, selectedBranchId]
  );

  const updateRequest = useCallback(
    async (requestId, status) => {
      try {
        await api.put(`/chemicals/ppe-requests/${requestId}`, { status });
        toast.success(
          status === 'collected'
            ? 'Pickup confirmed.'
            : 'Request marked ready.'
        );
        await loadDashboard(true);
        return true;
      } catch (requestError) {
        toast.error(
          requestError?.response?.data?.message ||
            'Could not update the request.'
        );
        return false;
      }
    },
    [loadDashboard]
  );

  const branchName =
    branches.find(
      (branch) => String(branch.id) === String(selectedBranchId)
    )?.name;
  const branchTransactions =
    selectedBranchId === 'all'
      ? transactions
      : transactions.filter(
          (transaction) =>
            String(transaction.branch_id) === String(selectedBranchId)
        );

  return {
    chemicals,
    branches,
    summary,
    transactions,
    ppeRequests,
    selectedBranchId,
    setSelectedBranchId,
    loading,
    refreshing,
    error,
    loadDashboard,
    submitDialog,
    updateRequest,
    branchName,
    branchTransactions,
    branchId: getBranchId(),
  };
}
