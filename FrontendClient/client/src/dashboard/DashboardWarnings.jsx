import { useEffect, useState } from "react";
import { AlertTriangle, Package, Truck } from "lucide-react";
import { CoffinAPI } from "../api/coffinApi";
import { fetchWithCredentials } from "../api/axios";
import { getTenantHeaders } from "../api/endpoints";
import env from "../utils/config/env";
import { getBranches, getParentTenantSlug, getTenantSlug } from "../utils/globalAuth";
import { formatBranchDisplayName } from "../components/coffins/coffinColorUtils";
import { workshopService } from "../components/workshop/services/workshopService";
import WarningCard from "../components/WarningCard";
import { pad, todayKey } from "./opsData";
import { useSocket } from "../utils/context/socketContext";
import "./dashboard-warnings.css";

const FLEET_API_BASE = import.meta.env.PROD
  ? "https://restpoint.co.ke/api/v1/restpoint"
  : (env.FULL_API_URL || "http://localhost:5000/api/v1/restpoint");
const COFFIN_REORDER_THRESHOLD = 5;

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

const normalizeBranchKey = (value) =>
  String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");

const resolveBranchName = (row, branches, parentSlug, tenantSlug) => {
  const branchId = row?.branch_id ?? row?.branchId;
  const branchSlug = row?.branch_slug || row?.branchSlug;
  const branchDbName = row?.branch_db_name || row?.branchDbName;
  const rowBranchName = row?.branch_name || row?.branchName;
  const branch = branches.find((candidate) => {
    const candidateIds = [candidate?.branch_id, candidate?.branchId, candidate?.id];
    const candidateSlugs = [
      candidate?.branch_slug,
      candidate?.branchSlug,
      candidate?.branch_db_name,
      candidate?.branchDbName,
    ];
    return (
      (branchId != null && candidateIds.some((id) => id != null && String(id) === String(branchId))) ||
      [branchSlug, branchDbName].some((key) =>
        key && candidateSlugs.some((slug) => slug && String(slug) === String(key))
      )
    );
  });

  if (branch) {
    return formatBranchDisplayName(
      branch.branch_name || branch.branchName || branch.name,
      branch.branch_slug || branch.branchSlug || branch.branch_db_name || branch.branchDbName
    );
  }

  const tenantKeys = new Set([parentSlug, tenantSlug].map(normalizeBranchKey).filter(Boolean));
  const rowKeys = [branchSlug, branchDbName, rowBranchName].map(normalizeBranchKey);
  if (rowKeys.some((key) => key && tenantKeys.has(key))) {
    const mainBranch = branches.find((candidate) =>
      candidate?.isMain ||
      candidate?.is_main ||
      candidate?.parentBranchId == null && candidate?.parent_branch_id == null
    ) || branches[0];
    if (mainBranch) {
      return formatBranchDisplayName(
        mainBranch.branch_name || mainBranch.branchName || mainBranch.name,
        mainBranch.branch_slug || mainBranch.branchSlug || mainBranch.branch_db_name || mainBranch.branchDbName
      );
    }
    return "Main Branch";
  }

  return formatBranchDisplayName(rowBranchName, branchSlug || branchDbName) || "Main Branch";
};

