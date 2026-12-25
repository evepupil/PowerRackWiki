import type { Metadata } from "next";
import Link from "next/link";

import { Button, Card, CardContent } from "@/components/ui";
import { RootDocument } from "@/views/RootDocument";

export const metadata: Metadata = {
  title: "404 — Page Not Found | PowerRackWiki",
  description: "The requested power rack, attachment, or engineering guide could not be found.",
  robots: { index: false, follow: false },
};

/**
 * 根级 404 页面：确保静态导出 `apps/site/out/404.html` 包含完整顶栏导航、站点样式与快捷引导，
 * 避免退化为 Next.js 裸报错页。
 */
export default function GlobalNotFoundPage() {
  return (
    <RootDocument locale="en">
      <div className="mx-auto max-w-xl py-14">
        <Card className="rounded-2xl py-8 text-center shadow-none">
          <CardContent className="space-y-4 px-6">
            <p className="font-mono text-sm font-semibold text-brand">404</p>
            <h1 className="font-heading text-2xl leading-8 font-bold text-foreground">Page Not Found</h1>
            <p className="text-sm leading-6 text-muted-foreground">
              The requested power rack, attachment, brand page, or engineering guide could not be found.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <Button asChild variant="brand" size="sm" className="rounded-xl">
                <Link href="/">Back to Home</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link href="/racks/">Browse Power Racks</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link href="/attachments/">Browse Attachments</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link href="/compatibility/">Compatibility Matrix</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </RootDocument>
  );
}
