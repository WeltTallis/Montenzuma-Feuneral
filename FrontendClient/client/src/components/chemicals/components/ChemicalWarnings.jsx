import React from 'react';
import { AlertTriangle, Beaker, ChevronRight, ClipboardList } from 'lucide-react';

const branchName = (branchId, branches) =>
  branches.find((branch) =>
    String(branch.id) === String(branchId) ||
    String(branch.id) === String(branchId)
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
          <p>Branch requests and replenishment warnings</p>
        </div>
      </div>

      <div className="chemical-warning-list">
        {lowChemicals.map((chemical, index) => {
          const quantity =
            Number(chemical.current_stock ?? chemical.quantity_available) || 0;
          return (
            <button
              type="button"
              key={`low-${chemical.chemical_id || chemical.id || index}`}
              onClick={onReviewInventory}
            >
              <span className="chemical-warning-icon low"><Beaker size={17} /></span>
              <span>
                <strong>
                  {chemical.branch_name || branchName(chemical.branch_id, branches) || 'A branch'} is low on {chemical.chemical_name || chemical.name || 'chemical'}
                </strong>
                <small>{quantity === 0 ? 'Out of stock' : `${quantity} ${chemical.unit || 'units'} remaining`}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          );
        })}

        {pendingRequests.map((request, index) => {
          const status = String(request.status || 'pending').toLowerCase();
          const location =
            request.branch_name ||
            branchName(request.branch_id, branches) ||
            `Branch ${request.branch_id || 'request'}`;
          return (
            <button
              type="button"
              key={`request-${request.request_id || request.id || index}`}
              onClick={onReviewRequests}
            >
              <span className={`chemical-warning-icon request ${status}`}><ClipboardList size={17} /></span>
              <span>
                <strong>{location} asked for {request.item_name || 'chemical stock'}</strong>
                <small>{Number(request.quantity_requested || 0)} requested · {status === 'pending' ? 'Awaiting approval' : 'Ready for pickup'}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
