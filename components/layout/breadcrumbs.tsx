import Link from "next/link";
import { Fragment } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { JsonLd } from "@/components/seo/json-ld";
import { getI18n } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/site";

export type Crumb = { name: string; href?: string };

export async function Breadcrumbs({ items }: { items: Crumb[] }) {
  const { m } = await getI18n();
  const all: Crumb[] = [{ name: m.common.home, href: "/" }, ...items];
  return (
    <>
      <Breadcrumb>
        <BreadcrumbList>
          {all.map((c, i) => (
            <Fragment key={i}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {c.href && i < all.length - 1 ? (
                  <BreadcrumbLink render={<Link href={c.href} />}>{c.name}</BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>{c.name}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: all.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.name,
            ...(c.href ? { item: `${SITE_URL}${c.href}` } : {}),
          })),
        }}
      />
    </>
  );
}