const coffinWarningTitle = ({ branch, item, color, size }) => {
  const itemName = item.toLowerCase() === "coffin" ? "Coffins" : `${item} coffin`;
  const variant = [color, size].filter(Boolean).join(" · ");
  return `${branch} · ${itemName}${variant ? ` · ${variant}` : ""}`;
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

export default function DashboardWarnings({
  today = "",
  onNavigate,
  onOpenFleet,
  onFleetStatsChange,
}) {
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
    bookedFleetToday: 0,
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
        bookedFleetToday: 0,
      };
      const parentSlug = getParentTenantSlug() || getTenantSlug();
      const tenantSlug = getTenantSlug();
      const branches = getBranches();
      let fleetStats = null;

      await Promise.allSettled([
        CoffinAPI.getAllBranches(parentSlug).then((response) => {
          const rows = collection(response, "data");
          const coffinStockByVariant = new Map();
          rows.forEach((row) => {
            const branch = resolveBranchName(row, branches, parentSlug, tenantSlug);
            const item = row?.name || row?.type || row?.coffin_type || "Coffin";
            const color = String(row?.color || row?.coffin_color || "").trim();
            const size = String(row?.size || row?.coffin_size || "").trim();
            const quantity = Number(row?.quantity ?? row?.stock ?? row?.qty) || 0;
            const key = JSON.stringify(
              [branch, item, color, size].map((value) => String(value).trim().toLowerCase())
            );
            const existing = coffinStockByVariant.get(key);
            if (existing) {
              existing.quantity += quantity;
            } else {
              coffinStockByVariant.set(key, { branch, item, color, size, quantity });
            }
          });
          next.lowCoffins = [...coffinStockByVariant.values()]
            .filter((item) => item.quantity <= COFFIN_REORDER_THRESHOLD)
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
              branch: resolveBranchName(row, branches, parentSlug, tenantSlug),
              item: row.name || row.chemical_name || "Chemical",
              quantity: Number(row.current_stock ?? row.quantity ?? 0),
              unit: row.unit || "units",
              threshold: Number(row.min_stock_level ?? row.reorder_level ?? 0),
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
              .map((row) => ({
                ...row,
                branch_name: resolveBranchName(row, branches, parentSlug, tenantSlug),
              }))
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
          let fleetLoaded = false;
          let bookingsLoaded = false;
          if (fleetResult.status === "fulfilled" && fleetResult.value.ok) {
            fleet = collection(await fleetResult.value.json(), "hearses");
            fleetLoaded = true;
          }
          if (bookingsResult.status === "fulfilled" && bookingsResult.value.ok) {
            bookings = collection(await bookingsResult.value.json(), "bookings");
            bookingsLoaded = true;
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
          const bookedFleet = availableFleet.filter((hearse) =>
            bookedIds.has(String(hearse?.id || hearse?.hearse_id || ""))
          );
          next.bookedFleetToday = bookedFleet.length;
          next.fleetFullyBooked =
            availableFleet.length > 0 &&
            bookedFleet.length === availableFleet.length;
          if (fleetLoaded && bookingsLoaded) {
            fleetStats = { booked: bookedFleet.length, total: availableFleet.length };
          }
        })(),
      ]);

      if (!cancelled) {
        setWarnings(next);
        onFleetStatsChange?.(fleetStats);
      }
    };

    loadWarnings();
    return () => {
      cancelled = true;
    };
  }, [dateToday, onFleetStatsChange, refreshToken]);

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
          <p>Stock, supply requests and fleet availability</p>
        </div>
      </div>

      <div className="rpd-warning-list">
        {warnings.lowCoffins.map((warning, index) => (
          <WarningCard
            key={`coffin-${warning.branch}-${warning.item}-${warning.color}-${warning.size}-${index}`}
            title={coffinWarningTitle(warning)}
            badge={warning.quantity === 0 ? "Critical stock" : "Low stock"}
            value={`${warning.quantity} units`}
            meta={`Reorder at ${COFFIN_REORDER_THRESHOLD}`}
            progress={warning.quantity / COFFIN_REORDER_THRESHOLD * 100}
            foot={`${warning.item} is below its reorder threshold.`}
            action="Review stock"
            tone={warning.quantity === 0 ? "critical" : "warning"}
            Icon={Package}
            onClick={() => onNavigate?.("coffin-store")}
          />
        ))}

        {warnings.lowSupplies.map((warning, index) => (
          <WarningCard
            key={`supply-${warning.item}-${index}`}
            title={`Low supply · ${warning.item}`}
            badge={warning.quantity === 0 ? "Critical stock" : "Low stock"}
            value={`${warning.quantity} units`}
            meta="Reorder at 5"
            progress={warning.quantity / 5 * 100}
            foot="Below the store reorder threshold."
            action="Review store"
            tone={warning.quantity === 0 ? "critical" : "warning"}
            Icon={Package}
            onClick={() => onNavigate?.("store")}
          />
        ))}

        {warnings.lowChemicals.map((warning, index) => (
          <WarningCard
            key={`chemical-low-${warning.item}-${index}`}
            title={`${warning.branch} · ${warning.item}`}
            badge={warning.quantity === 0 ? "Critical stock" : "Low stock"}
            value={`${warning.quantity} ${warning.unit}`}
            meta={`Reorder at ${warning.threshold} ${warning.unit}`}
            progress={warning.threshold > 0 ? warning.quantity / warning.threshold * 100 : 0}
            foot="Below the chemical reorder threshold."
            action="Open chemicals"
            tone={warning.quantity === 0 ? "critical" : "warning"}
            Icon={Package}
            onClick={() => onNavigate?.("chemicals")}
          />
        ))}

        {warnings.chemicalRequests.map((request, index) => {
          const status = String(request.status || "pending").toLowerCase();
          const ready = status === "confirmed" || status === "approved";
          return (
            <WarningCard
              key={`chemical-request-${request.request_id || request.id || index}`}
              title={`${request.branch_name} · ${request.item_name || "Chemical stock request"}`}
              badge={ready ? "Ready for pickup" : "Awaiting approval"}
              value={`${Number(request.quantity_requested || 0)} requested`}
              meta={`By ${request.requested_by || "branch staff"}`}
              progress={ready ? 100 : 0}
              foot={ready ? "Approved and ready for branch pickup." : "This request is waiting for approval."}
              action="Review request"
              tone={ready ? "ready" : "warning"}
              Icon={Package}
              onClick={() => onNavigate?.("chemicals")}
            />
          );
        })}

        {warnings.fleetFullyBooked && (
          <WarningCard
            title="Hearse fleet capacity"
            badge="Fleet full"
            value="0 available"
            meta={`${warnings.availableFleet} booked today`}
            progress={100}
            foot={`All ${warnings.availableFleet} available ${warnings.availableFleet === 1 ? "hearse" : "hearses"} have active bookings today.`}
            action="Open fleet"
            tone="capacity"
            Icon={Truck}
            onClick={onOpenFleet}
          />
        )}
      </div>
    </section>
  );
}
