import { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, Package, Truck } from "lucide-react";
import { CoffinAPI } from "../api/coffinApi";
import { fetchWithCredentials } from "../api/axios";
import { getTenantHeaders } from "../api/endpoints";
import env from "../utils/config/env";
import { getParentTenantSlug, getTenantSlug } from "../utils/globalAuth";
import { formatBranchDisplayName } from "../components/coffins/coffinColorUtils";
import { workshopService } from "../components/workshop/services/workshopService";
import { pad, todayKey } from "./opsData";
import { useSocket } from "../utils/context/socketContext";
import "./dashboard-warnings.css";

const FLEET_API_BASE = import.meta.env.PROD
  ? "https://restpoint.co.ke/api/v1/restpoint"
  : (env.FULL_API_URL || "http://localhost:5000/api/v1/restpoint");

const collection = (payload, key) => {
  if (Array.isArray(payload?.[key])) return payload[key];
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload)) return payload;
  return [];
};

const dateKey = (value) => {
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const bookingDates = (booking) => {
  let dates = booking?.booking_dates;
  if (typeof dates === "string") {
    try {
      dates = JSON.parse(dates);
    } catch {
      dates = [dates];
    }
  }
  if (Array.isArray(dates)) {
    const parsed = dates
      .map((item) => dateKey(typeof item === "object" ? item?.date || item?.booking_date : item))
      .filter(Boolean);
    if (parsed.length) return [...new Set(parsed)];
  }

  const start = dateKey(
    booking?.start_date || booking?.booking_date || booking?.date ||
    booking?.estimated_departure_time || booking?.created_at
  );
  const end = dateKey(booking?.end_date || booking?.return_date || booking?.end || start);
  if (!start || !end || end < start) return start ? [start] : [];

  const values = [];
  for (
    let date = new Date(`${start}T12:00:00`);
    date <= new Date(`${end}T12:00:00`) && values.length < 45;
    date = new Date(date.getTime() + 86400000)
  ) {
    values.push(dateKey(date));
  }
  return values;
};

export default function DashboardWarnings({ today = "", onNavigate, onOpenFleet }) {
  const dateToday = today || todayKey();
  const { socket, connected } = useSocket();
  const [refreshToken, setRefreshToken] = useState(0);
  const [warnings, setWarnings] = useState({
    lowCoffins: [],
    lowSupplies: [],
    lowChemicals: [],
    chemicalRequests: [],
    fleetFullyBooked: false,
    availableFleet: 0,
  });

  useEffect(() => {
    let cancelled = false;

    const loadWarnings = async () => {
      const next = {
        lowCoffins: [],
        lowSupplies: [],
        lowChemicals: [],
        chemicalRequests: [],
        fleetFullyBooked: false,
        availableFleet: 0,
      };
      const parentSlug = getParentTenantSlug() || getTenantSlug();

      await Promise.allSettled([
        CoffinAPI.getAllBranches(parentSlug).then((response) => {
          const rows = collection(response, "data");
          next.lowCoffins = rows
            .filter((row) => {
              const quantity = Number(row?.quantity ?? row?.stock ?? row?.qty) || 0;
              return quantity <= 5;
            })
            .map((row) => ({
              branch: formatBranchDisplayName(
                row?.branch_name || row?.branch_slug || row?.branch_db_name
              ) || "Main Branch",
              item: row?.name || row?.type || "Coffin",
              quantity: Number(row?.quantity ?? row?.stock ?? row?.qty) || 0,
            }))
            .slice(0, 4);
        }),
        workshopService.getStoreInventory().then((response) => {
          if (!response?.success) return;
          const items = Array.isArray(response?.data?.items) ? response.data.items : [];
          next.lowSupplies = items
            .filter((item) => (Number(item?.quantity) || 0) <= 5)
            .map((item) => ({
              item: item?.item_name || item?.item_key || "Supply",
              quantity: Number(item?.quantity) || 0,
            }))
            .slice(0, 4);
        }),
        (async () => {
          const headers = getTenantHeaders();
          const base = `${env.FULL_API_URL}/chemicals`;
          const [lowResult, requestResult] = await Promise.allSettled([
            fetchWithCredentials(`${base}/alerts/low-stock`, { headers }),
            fetchWithCredentials(`${base}/ppe-requests`, { headers }),
          ]);
          if (lowResult.status === "fulfilled" && lowResult.value.ok) {
            const payload = await lowResult.value.json();
            const rows = collection(payload, "data");
            next.lowChemicals = rows.slice(0, 4).map((row) => ({
              branch: row.branch_name || row.branch_slug || "A branch",
              item: row.name || row.chemical_name || "Chemical",
              quantity: Number(row.current_stock ?? row.quantity ?? 0),
              unit: row.unit || "units",
            }));
          }
          if (requestResult.status === "fulfilled" && requestResult.value.ok) {
            const payload = await requestResult.value.json();
            const rows = collection(payload, "data");
            next.chemicalRequests = rows
              .filter((row) =>
                ["pending", "confirmed", "approved"].includes(
                  String(row.status || "pending").toLowerCase()
                )
              )
              .slice(0, 4);
          }
        })(),
        (async () => {
          const headers = getTenantHeaders();
          delete headers["x-branch-id"];
          delete headers["x-branch-slug"];
          delete headers["x-branch-db"];
          const [fleetResult, bookingsResult] = await Promise.allSettled([
            fetchWithCredentials(`${FLEET_API_BASE}/hearses`, { headers }),
            fetchWithCredentials(`${FLEET_API_BASE}/hearse-bookings`, { headers }),
          ]);

          let fleet = [];
          let bookings = [];
          if (fleetResult.status === "fulfilled" && fleetResult.value.ok) {
            fleet = collection(await fleetResult.value.json(), "hearses");
          }
          if (bookingsResult.status === "fulfilled" && bookingsResult.value.ok) {
            bookings = collection(await bookingsResult.value.json(), "bookings");
          }

          const unavailableStatuses = new Set([
            "maintenance",
            "retired",
            "inactive",
            "out_of_service",
            "disabled",
            "decommissioned",
            "pending_inspection",
          ]);
          const activeStatuses = new Set([
            "pending",
            "booked",
            "confirmed",
            "scheduled",
            "in_transit",
            "in_progress",
            "postponed",
          ]);
          const availableFleet = fleet.filter((hearse) => {
            const status = String(hearse?.status || "available")
              .toLowerCase()
              .replace(/[\-\s]+/g, "_");
            return !unavailableStatuses.has(status);
          });
          const bookedIds = new Set(
            bookings
              .filter((booking) => activeStatuses.has(
                String(booking?.status || "booked")
                  .toLowerCase()
                  .replace(/[\-\s]+/g, "_")
              ))
              .filter((booking) => bookingDates(booking).includes(dateToday))
              .map((booking) =>
                String(booking?.hearse_id || booking?.hearse?.id || "")
              )
              .filter(Boolean)
          );

          next.availableFleet = availableFleet.length;
          next.fleetFullyBooked =
            availableFleet.length > 0 &&
            availableFleet.every((hearse) =>
              bookedIds.has(String(hearse?.id || hearse?.hearse_id || ""))
            );
        })(),
      ]);

      if (!cancelled) setWarnings(next);
    };

    loadWarnings();
    return () => {
      cancelled = true;
    };
  }, [dateToday, refreshToken]);

  useEffect(() => {
    if (!socket || !connected) return;
    const refresh = () => setRefreshToken((token) => token + 1);
    const events = [
      'notification:chemical-request-created',
      'notification:chemical-request-updated',
      'notification:chemical-stock-received',
      'notification:chemical-stock-transferred',
      'notification:chemical-stock-used',
      'notification:chemical-low-stock',
      'store:dispatch',
      'store:restock',
      'material:low-stock',
    ];
    events.forEach((event) => socket.on(event, refresh));
    return () => {
      events.forEach((event) => socket.off(event, refresh));
    };
  }, [socket, connected]);

  if (
    warnings.lowCoffins.length === 0 &&
    warnings.lowSupplies.length === 0 &&
    warnings.lowChemicals.length === 0 &&
    warnings.chemicalRequests.length === 0 &&
    !warnings.fleetFullyBooked
  ) {
    return null;
  }

  return (
    <section className="rpd-warning-panel" aria-labelledby="warning-panel-title">
      <div className="rpd-warning-heading">
        <span className="rpd-warning-heading-icon"><AlertTriangle size={18} /></span>
        <div>
          <h2 id="warning-panel-title">Needs attention</h2>
          <p>Low inventory and fleet availability requiring review</p>
        </div>
      </div>

      <div className="rpd-warning-list">
        {warnings.lowCoffins.map((warning, index) => (
          <button
            type="button"
            className="rpd-warning-row"
            key={`coffin-${warning.branch}-${warning.item}-${index}`}
            onClick={() => onNavigate?.("coffin-store")}
          >
            <span className="rpd-warning-icon coffin"><Package size={17} /></span>
            <span className="rpd-warning-copy">
              <strong>{warning.branch} is low on coffins</strong>
              <small>{warning.item}: {warning.quantity === 0 ? "Out of stock" : `${warning.quantity} left`}</small>
            </span>
            <span className="rpd-warning-action">Review stock <ChevronRight size={14} /></span>
          </button>
        ))}

        {warnings.lowSupplies.map((warning, index) => (
          <button
            type="button"
            className="rpd-warning-row"
            key={`supply-${warning.item}-${index}`}
            onClick={() => onNavigate?.("store")}
          >
            <span className="rpd-warning-icon supply"><Package size={17} /></span>
            <span className="rpd-warning-copy">
              <strong>Low supply: {warning.item}</strong>
              <small>{warning.quantity === 0 ? "Out of stock" : `${warning.quantity} units remaining`}</small>
            </span>
            <span className="rpd-warning-action">Review store <ChevronRight size={14} /></span>
          </button>
        ))}

        {warnings.lowChemicals.map((warning, index) => (
          <button
            type="button"
            className="rpd-warning-row"
            key={`chemical-low-${warning.item}-${index}`}
            onClick={() => onNavigate?.("chemicals")}
          >
            <span className="rpd-warning-icon supply"><Package size={17} /></span>
            <span className="rpd-warning-copy">
              <strong>{warning.branch} is low on {warning.item}</strong>
              <small>{warning.quantity === 0 ? "Out of stock" : `${warning.quantity} ${warning.unit} remaining`}</small>
            </span>
            <span className="rpd-warning-action">Open chemicals <ChevronRight size={14} /></span>
          </button>
        ))}

        {warnings.chemicalRequests.map((request, index) => {
          const status = String(request.status || "pending").toLowerCase();
          return (
            <button
              type="button"
              className="rpd-warning-row"
              key={`chemical-request-${request.request_id || request.id || index}`}
              onClick={() => onNavigate?.("chemicals")}
            >
              <span className="rpd-warning-icon coffin"><Package size={17} /></span>
              <span className="rpd-warning-copy">
                <strong>Branch request: {request.item_name || "Chemical stock"}</strong>
                <small>{Number(request.quantity_requested || 0)} requested · {status === "pending" ? "Awaiting approval" : "Ready for pickup"}</small>
              </span>
              <span className="rpd-warning-action">Review request <ChevronRight size={14} /></span>
            </button>
          );
        })}

        {warnings.fleetFullyBooked && (
          <button type="button" className="rpd-warning-row" onClick={onOpenFleet}>
            <span className="rpd-warning-icon fleet"><Truck size={17} /></span>
            <span className="rpd-warning-copy">
              <strong>Hearse fleet fully booked</strong>
              <small>
                All {warnings.availableFleet} available {warnings.availableFleet === 1 ? "hearse" : "hearses"} have active bookings today
              </small>
            </span>
            <span className="rpd-warning-action">Open fleet <ChevronRight size={14} /></span>
          </button>
        )}
      </div>
    </section>
  );
}
