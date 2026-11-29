import Link from "next/link";
import { ChevronLeft } from "lucide-react";

type PageHeaderProps = {
  title: string;
  backHref?: string;
};

export default function PageHeader({
  title,
  backHref = "/me",
}: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between bg-[linear-gradient(180deg,#D9F5A6_0%,#FFFFFF_100%)] px-4">
      <Link
        href={backHref}
        aria-label="返回"
        className="flex h-9 w-9 items-center justify-center text-[#1F2937]"
      >
        <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
      </Link>
      <h1 className="text-[18px] font-semibold text-[#1F2937]">{title}</h1>
      <span className="h-9 w-9" aria-hidden="true" />
    </header>
  );
}
