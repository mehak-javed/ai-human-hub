import Image from "next/image";

/** The robot mark and our name. `withName={false}` shows the mark alone. */
export function Logo({ className = "", withName = true }: { className?: string; withName?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-lg font-bold tracking-tight ${className}`}>
      <Image src="/brand/mark.png" alt="" width={44} height={44} priority className="h-11 w-11 shrink-0 drop-shadow-md" />
      {withName && <span className="whitespace-nowrap">AI Human Hub</span>}
    </span>
  );
}
