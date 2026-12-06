'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, ChevronDown } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseLocalValue(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(value || ''));
  if (!match) {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      hour24: now.getHours(),
      minute: now.getMinutes(),
    };
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]) - 1,
    day: Number(match[3]),
    hour24: Number(match[4]),
    minute: Number(match[5]),
  };
}

function formatLocalValue({ year, month, day, hour24, minute }) {
  const pad = n => String(n).padStart(2, '0');
  return `${year}-${pad(month + 1)}-${pad(day)}T${pad(hour24)}:${pad(minute)}`;
}

function formatDisplay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(value || ''));
  if (!match) return 'Select date & time';
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5])
  );
  if (!Number.isFinite(+date)) return 'Select date & time';
  const datePart = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).toUpperCase();
  return { datePart, timePart };
}

function buildCalendarCells(viewYear, viewMonth) {
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
  const cells = [];

  for (let i = firstDayOfMonth - 1; i >= 0; i -= 1) {
    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    cells.push({
      year: prevYear,
      month: prevMonth,
      day: daysInPrevMonth - i,
      outside: true,
    });
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({ year: viewYear, month: viewMonth, day: d, outside: false });
  }

  const remainder = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= remainder; d += 1) {
    const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    cells.push({ year: nextYear, month: nextMonth, day: d, outside: true });
  }

  return cells;
}

export default function CampaignDateTimePicker({
  label,
  value,
  onChange,
  align = 'left',
  presetRole = 'start',
}) {
  const [open, setOpen] = useState(false);
  const parsed = useMemo(() => parseLocalValue(value), [value]);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const rootRef = useRef(null);

  useEffect(() => {
    if (open) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [open, parsed.year, parsed.month]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = event => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = event => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const cells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);
  const display = useMemo(() => formatDisplay(value), [value]);

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const selectedKey = `${parsed.year}-${parsed.month}-${parsed.day}`;

  const isPm = parsed.hour24 >= 12;
  const hour12 = parsed.hour24 % 12 === 0 ? 12 : parsed.hour24 % 12;

  const updateParts = next => {
    onChange(formatLocalValue({ ...parsed, ...next }));
  };

  const handleHour12Change = nextHour12 => {
    const h = Number(nextHour12);
    const hour24 = isPm ? (h === 12 ? 12 : h + 12) : (h === 12 ? 0 : h);
    updateParts({ hour24 });
  };

  const handleMeridiemChange = targetPm => {
    if (targetPm === isPm) return;
    const hour24 = targetPm
      ? (parsed.hour24 < 12 ? parsed.hour24 + 12 : parsed.hour24)
      : (parsed.hour24 >= 12 ? parsed.hour24 - 12 : parsed.hour24);
    updateParts({ hour24 });
  };

  const shiftMonth = delta => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const setNow = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onChange(
      formatLocalValue({
        year: now.getFullYear(),
        month: now.getMonth(),
        day: now.getDate(),
        hour24: now.getHours(),
        minute: now.getMinutes(),
      })
    );
  };

  return (
    <div ref={rootRef} className={`campaign-dtp ${open ? 'is-open' : ''}`}>
      <span className="campaign-dtp-label">{label}</span>
      <button
        type="button"
        className="campaign-dtp-trigger"
        aria-expanded={open}
        aria-label={`${label}: ${typeof display === 'string' ? display : `${display.datePart} ${display.timePart}`}`}
        onClick={() => setOpen(v => !v)}
      >
        <span className="campaign-dtp-trigger-main">
          <Calendar size={14} className="campaign-dtp-icon" />
          {typeof display === 'string' ? (
            <span>{display}</span>
          ) : (
            <span className="campaign-dtp-value-parts">
              <strong>{display.datePart}</strong>
              <span className="campaign-dtp-time-chip">
                <Clock size={11} /> {display.timePart}
              </span>
            </span>
          )}
        </span>
        <ChevronDown size={14} className="campaign-dtp-chevron" />
      </button>

      {open && (
        <div
          className={`campaign-dtp-popover ${align === 'right' ? 'align-right' : ''}`}
          role="dialog"
          aria-label={`Choose ${label}`}
        >
          <div className="campaign-dtp-cal-head">
            <button
              type="button"
              className="campaign-dtp-nav-btn"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft size={15} />
            </button>
            <strong>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </strong>
            <button
              type="button"
              className="campaign-dtp-nav-btn"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="campaign-dtp-weekdays" aria-hidden="true">
            {WEEKDAYS.map(wd => (
              <span key={wd}>{wd}</span>
            ))}
          </div>

          <div className="campaign-dtp-days">
            {cells.map(cell => {
              const cellKey = `${cell.year}-${cell.month}-${cell.day}`;
              const isSelected = cellKey === selectedKey;
              const isToday = cellKey === todayKey;
              return (
                <button
                  key={cellKey}
                  type="button"
                  className={`campaign-dtp-day ${cell.outside ? 'is-outside' : ''} ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
                  onClick={() => {
                    updateParts({ year: cell.year, month: cell.month, day: cell.day });
                    setViewYear(cell.year);
                    setViewMonth(cell.month);
                  }}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="campaign-dtp-time-section">
            <span className="campaign-dtp-time-title">
              <Clock size={12} /> Time
            </span>
            <div className="campaign-dtp-time-controls">
              <select
                aria-label={`${label} hour`}
                value={hour12}
                onChange={e => handleHour12Change(e.target.value)}
              >
                {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(h => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}
                  </option>
                ))}
              </select>
              <span className="campaign-dtp-colon">:</span>
              <select
                aria-label={`${label} minute`}
                value={parsed.minute}
                onChange={e => updateParts({ minute: Number(e.target.value) })}
              >
                {Array.from({ length: 60 }, (_, m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
              <div className="campaign-dtp-ampm" role="group" aria-label={`${label} AM or PM`}>
                <button
                  type="button"
                  className={!isPm ? 'is-active' : ''}
                  onClick={() => handleMeridiemChange(false)}
                >
                  AM
                </button>
                <button
                  type="button"
                  className={isPm ? 'is-active' : ''}
                  onClick={() => handleMeridiemChange(true)}
                >
                  PM
                </button>
              </div>
            </div>
          </div>

          <div className="campaign-dtp-footer">
            <div className="campaign-dtp-presets">
              <button type="button" onClick={setNow}>
                Now
              </button>
              <button
                type="button"
                onClick={() =>
                  updateParts(
                    presetRole === 'end'
                      ? { hour24: 23, minute: 59 }
                      : { hour24: 0, minute: 0 }
                  )
                }
              >
                {presetRole === 'end' ? '11:59 PM' : '12:00 AM'}
              </button>
            </div>
            <button type="button" className="campaign-dtp-done" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
