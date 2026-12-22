/** A flame with something small inside, like a number. */
export function Flame({ children }: { children: React.ReactNode }) {
  return (
    <span className="flame">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12.6 0.8c0.5 3.6 7.6 6.6 7.6 13.8a8.2 8.2 0 0 1-16.4 0c0-3.300 1.600-5.600 3.500-7.400 0.200 1.700 0.900 2.700 2 3.300C8.900 6.800 10.300 3.200 12.600 0.800z" />
      </svg>
      <span>{children}</span>
    </span>
  )
}
