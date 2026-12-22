import CompanyArtwork from "./CompanyArtwork";
import { resolveArtwork, type Listing } from "@/lib/artwork";

export default function IssuerIcon(props:Listing) {
  return resolveArtwork(props) ? <span aria-hidden="true" className="inline-grid h-6 w-6 mr-1 align-middle bg-white rounded p-0.5">
    <CompanyArtwork {...props} length={1} />
  </span> : null;
}
