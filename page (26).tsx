import { notFound } from "next/navigation";
import { setting } from "@/lib/catalog";
export default async function Policy({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const titles: Record<string, string> = {
    contact: "Let’s talk tech.",
    shipping: "Good things, delivered.",
    returns: "Shop with confidence.",
  };
  if (!titles[key]) notFound();
  return (
    <div className="wrap section policy">
      <p className="eyebrow blue">HERE TO HELP</p>
      <h1 className="page-title">{titles[key]}</h1>
      <p>
        {await setting(
          key,
          "Store information is being prepared. Please contact the store before placing an order.",
        )}
      </p>
    </div>
  );
}
