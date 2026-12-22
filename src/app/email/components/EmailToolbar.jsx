
'use client';

import {
    Search,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    X,
    SlidersHorizontal,
} from 'lucide-react';

export default function EmailToolbar({
    search = '',
    onSearchChange,
    onRefresh,
    refreshing = false,
    total = 0,
    currentPage = 1,
    hasNextPage = false,
    onPreviousPage,
    onNextPage,
    loading = false,
}) {
    return (
        <div className="bg-app border-app flex flex-col gap-3 border-b p-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">

            {/* Search */}
            <div className="relative w-full sm:max-w-md">

                <Search
                    size={17}
                    className="text-muted absolute left-3 top-1/2 -translate-y-1/2"
                />

                <input
                    type="text"
                    value={search}
                    onChange={(event) =>
                        onSearchChange?.(event.target.value)
                    }
                    placeholder="Search emails..."
                    className="bg-card border-app text-app placeholder:text-muted focus:border-primary w-full rounded-lg border py-2.5 pl-10 pr-10 text-sm outline-none transition-colors"
                />

                {search && (
                    <button
                        type="button"
                        onClick={() => onSearchChange?.('')}
                        className="text-muted hover:text-app absolute right-3 top-1/2 -translate-y-1/2"
                        title="Clear search"
                    >
                        <X size={16} />
                    </button>
                )}
            </div>

            {/* Controls */}
            <div className="flex items-center justify-between gap-3 sm:justify-end">

                <span className="text-muted whitespace-nowrap text-xs">
                    {loading
                        ? 'Loading emails...'
                        : `${total.toLocaleString('en-IN')} emails`}
                </span>

                <button
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshing || loading}
                    className="hover-app text-muted rounded-lg p-2 disabled:opacity-50"
                    title="Refresh emails"
                >
                    <RefreshCw
                        size={17}
                        className={refreshing ? 'animate-spin' : ''}
                    />
                </button>

                <div className="border-app flex items-center gap-1 border-l pl-3">

                    <span className="text-muted mr-1 text-xs">
                        Page {currentPage}
                    </span>

                    <button
                        type="button"
                        onClick={onPreviousPage}
                        disabled={currentPage <= 1 || loading}
                        className="hover-app text-muted rounded-lg p-2 disabled:cursor-not-allowed disabled:opacity-30"
                        title="Previous page"
                    >
                        <ChevronLeft size={18} />
                    </button>

                    <button
                        type="button"
                        onClick={onNextPage}
                        disabled={!hasNextPage || loading}
                        className="hover-app text-muted rounded-lg p-2 disabled:cursor-not-allowed disabled:opacity-30"
                        title="Next page"
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
}
