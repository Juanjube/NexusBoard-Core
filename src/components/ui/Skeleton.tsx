import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`animate-pulse rounded-lg bg-surface-container-high/80 ${className}`}
    aria-hidden="true"
  />
);

export const CardSkeleton: React.FC = () => (
  <div className="rounded-xl bg-surface-container-low border border-outline-variant/25 p-4 space-y-3">
    <div className="flex items-center justify-between gap-3">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-5 w-14 rounded-md" />
    </div>
    <Skeleton className="h-5 w-3/4" />
    <Skeleton className="h-3.5 w-full" />
    <div className="flex items-center justify-between pt-2">
      <Skeleton className="h-6 w-20" />
      <Skeleton className="h-7 w-7 rounded-full" />
    </div>
  </div>
);

export const MessageSkeleton: React.FC = () => (
  <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-4 space-y-2.5 max-w-lg">
    <div className="flex items-center gap-2">
      <Skeleton className="w-6 h-6 rounded-lg" />
      <Skeleton className="h-3.5 w-32" />
    </div>
    <Skeleton className="h-3.5 w-full" />
    <Skeleton className="h-3.5 w-5/6" />
    <Skeleton className="h-3.5 w-2/3" />
  </div>
);

export const ScreenSkeleton: React.FC = () => (
  <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-10 w-28" />
        <Skeleton className="h-10 w-32" />
      </div>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <CardSkeleton />
      <CardSkeleton />
      <CardSkeleton />
      <CardSkeleton />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2">
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  </div>
);
