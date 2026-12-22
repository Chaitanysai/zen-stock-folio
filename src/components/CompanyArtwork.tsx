import { useState } from "react";
import { logoUrl, resolveArtwork, type Listing } from "@/lib/artwork";

// Negative cache only. Images stay in the browser HTTP cache under CDN control.
// No polling. A later mount can retry after a cooldown.
const failedUntil = new Map<string,number>();
function available(url?:string) {
  if (!url) return;
  if ((failedUntil.get(url) ?? 0) > Date.now()) return;
  return url;
}

export default function CompanyArtwork({length = 4, ...listing}: Listing & { length?:number }) {
  const [failed,setFailed] = useState<string>();
  const [loaded,setLoaded] = useState<string>();
  const first = resolveArtwork(listing);
  const fallback = first?.startsWith("/artwork/") ? logoUrl(listing) : undefined;
  const src = (first !== failed && available(first)) || (fallback !== failed && available(fallback));
  const initials = listing.ticker.trim().slice(0,length).toUpperCase();
  if (!src || (!src.startsWith("/") && navigator.onLine === false && loaded !== src)) return <>{initials}</>;

  return <span aria-hidden="true" className="relative grid h-full w-full place-items-center">
    {loaded !== src && initials}
    <img key={src} src={src} alt="" loading="lazy" decoding="async" referrerPolicy="strict-origin"
      className="absolute inset-0 h-full w-full object-contain"
      style={{opacity:loaded === src ? 1 : 0}} onLoad={() => setLoaded(src)}
      onError={() => {
        if (failedUntil.size >= 512) failedUntil.delete(failedUntil.keys().next().value!);
        failedUntil.set(src,Date.now()+300_000);
        setFailed(src);
      }} />
  </span>;
}
