import React from 'react';

export function PageFallback() {
  return <p className="px-4 py-6 text-base">Loading...</p>;
}

export function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 py-10 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide">Daily English Test</p>
      <h1 className="mt-3 text-4xl font-bold">Page not found</h1>
      <p className="mt-3 text-base">That address is not a page on Daily English Test.</p>
      <a href="/" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-5 text-base font-bold text-white">Back to home</a>
    </main>
  );
}
