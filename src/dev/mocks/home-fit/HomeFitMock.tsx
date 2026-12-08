import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { PHONE_SIZES } from "../../phoneSizes";
import { DesktopFrame } from "./Desktop";

interface HomeFitMockProps {
  variant: string;
  name: string;
  phone: ReactNode;
}

export function HomeFitMock({ variant, name, phone }: HomeFitMockProps) {
  const [search] = useSearchParams();
  if (search.has("bare")) return phone;
  const size = PHONE_SIZES.android;
  return (
    <div className="h-full min-h-0 overflow-auto bg-sidebar">
      <div className="flex w-max flex-col gap-6 p-4">
        <section className="flex flex-col gap-1.5">
          <h2 className="text-meta text-muted">
            Phone, {size.width} by {size.height}: {name}
          </h2>
          <iframe
            title={`Home, ${name}, on a phone`}
            src={`/dev/mocks/home-fit/${variant}?bare`}
            style={{ width: size.width, height: size.height }}
            className="flex-none rounded-xl border border-line bg-bg"
          />
        </section>
        <section className="flex flex-col gap-1.5">
          <h2 className="text-meta text-muted">Desktop, 1440 by 900, the same in every variant</h2>
          <div className="w-fit overflow-hidden rounded-xl border border-line">
            <DesktopFrame />
          </div>
        </section>
      </div>
    </div>
  );
}
