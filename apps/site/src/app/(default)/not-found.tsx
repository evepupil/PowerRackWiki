import Link from "next/link";

import { Button, Card, CardContent } from "@/components/ui";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-12">
      <Card className="py-8 text-center">
        <CardContent className="space-y-4 px-6">
          <p className="font-mono text-sm font-semibold text-brand">404</p>
          <h1 className="text-2xl font-bold text-foreground">Page Not Found</h1>
          <p className="text-sm text-muted-foreground">
            The requested rack, attachment, or engineering guide could not be found.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button asChild variant="brand" size="sm">
              <Link href="/">Back to Home</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/racks/">Browse Power Racks</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
