/** DET mark for the required first-sign-in steps, which sit outside the app shell. */
export function OnboardingBrand() {
  return (
    <header className="mb-6 flex flex-col items-center text-center">
      <img
        src="/logo-det-512.webp"
        alt="Daily English Test"
        width={512}
        height={512}
        decoding="async"
        className="h-20 w-20"
      />
      <p className="mt-2 text-lg font-fun leading-tight tracking-wide">
        <span className="text-blue-800 dark:text-blue-300">Daily </span>
        <span className="text-red-700 dark:text-red-400">English Test</span>
      </p>
    </header>
  );
}
