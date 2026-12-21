
'use client';

import { useEffect, useMemo, useRef } from 'react';

import {
    DateRangePicker,
    createStaticRanges,
    defaultStaticRanges,
} from 'react-date-range';

import {
    format,
    startOfDay,
    endOfDay,
    subDays,
} from 'date-fns';

import {
    CalendarDays,
    ChevronDown,
} from 'lucide-react';

import 'react-date-range/dist/styles.css';
import 'react-date-range/dist/theme/default.css';

export default function MyDateRangePicker({
    value,
    onChange,
    open,
    setOpen,
}) {
    const wrapperRef = useRef(null);

    const today = new Date();

    const allSentinel = new Date(1970, 0, 1);

    const customRanges = useMemo(
        () =>
            createStaticRanges([
                {
                    label: 'All',
                    range: () => ({
                        startDate: allSentinel,
                        endDate: endOfDay(new Date()),
                    }),
                    isSelected: () => value?.all === true,
                },
                ...defaultStaticRanges,
                {
                    label: '30 days up to today',
                    range: () => ({
                        startDate: startOfDay(subDays(new Date(), 29)),
                        endDate: endOfDay(new Date()),
                    }),
                },
                {
                    label: 'Days starting today',
                    range: () => ({
                        startDate: startOfDay(new Date()),
                        endDate: endOfDay(new Date()),
                    }),
                },
            ]),
        [value?.all]
    );

    // Close picker when clicking outside
    useEffect(() => {
        function handleClickOutside(event) {
            if (
                wrapperRef.current &&
                !wrapperRef.current.contains(event.target)
            ) {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [setOpen]);

    // Close on Escape
    useEffect(() => {
        function handleEscape(event) {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        }

        document.addEventListener('keydown', handleEscape);

        return () => {
            document.removeEventListener('keydown', handleEscape);
        };
    }, [setOpen]);

    const handleChange = (item) => {
        const selection = item.selection;

        if (
            selection.startDate &&
            selection.startDate.getFullYear() === 1970
        ) {
            onChange({
                startDate: null,
                endDate: null,
                all: true,
            });

            setOpen(false);
            return;
        }

        onChange({
            startDate: selection.startDate,
            endDate: selection.endDate,
            all: false,
        });

        if (selection.startDate && selection.endDate) {
            setOpen(false);
        }
    };

    const displayValue = value?.all
        ? 'All'
        : value?.startDate && value?.endDate
            ? `${format(value.startDate, 'dd MMM yyyy')} - ${format(
                value.endDate,
                'dd MMM yyyy'
            )}`
            : 'Select date range';

    return (
        <>
            <div
                ref={wrapperRef}
                className="dashboard-date-picker relative z-30 w-full sm:w-auto"
            >
                {/* DATE RANGE BUTTON */}

                <button
                    type="button"
                    onClick={() => setOpen((prev) => !prev)}
                    className={`
                        flex w-full min-w-0 items-center gap-2
                        rounded-xl border border-app
                        bg-app px-3 py-2.5
                        text-left text-xs font-medium text-app
                        shadow-sm transition
                        hover-app
                        sm:min-w-[230px] sm:text-sm
                        ${open ? 'ring-2 ring-blue-500/20' : ''}
                    `}
                >
                    <CalendarDays
                        size={16}
                        className="shrink-0 text-blue-500"
                    />

                    <span className="min-w-0 flex-1 truncate">
                        {displayValue}
                    </span>

                    <ChevronDown
                        size={15}
                        className={`shrink-0 text-muted transition ${open ? 'rotate-180' : ''
                            }`}
                    />
                </button>

                {/* CALENDAR DROPDOWN */}

                {open && (
                    <div
                        className="
                            dashboard-date-calendar
                            absolute right-0 top-full z-[100]
                            mt-2 overflow-hidden
                            rounded-xl border border-app
                            bg-app shadow-2xl
                        "
                    >
                        <DateRangePicker
                            ranges={[
                                {
                                    startDate:
                                        value?.startDate || startOfDay(today),

                                    endDate:
                                        value?.endDate || endOfDay(today),

                                    key: 'selection',
                                },
                            ]}
                            onChange={handleChange}
                            months={2}
                            direction="horizontal"
                            moveRangeOnFirstSelection={false}
                            maxDate={today}
                            staticRanges={customRanges}
                            inputRanges={[]}
                            showDateDisplay={true}
                            showMonthAndYearPickers={true}
                        />
                    </div>
                )}
            </div>

            {/* CALENDAR THEME STYLES */}

          
        </>
    );
}
