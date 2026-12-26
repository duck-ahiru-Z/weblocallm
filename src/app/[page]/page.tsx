import { routes } from "../../routes";
import Screen from "../../screen";
export function generateStaticParams() {
  return Object.keys(routes)
    .filter(Boolean)
    .map((page) => ({ page }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  return <Screen page={(await params).page} />;
}
