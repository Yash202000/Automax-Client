import { Suspense, type ComponentProps } from "react";
import { lazyWithRetry } from "../../utils/lazyWithRetry";
import type { LocationPicker as LocationPickerImpl } from "./LocationPicker";

// LocationPicker pulls in leaflet + Google Maps. Components that are part of
// the app shell (e.g. the create modals rendered by layouts) use this wrapper
// so those libraries load only when the picker is actually shown.
const LocationPickerLazy = lazyWithRetry(() =>
  import("./LocationPicker").then((m) => ({ default: m.LocationPicker })),
);

export function LazyLocationPicker(
  props: ComponentProps<typeof LocationPickerImpl>,
) {
  return (
    <Suspense
      fallback={
        <div className="h-64 w-full animate-pulse rounded-lg bg-muted" />
      }
    >
      <LocationPickerLazy {...props} />
    </Suspense>
  );
}
