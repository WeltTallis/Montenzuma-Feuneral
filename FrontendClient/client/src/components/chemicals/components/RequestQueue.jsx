import React from 'react';
import { ArrowLeftRight } from 'lucide-react';

export default function RequestQueue({ requests, onMarkReady }) {
  return (
    <section className="panel transfer-panel">
      <div className="panel-heading">
        <div><h2>Staff request queue</h2><p>Review requests and collect them at their pickup location</p></div>
        <ArrowLeftRight size={18} />
      </div>
      {requests.length ? (
        <ul>
          {requests.map((request) => {
            const requestId = request.request_id || request.id;
            const status = String(request.status || 'pending').toLowerCase();
            return (
              <li key={requestId}>
                <div>
                  <strong>{request.item_name || 'Supply request'}</strong>
                  <small>
                    {request.requested_by || 'Staff member'} ·
                    {' '}{Number(request.quantity_requested || 0)} requested
                  </small>
                </div>
                <span>{request.status || 'Pending'}</span>
                {status === 'pending' && (
                  <button type="button" onClick={() => onMarkReady(requestId)}>
                    Mark ready
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="staff-empty">No staff requests on record.</p>
      )}
    </section>
  );
}
