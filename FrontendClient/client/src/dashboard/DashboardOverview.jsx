import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  DoorOpen,
  Truck,
  UserRoundPlus,
  BedDouble,
  Clock3,
} from "lucide-react";
import { eventsOf, isReleased, addDays, parseKey, pad, todayKey } from "./opsData";
import { formatBranchDisplayName } from "../components/coffins/coffinColorUtils";
import { getBranches } from "../utils/globalAuth";
import DashboardWarnings from "./DashboardWarnings";
import "./dashboard-overview.css";

const branchIdOf = (branch) => branch?.branchId ?? branch?.branch_id ?? branch?.id;
const branchSlugOf = (branch) =>
  branch?.branchSlug || branch?.branch_slug || branch?.branchDbName || branch?.branch_db_name;
const branchNameOf = (branch) => branch?.branchName || branch?.branch_name || branch?.name;
const branchCapacityOf = (branch) => {
  const capacity = Number(
    branch?.morgueCapacity ??
    branch?.morgue_capacity ??
    branch?.bodyCapacity ??
    branch?.body_capacity ??
    branch?.capacity
  );
  return Number.isFinite(capacity) && capacity > 0 ? capacity : null;
};
const recordBranchIdOf = (record) =>
  record?.branch_id ?? record?.branchId ?? record?.raw?.branch_id ?? record?.raw?.branchId;
const recordBranchSlugOf = (record) =>
  record?._branchSlug ||
  record?.branch_slug ||
  record?.raw?._branchSlug ||
  record?.raw?.branch_slug ||
  record?.raw?.branchSlug ||
  record?.raw?.branch_db_name;
const recordBranchNameOf = (record) =>
  record?.branch || record?.raw?.branch_name || record?.raw?.branchName || record?.raw?.branch;

