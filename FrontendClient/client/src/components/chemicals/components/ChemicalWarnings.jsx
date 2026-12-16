import React from 'react';
import { AlertTriangle, Beaker, ClipboardList } from 'lucide-react';
import WarningCard from '../../WarningCard';

const branchName = (branchId, branches) =>
  branches.find((branch) =>
    String(branch.id) === String(branchId) ||
    String(branch.slug) === String(branchId)
  )?.name;

export default function ChemicalWarnings({
  chemicals = [],
  requests = [],
  branches = [],
  onReviewInventory,
  onReviewRequests,
  compact = false,
}) {
  const lowChemicals = chemicals
    .filter((chemical) =>
      Number(chemical.current_stock ?? chemical.quantity_available) <=
      Number(chemical.min_stock_level || 0)
    )
    .slice(0, compact ? 3 : 5);
  const pendingRequests = requests
    .filter((request) =>
      ['pending', 'confirmed', 'approved'].includes(
        String(request.status || 'pending').toLowerCase()
      )
    )
    .slice(0, compact ? 3 : 5);

  if (!lowChemicals.length && !pendingRequests.length) return null;

  return (
    <section className="chemical-warning-panel" aria-labelledby="chemical-warning-title">
      <div className="chemical-warning-heading">
        <span><AlertTriangle size={18} /></span>
        <div>
          <h2 id="chemical-warning-title">Chemical alerts</h2>
          <p>Stock levels and branch requests needing review</p>
        </div>
      </div>

      <div className="chemical-warning-list">
        {lowChemicals.map((chemical, index) => {
          const quantity =
            Number(chemical.current_stock ?? chemical.quantity_available) || 0;
          const threshold = Number(chemical.min_stock_level || chemical.reorder_level || 0);
          return (
            <WarningCard
              key={`low-${chemical.chemical_id || chemical.id || index}`}
              title={`${chemical.branch_name || branchName(chemical.branch_slug || chemical.branch_id, branches) || 'A branch'} · ${chemical.chemical_name || chemical.name || 'Chemical'}`}
              badge={quantity === 0 ? 'Critical stock' : 'Low stock'}
              value={`${quantity} ${chemical.unit || 'units'}`}
              meta={`Reorder at ${threshold} ${chemical.unit || 'units'}`}
              progress={threshold > 0 ? quantity / threshold * 100 : 0}
              foot={quantity === 0 ? 'Out of stock. Replenishment is needed.' : 'At or below the reorder threshold.'}
              action="Review inventory"
              tone={quantity === 0 ? 'critical' : 'warning'}
              Icon={Beaker}
              onClick={onReviewInventory}
            />
          );
        })}

        {pendingRequests.map((request, index) => {
          const status = String(request.status || 'pending').toLowerCase();
          const ready = status === 'confirmed' || status === 'approved';
          const location = request.branch_name ||
            branchName(request.branch_slug || request.branch_id, branches) ||
            `Branch ${request.branch_id || 'request'}`;
          return (
            <WarningCard
              key={`request-${request.request_id || request.id || index}`}
              title={`${location} · ${request.item_name || 'Chemical stock'}`}
              badge={ready ? 'Ready for pickup' : 'Awaiting approval'}
              value={`${Number(request.quantity_requested || 0)} requested`}
              meta={`By ${request.requested_by || 'branch staff'}`}
              progress={ready ? 100 : 0}
              foot={ready ? 'Approved and ready for branch pickup.' : 'This request is waiting for approval.'}
              action="Review request"
              tone={ready ? 'ready' : 'warning'}
              Icon={ClipboardList}
              onClick={onReviewRequests}
            />
          );
        })}
      </div>
    </section>
  );
}
