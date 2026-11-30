export default function AgButton({
  children,
  disabled = false,
}: {
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="m-1 w-full rounded-xl bg-primary px-4 py-3 text-sm text-white transition hover:bg-darker-primary active:bg-lighter-primary disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </button>
  );
}
