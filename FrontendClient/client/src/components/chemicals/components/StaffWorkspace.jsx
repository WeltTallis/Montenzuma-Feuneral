import React from 'react';
import {
  ChevronRight,
  FlaskConical,
  Hand,
  LockKeyhole,
  PackageCheck,
  PackagePlus,
  Shield,
  ArrowLeftRight,
} from 'lucide-react';

export default function StaffWorkspace({
  branches,
  ppeRequests,
  selectedBranchId,
  onBranchChange,
  onRequest,
  onConfirmPickup,
  onReceive,
  onTransfer,
}) {
  const branchName =
    branches.find((branch) => String(branch.id) === String(selectedBranchId))?.name ||
    branches.find((branch) => branch.isMain)?.name ||
    'Staff branch';
  const normalizedStatus = (request) =>
    String(request.status || 'pending').toLowerCase();

  return (
    <main className="staff-workspace">
      <section className="staff-hero">
        <div>
          <span><LockKeyhole size={14} /> STAFF WORKSPACE</span>
          <h2>{branchName}</h2>
        </div>
        <label>
          Your branch
          <select value={selectedBranchId} onChange={(event) => onBranchChange(event.target.value)}>
            <option value="all">All branches</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>{branch.name}</option>
            ))}
          </select>
        </label>
      </section>

      <div className="staff-request-cards">
        <button type="button" onClick={onReceive}>
          <span className="action-received"><PackagePlus size={22} /></span>
          <div><strong>Receive chemical stock</strong><small>Add incoming stock to inventory</small></div>
          <ChevronRight size={18} />
        </button>
        <button type="button" onClick={() => onRequest('request_ppe')}>
          <span className="action-confirmed"><Shield size={22} /></span>
          <div><strong>Request PPE</strong><small>Gloves, aprons and face shields</small></div>
          <ChevronRight size={18} />
        </button>
        <button type="button" onClick={() => onRequest('request_chemical')}>
          <span className="action-scheduled"><FlaskConical size={22} /></span>
          <div><strong>Request chemicals</strong><small>Choose a supply for pickup</small></div>
          <ChevronRight size={18} />
        </button>
        <button type="button" onClick={onTransfer}>
          <span className="action-transit"><ArrowLeftRight size={22} /></span>
          <div><strong>Transfer chemicals</strong><small>Move stock to another branch</small></div>
          <ChevronRight size={18} />
        </button>
        <button type="button" onClick={() => onConfirmPickup()}>
          <span className="action-delivered"><Hand size={22} /></span>
          <div><strong>Chemical pickup</strong><small>Confirm approved stock collection</small></div>
          <ChevronRight size={18} />
        </button>
      </div>

      <section id="staff-supply-requests" className="panel staff-request-list">
        <div className="panel-heading">
          <div><h2>Supply requests</h2><p>Track requests and confirm collection</p></div>
          <PackageCheck size={18} />
        </div>
        {ppeRequests.length ? (
          <ul>
            {ppeRequests.map((request) => {
              const status = normalizedStatus(request);
              const requestId = request.request_id || request.id;
              const ready = status === 'confirmed' || status === 'approved';
              return (
                <li key={requestId}>
                  <span className="staff-request-icon"><PackageCheck size={16} /></span>
                  <div>
                    <strong>{request.item_name || 'Supply request'}</strong>
                    <small>
                      {request.requested_by || 'Staff member'} ·
                      {' '}{Number(request.quantity_requested || 0)} requested
                    </small>
                  </div>
                  <span className={`staff-request-status ${status}`}>
                    {request.status || 'Pending'}
                  </span>
                  {ready && (
                    <button type="button" onClick={() => onConfirmPickup(requestId)}>
                      <Hand size={15} /> Confirm pickup
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="staff-empty">No supply requests submitted yet.</p>
        )}
      </section>
    </main>
  );
}
