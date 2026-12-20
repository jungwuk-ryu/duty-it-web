import Link from "next/link";
export default function NotFound() {
  return <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center"><h1 className="text-2xl font-bold">행사 유형을 찾을 수 없어요</h1><p className="text-muted-foreground">없어졌거나 주소가 바뀐 유형입니다.</p><Link href="/events" className="font-bold text-brand underline">행사 둘러보기</Link></div>;
}
