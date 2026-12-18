import React, { useMemo } from 'react';
import styled from 'styled-components';
import { toDateKey } from '../../utils/dates/parseDates';

const Panel = styled.section`
  overflow: hidden;
  border: 1px solid #e4e7ec;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 8px 24px rgba(16, 24, 40, .06);
`;

const PanelIntro = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid #eaecf0;
  background: linear-gradient(110deg, #f8fafc, #fff);
  .eyebrow { color: #667085; font-size: 10px; font-weight: 800; letter-spacing: .12em; }
  .title { margin-top: 3px; color: #101828; font-size: 14px; font-weight: 750; }
  .count { color: #175cd3; background: #eff8ff; border: 1px solid #b2ddff; border-radius: 99px; padding: 5px 10px; font-size: 11px; font-weight: 750; white-space: nowrap; }
`;

const GridScroll = styled.div`
  overflow: auto;
  max-height: calc(100vh - 320px);
  min-height: 560px;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: 68px repeat(7, minmax(118px, 1fr));
  min-width: 894px;
`;

const Corner = styled.div`
  position: sticky;
  z-index: 3;
  top: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-right: 1px solid #eaecf0;
  border-bottom: 1px solid #eaecf0;
  background: #f9fafb;
  color: #98a2b3;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .06em;
  text-transform: uppercase;
`;

const DayHeader = styled.button`
  position: sticky;
  z-index: 2;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  border: 0;
  border-right: 1px solid #eaecf0;
  border-bottom: 1px solid #eaecf0;
  padding: 10px 9px;
  background: ${({ $today, $selected }) => $selected ? '#eff8ff' : $today ? '#f0fdf4' : '#fff'};
  color: #101828;
  font: inherit;
  text-align: left;
  cursor: pointer;
  .date { display: flex; flex-direction: column; gap: 2px; }
  .dow { color: #667085; font-size: 9px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
  .dom { font-size: 14px; font-weight: 800; }
  .count { border-radius: 99px; background: #f2f4f7; color: #475467; padding: 3px 6px; font-size: 9px; font-weight: 800; }
  &:hover { background: #f2f8ff; }
`;

const TimeLabel = styled.div`
  position: sticky;
  z-index: 1;
  left: 0;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  height: 54px;
  box-sizing: border-box;
  padding: 6px 9px 0 2px;
  border-right: 1px solid #eaecf0;
  border-bottom: 1px solid #f2f4f7;
  background: #f9fafb;
  color: #667085;
  font-size: 10px;
  font-weight: 750;
`;

const HourCell = styled.div`
  min-width: 0;
  min-height: 54px;
  box-sizing: border-box;
  padding: 4px;
  border-right: 1px solid #f2f4f7;
  border-bottom: 1px solid #f2f4f7;
  background: #fff;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const AllDayRow = styled.div`
  grid-column: 2 / -1;
  padding: 8px;
  border-bottom: 1px solid #eaecf0;
  background: #f9fafb;
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
`;

const EventCard = styled.button`
  min-width: 0;
  border: 1px solid ${({ $color }) => `${$color}40`};
  border-left: 4px solid ${({ $color }) => $color};
  border-radius: 8px;
  padding: 6px 7px;
  background: ${({ $color }) => `${$color}0d`};
  color: #101828;
  font: inherit;
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
  &:hover { box-shadow: 0 3px 8px rgba(16, 24, 40, .12); }
  .time { color: ${({ $color }) => $color}; font-size: 9px; font-weight: 850; }
  .vehicle { overflow: hidden; color: #101828; font-size: 10px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
  .route { overflow: hidden; color: #667085; font-size: 9px; text-overflow: ellipsis; white-space: nowrap; }
  .day { color: #667085; font-size: 9px; font-weight: 750; }
`;

const EmptyState = styled.div`
  padding: 10px 18px;
  border-bottom: 1px solid #eaecf0;
  background: #fffcf5;
  color: #93370d;
  font-size: 11px;
  font-weight: 650;
`;

const hourLabel = (hour) => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;

function getDates(booking) {
  if (booking.booking_dates) {
    try {
      const dates = typeof booking.booking_dates === 'string'
        ? JSON.parse(booking.booking_dates)
        : booking.booking_dates;
      if (Array.isArray(dates) && dates.length) return dates;
    } catch {
      // Fall back to the booking's primary date when its date list is malformed.
    }
  }
  const date = booking.booking_date || booking.estimated_departure_time || booking.date || booking.start_date;
  return date ? [date] : [];
}

export default function HearseWeekView({
  bookings = [],
  weekCursor,
  selectedDate,
  todayKey,
  onSelectDay,
  onItemClick,
  getTimeInfo,
  getBookingRoute,
  resolveBranchName,
  getBranchBookingColor,
}) {
  const days = useMemo(() => {
    const start = new Date(weekCursor);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return { date, key: toDateKey(date) };
    });
  }, [weekCursor]);

  const columns = useMemo(() => {
    const byDate = new Map(days.map(({ key }) => [key, { allDay: [], rows: new Map(), count: 0 }]));
    (Array.isArray(bookings) ? bookings : []).forEach((booking) => {
      getDates(booking).forEach((rawDate) => {
        const key = String(rawDate).slice(0, 10);
        const column = byDate.get(key);
        if (!column) return;
        column.count += 1;
        const time = getTimeInfo(booking);
        if (time.allDay) {
          column.allDay.push(booking);
          return;
        }
        const hour = Math.max(6, Math.min(21, Math.floor(time.sm / 60)));
        if (!column.rows.has(hour)) column.rows.set(hour, []);
        column.rows.get(hour).push(booking);
      });
    });
    return days.map(({ date, key }) => ({ date, key, ...byDate.get(key) }));
  }, [bookings, days, getTimeInfo]);

  const allDayBookings = columns.flatMap(({ key, allDay }) =>
    allDay.map((booking) => ({ booking, dateKey: key }))
  );
  const total = columns.reduce((sum, column) => sum + column.count, 0);

  const renderCard = (booking, dateKey, timeLabel) => {
    const route = getBookingRoute(booking);
    const branchName = resolveBranchName(
      booking.branch_id,
      booking.booking_branch_slug || booking.branch_slug || booking.branchSlug || booking.branch,
      booking.branch_name || booking.branchName || booking.hearse_branch_name || booking.branch
    );
    const color = getBranchBookingColor(branchName, booking.status);
    const plate = booking.plate_number || booking.hearse_plate || booking.number_plate || '';
    const vehicle = booking.hearse_name || booking.hearse?.name || booking.vehicle_name || 'Hearse';
    const identity = booking.booking_id || booking.id || `${vehicle}-${dateKey}`;

    return (
      <EventCard
        key={`${identity}-${dateKey}`}
        type="button"
        $color={color}
        onClick={() => onItemClick?.(booking)}
        title={`${vehicle} · ${route.from} to ${route.to}`}
      >
        {timeLabel && <span className="time">{timeLabel}</span>}
        <span className="vehicle">{vehicle}{plate ? ` · ${plate}` : ''}</span>
        <span className="route">{route.from} → {route.to}</span>
        {!timeLabel && <span className="day">{new Date(`${dateKey}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>}
      </EventCard>
    );
  };

  return (
    <Panel aria-label="Hearse bookings week view">
      <PanelIntro>
        <div>
          <div className="eyebrow">WEEK AT A GLANCE</div>
          <div className="title">Hearse schedule by day and pickup time</div>
        </div>
        <span className="count">{total} {total === 1 ? 'booking' : 'bookings'}</span>
      </PanelIntro>
      {total === 0 && <EmptyState>No hearse bookings are scheduled for this week.</EmptyState>}
      <GridScroll>
        <Grid>
          <Corner>Time</Corner>
          {columns.map(({ date, key, count }) => (
            <DayHeader
              key={key}
              type="button"
              $today={key === todayKey}
              $selected={key === String(selectedDate || '').slice(0, 10)}
              onClick={() => onSelectDay(key)}
              aria-label={`Open ${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}`}
            >
              <span className="date">
                <span className="dow">{date.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                <span className="dom">{date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
              </span>
              <span className="count">{count}</span>
            </DayHeader>
          ))}
          {allDayBookings.length > 0 && (
            <>
              <TimeLabel style={{ height: 'auto', paddingTop: 10 }}>All day</TimeLabel>
              <AllDayRow>
                {allDayBookings.map(({ booking, dateKey }) => renderCard(booking, dateKey))}
              </AllDayRow>
            </>
          )}
          {Array.from({ length: 16 }, (_, index) => index + 6).map((hour) => (
            <React.Fragment key={hour}>
              <TimeLabel>{hourLabel(hour)}</TimeLabel>
              {columns.map(({ key, rows }) => (
                <HourCell key={`${key}-${hour}`}>
                  {(rows.get(hour) || []).map((booking) =>
                    renderCard(booking, key, getTimeInfo(booking).fs)
                  )}
                </HourCell>
              ))}
            </React.Fragment>
          ))}
        </Grid>
      </GridScroll>
    </Panel>
  );
}