export default function DashboardOverview({
  cases = [],
  loading = false,
  today = "",
  onNavigate,
  onOpenIntake,
  onOpenCase,
  onOpenFleet,
  onOpenHearseCalendar,
}) {
  const [chartRange, setChartRange] = useState(7);
  const [shiftFilter, setShiftFilter] = useState("all");
  const [fleetSummary, setFleetSummary] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const date = today ? parseKey(today) : new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  const records = cases || [];
  const dateToday = today || todayKey();
  const events = useMemo(() => eventsOf(records), [records]);

  const todayEvents = useMemo(
    () => events.filter((event) => event.date === dateToday).sort((a, b) => (a.time || "").localeCompare(b.time || "")),
    [events, dateToday]
  );

  const todayIntakes = todayEvents.filter((event) => event.t === "intake").length;
  const todayReleases = todayEvents.filter((event) => event.t === "release").length;
  const todayPostmortems = todayEvents.filter((event) => event.t === "pm").length;

  const yesterdayIntakes = useMemo(() => {
    const yesterday = addDays(dateToday, -1);
    return events.filter((event) => event.date === yesterday && event.t === "intake").length;
  }, [events, dateToday]);

  const intakeDiff = todayIntakes - yesterdayIntakes;

  const branchData = useMemo(() => {
    let cached = [];
    try {
      cached = getBranches();
    } catch {
      cached = [];
    }

    const branchMap = new Map();
    if (Array.isArray(cached)) {
      cached.forEach((branch) => {
        const raw = branchNameOf(branch);
        const slug = branchSlugOf(branch);
        if (!raw && !slug) return;
        const clean = formatBranchDisplayName(raw, slug);
        if (clean && !branchMap.has(clean)) {
          branchMap.set(clean, {
            id: branchIdOf(branch),
            slug,
            raw: raw || slug,
            name: clean,
            capacity: branchCapacityOf(branch),
          });
        }
      });
    }

    records.forEach((record) => {
      const raw = recordBranchNameOf(record) || recordBranchSlugOf(record);
      if (!raw) return;
      const clean = formatBranchDisplayName(raw, recordBranchSlugOf(record));
      if (clean && !branchMap.has(clean)) {
        branchMap.set(clean, {
          id: recordBranchIdOf(record),
          slug: recordBranchSlugOf(record),
          raw,
          name: clean,
          capacity: branchCapacityOf(record.raw || record),
        });
      }
    });

    return Array.from(branchMap.values()).map((branch, index) => {
      const inCare = records.filter((record) => {
        if (isReleased(record)) return false;
        if (record.admDate && record.admDate > dateToday) return false;

        const recordId = recordBranchIdOf(record);
        if (branch.id != null && recordId != null) {
          return String(recordId) === String(branch.id);
        }

        const recordSlug = recordBranchSlugOf(record);
        if (branch.slug && recordSlug) {
          return String(recordSlug).trim().toLowerCase() === String(branch.slug).trim().toLowerCase();
        }

        const recordName = recordBranchNameOf(record);
        return Boolean(recordName) &&
          formatBranchDisplayName(recordName, recordSlug).toLowerCase() === branch.name.toLowerCase();
      }).length;
      const capacity = branch.capacity;
      const pct = capacity == null
        ? null
        : Math.min(100, Math.round((inCare / capacity) * 100));
      return {
        ...branch,
        inCare,
        capacity,
        pct,
        status: pct == null ? "Capacity not set" : pct >= 80 ? "Near full" : pct >= 50 ? "Busy" : "Available",
        tone: ["plum", "green", "blue", "gold"][index % 4],
      };
    });
  }, [records, dateToday]);

  const postmortem = useMemo(() => {
    const requests = events.filter((event) => event.t === "pm" && event.date <= dateToday);
    return {
      done: requests.filter((event) => event.completed).length,
      pending: requests.filter((event) => !event.completed).length,
    };
  }, [events, dateToday]);

  const chartData = useMemo(() => {
    const columns = [];
    for (let offset = chartRange - 1; offset >= 0; offset -= 1) {
      const dateKey = addDays(dateToday, -offset);
      const date = parseKey(dateKey);
      const dayEvents = events.filter((event) => event.date === dateKey);
      columns.push({
        dateKey,
        label: chartRange === 7
          ? date.toLocaleDateString("en-US", { weekday: "short" })
          : date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        intakes: dayEvents.filter((event) => event.t === "intake").length,
        releases: dayEvents.filter((event) => event.t === "release").length,
        postmortems: dayEvents.filter((event) => event.t === "pm").length,
      });
    }
    return columns;
  }, [events, dateToday, chartRange]);

  const chartMaximum = Math.max(
    4,
    ...chartData.flatMap((column) => [column.intakes, column.releases, column.postmortems])
  );

  const operations = useMemo(() => {
    return todayEvents.map((event) => {
      const time = event.time || "12:00";
      const hour = Number.parseInt(time.slice(0, 2), 10) || 12;
      return {
        ...event,
        shift: hour >= 6 && hour < 18 ? "day" : "night",
        name: event.p?.name || "Deceased record",
        branch: formatBranchDisplayName(event.p?.branch) || "Main Branch",
      };
    });
  }, [todayEvents]);

  const filteredOperations = shiftFilter === "all"
    ? operations
    : operations.filter((operation) => operation.shift === shiftFilter);

  const liveOperations = todayEvents.length > 0
    ? todayEvents.slice(0, 6)
    : events.slice(0, 6);

  const calendar = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const first = new Date(year, month, 1);
    const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
    const length = 42;
    const eventDates = new Set(events.map((event) => event.date));
    return Array.from({ length }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const dateKey = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
      return {
        date,
        dateKey,
        muted: date.getMonth() !== month,
        today: dateKey === dateToday,
        hasEvent: eventDates.has(dateKey),
      };
    });
  }, [calendarMonth, events, dateToday]);

  const monthTitle = calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const occupied = branchData.reduce((sum, branch) => sum + branch.inCare, 0);
  const capacityBranches = branchData.filter((branch) => branch.capacity != null);
  const totalCapacity = capacityBranches.reduce((sum, branch) => sum + branch.capacity, 0);
  const measuredInCare = capacityBranches.reduce((sum, branch) => sum + branch.inCare, 0);
  const utilization = totalCapacity ? Math.round((measuredInCare / totalCapacity) * 100) : 0;
  const fleetBookingPercent = fleetSummary?.total
    ? Math.round((fleetSummary.booked / fleetSummary.total) * 100)
    : 0;
  const fleetFullyBooked =
    fleetSummary?.total > 0 && fleetSummary.booked >= fleetSummary.total;
  const fleetBookingDetail = !fleetSummary
    ? "Fleet booking data unavailable"
    : fleetSummary.total === 0
      ? "No active hearses"
      : fleetFullyBooked
        ? "Fleet fully booked today"
        : `${fleetSummary.total - fleetSummary.booked} ${fleetSummary.total - fleetSummary.booked === 1 ? "hearse" : "hearses"} available today`;

  const changeMonth = (offset) => {
    setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  };

  return (
    <main className="dashboard rpd-overview" aria-labelledby="overview-title">
      <div className="rpd-overview-header">
        <div>
          <p className="rpd-overview-eyebrow"><span /> Operations desk</p>
          <h1 id="overview-title">Operations overview</h1>
          <p>Capacity, daily case activity, and dispatches across your branches.</p>
        </div>
        <div className="rpd-overview-actions">
          <button type="button" className="rpd-overview-action-primary" onClick={onOpenIntake}>
            <UserRoundPlus size={17} />
            Register intake
          </button>
          <button type="button" className="rpd-overview-action" onClick={() => onNavigate?.("release-calendar")}>
            <CalendarDays size={17} />
            Schedule
          </button>
          <button type="button" className="rpd-overview-action" onClick={onOpenFleet}>
            <Truck size={17} />
            Fleet
          </button>
        </div>
      </div>

      {loading && <div className="rpd-overview-loading">Loading operations...</div>}

      <section className="rpd-metric-grid" aria-label="Today's metrics">
        <button type="button" className="rpd-metric-card" onClick={() => document.getElementById("branch-capacity")?.scrollIntoView({ behavior: "smooth" })}>
          <span className="rpd-metric-icon plum"><BedDouble size={19} /></span>
          <span className="rpd-metric-label">{totalCapacity ? "Capacity in use" : "Bodies in care"}</span>
          <strong>{totalCapacity ? `${utilization}%` : occupied}</strong>
          <span className="rpd-metric-detail">
            {totalCapacity
              ? `${measuredInCare} of ${totalCapacity} configured spaces occupied`
              : branchData.length
                ? `${occupied} in care across ${branchData.length} branches`
                : "Branch data unavailable"}
          </span>
          {totalCapacity > 0 && (
            <span className="rpd-progress"><span style={{ width: `${utilization}%` }} /></span>
          )}
        </button>

        <button type="button" className="rpd-metric-card" onClick={onOpenIntake}>
          <span className="rpd-metric-top"><span className="rpd-metric-icon blue"><UserRoundPlus size={19} /></span><ArrowUpRight size={16} /></span>
          <span className="rpd-metric-label">Intakes today</span>
          <strong>{todayIntakes}</strong>
          <span className={`rpd-metric-detail ${intakeDiff >= 0 ? "positive" : ""}`}>
            {intakeDiff >= 0 ? `Up ${intakeDiff} from yesterday` : `${todayIntakes} registered today`}
          </span>
        </button>

        <button type="button" className="rpd-metric-card" onClick={() => onNavigate?.("release-calendar")}>
          <span className="rpd-metric-top"><span className="rpd-metric-icon green"><DoorOpen size={19} /></span><ArrowUpRight size={16} /></span>
          <span className="rpd-metric-label">Releases today</span>
          <strong>{todayReleases}</strong>
          <span className="rpd-metric-detail">{todayReleases ? "Handover cases today" : "None scheduled today"}</span>
        </button>

        <button type="button" className="rpd-metric-card" onClick={() => onNavigate?.("release-calendar")}>
          <span className="rpd-metric-top"><span className="rpd-metric-icon pink"><Activity size={19} /></span><ArrowUpRight size={16} /></span>
          <span className="rpd-metric-label">Postmortems today</span>
          <strong>{todayPostmortems}</strong>
          <span className="rpd-metric-detail">{todayPostmortems ? "Requests scheduled today" : "None scheduled today"}</span>
        </button>

        <button
          type="button"
          className="rpd-metric-card rpd-hearse-metric"
          onClick={onOpenHearseCalendar}
          aria-label="Open all hearse bookings in the calendar"
        >
          <span className="rpd-hearse-metric-top">
            <span className="rpd-metric-icon green"><Truck size={19} /></span>
            <span
              className="rpd-hearse-booking-gauge"
              style={{ "--rpd-gauge-fill": `${fleetBookingPercent}%` }}
              role="img"
              aria-label={
                fleetSummary
                  ? `${fleetBookingPercent}% of active hearses booked today`
                  : "Hearse booking data unavailable"
              }
            >
              <span>{fleetSummary ? `${fleetBookingPercent}%` : "—"}</span>
            </span>
          </span>
          <span className="rpd-metric-label">Hearses booked today</span>
          <strong>{fleetSummary ? `${fleetSummary.booked} / ${fleetSummary.total}` : "— / —"}</strong>
          <span className={`rpd-metric-detail${fleetFullyBooked ? " rpd-hearse-fully-booked" : ""}`}>
            {fleetBookingDetail}
          </span>
        </button>

      </section>

      <DashboardWarnings
        today={dateToday}
        onNavigate={onNavigate}
        onOpenFleet={onOpenFleet}
        onFleetStatsChange={setFleetSummary}
      />

      <div className="rpd-analysis-grid">
        <section className="rpd-panel rpd-chart-panel" aria-labelledby="activity-chart-title">
          <div className="rpd-panel-header">
            <div>
              <h2 id="activity-chart-title">Daily case activity</h2>
              <p>Operations across the selected period</p>
            </div>
            <div className="rpd-range-toggle" aria-label="Chart range">
              {[7, 14].map((days) => (
                <button key={days} type="button" className={chartRange === days ? "active" : ""} onClick={() => setChartRange(days)}>
                  {days} days
                </button>
              ))}
            </div>
          </div>
          <div className="rpd-chart-legend">
            <span><i className="intake" /> Intakes</span>
            <span><i className="release" /> Releases</span>
            <span><i className="pm" /> Postmortems</span>
          </div>
          <div className="rpd-bar-chart" role="img" aria-label="Daily case activity chart">
            {chartData.map((column) => (
              <div className="rpd-bar-column" key={column.dateKey} title={`${column.label}: ${column.intakes} intakes, ${column.releases} releases, ${column.postmortems} postmortems`}>
                <div className="rpd-bars">
                  <span className="intake" style={{ height: `${(column.intakes / chartMaximum) * 100}%` }} />
                  <span className="release" style={{ height: `${(column.releases / chartMaximum) * 100}%` }} />
                  <span className="pm" style={{ height: `${(column.postmortems / chartMaximum) * 100}%` }} />
                </div>
                <span className="rpd-bar-label">{column.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rpd-panel rpd-postmortem-panel" aria-labelledby="postmortem-status-title">
          <div>
            <h2 id="postmortem-status-title">Postmortem status</h2>
            <p>Requests dated through today</p>
          </div>
          <div className="rpd-donut">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="49" fill="none" stroke="var(--rpd-pending)" strokeWidth="13" />
              {postmortem.done > 0 && (
                <circle
                  cx="60"
                  cy="60"
                  r="49"
                  fill="none"
                  stroke="var(--rpd-plum)"
                  strokeWidth="13"
                  pathLength="100"
                  strokeDasharray={`${(postmortem.done / Math.max(1, postmortem.done + postmortem.pending)) * 100} 100`}
                  transform="rotate(-90 60 60)"
                />
              )}
            </svg>
            <div><strong>{postmortem.done + postmortem.pending}</strong><span>Requests</span></div>
          </div>
          <div className="rpd-postmortem-totals">
            <div><span><i className="done" /> Done</span><strong>{postmortem.done}</strong></div>
            <div><span><i className="pending" /> Pending</span><strong>{postmortem.pending}</strong></div>
          </div>
        </section>
      </div>

      <section id="branch-capacity" className="rpd-branch-section" aria-labelledby="branch-capacity-title">
        <div className="rpd-section-heading">
          <div><h2 id="branch-capacity-title">Branch capacity & activity</h2><p>Current occupancy and operations at each location.</p></div>
          <span>{branchData.length} branches</span>
        </div>
        <div className="rpd-branch-grid">
          {branchData.length ? branchData.map((branch) => (
            <article className={`rpd-branch-card ${branch.tone}`} key={branch.name}>
              <div className="rpd-branch-card-header">
                <span><BedDouble size={16} /> {branch.name}</span>
                <ChevronRight size={15} />
              </div>
              <div className="rpd-branch-percent">
                <strong>{branch.pct == null ? "—" : `${branch.pct}%`}</strong>
                <span>{branch.status}</span>
              </div>
              {branch.pct != null && (
                <div className="rpd-branch-progress"><span style={{ width: `${branch.pct}%` }} /></div>
              )}
              <div className="rpd-branch-bottom">
                {branch.capacity == null ? (
                  <>
                    <span>{branch.inCare} in care</span>
                    <span>Capacity not set</span>
                  </>
                ) : (
                  <>
                    <span>{branch.inCare}/{branch.capacity} occupied</span>
                    <span>{Math.max(0, branch.capacity - branch.inCare)} spaces free</span>
                  </>
                )}
              </div>
            </article>
          )) : <p className="rpd-branch-empty">No branch occupancy data is available.</p>}
        </div>
      </section>

      <div className="rpd-bottom-grid">
        <section className="rpd-panel rpd-operations-panel" aria-labelledby="operations-list-title">
          <div className="rpd-panel-header">
            <div><h2 id="operations-list-title">Today's operations</h2><p>{filteredOperations.length} scheduled across this shift</p></div>
            <div className="rpd-range-toggle">
              {["all", "day", "night"].map((shift) => (
                <button key={shift} type="button" className={shiftFilter === shift ? "active" : ""} onClick={() => setShiftFilter(shift)}>
                  {shift === "all" ? "All" : shift === "day" ? "Day" : "Night"}
                </button>
              ))}
            </div>
          </div>
          <div className="rpd-operation-list">
            {filteredOperations.length === 0 ? (
              <div className="rpd-empty">No operations scheduled for this shift.</div>
            ) : filteredOperations.slice(0, 8).map((operation) => (
              <button
                type="button"
                className="rpd-operation-row"
                key={`${operation.t}-${operation.p?.uid}-${operation.time}-${operation.date}`}
                onClick={() => operation.p?.uid && onOpenCase?.(operation.p.uid, operation.t)}
              >
                <span className="rpd-operation-time"><Clock3 size={14} /> {operation.time || "—"}</span>
                <span className="rpd-operation-info"><strong>{operation.name}</strong><small>{operation.branch}</small></span>
                <span className={`rpd-operation-tag ${operation.t}`}>
                  {operation.t === "intake" ? "Intake" : operation.t === "release" ? "Release" : "PM"}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rpd-panel rpd-calendar-panel" aria-labelledby="calendar-title">
          <div className="rpd-panel-header">
            <div><h2 id="calendar-title">{monthTitle}</h2><p>Dispatch and case calendar</p></div>
            <div className="rpd-calendar-nav">
              <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>‹</button>
              <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}>›</button>
            </div>
          </div>
          <div className="rpd-calendar">
            {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span className="dow" key={`${day}-${index}`}>{day}</span>)}
            {calendar.map((day) => (
              <button
                type="button"
                key={day.dateKey}
                className={`${day.muted ? "muted" : ""} ${day.today ? "today" : ""} ${day.hasEvent ? "has-event" : ""}`}
                onClick={() => !day.muted && onNavigate?.("release-calendar")}
                disabled={day.muted}
              >
                {day.date.getDate()}
              </button>
            ))}
          </div>
        </section>
      </div>

      {liveOperations.length > 0 && (
        <section className="rpd-panel rpd-live-panel" aria-labelledby="live-activity-title">
          <div className="rpd-panel-header">
            <div><h2 id="live-activity-title">Live dispatch feed</h2><p>Latest activity across the workspace</p></div>
            <span className="rpd-live-badge"><i /> Real-time</span>
          </div>
          <div className="rpd-live-list">
            {liveOperations.map((event) => (
              <button
                type="button"
                key={`${event.t}-${event.p?.uid}-${event.time}-${event.date}`}
                className={`rpd-live-row ${event.t}`}
                onClick={() => event.p?.uid && onOpenCase?.(event.p.uid, event.t)}
              >
                <span className="rpd-live-time">{event.time || "—"}</span>
                <span className="rpd-live-info"><strong>{event.p?.name || "Deceased record"}</strong><small>{formatBranchDisplayName(event.p?.branch) || "Main Branch"}</small></span>
                <span className={`rpd-operation-tag ${event.t}`}>
                  {event.t === "intake" ? "Intake" : event.t === "release" ? "Release" : "Postmortem"}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
