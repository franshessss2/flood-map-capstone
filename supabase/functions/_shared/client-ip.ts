import { isIP } from "node:net";
import { HttpError } from "./http.ts";

const clientIpHeader = "cf-connecting-ip";

export function clientIp(request: Request): string {
  // Cloudflare documents a single address. A forwarded list has no trusted hop here.
  const address = request.headers.get(clientIpHeader)?.trim() ?? "";
  const family = address.includes("%") ? 0 : isIP(address);
  if (!family) {
    throw new HttpError(
      400,
      "invalid_client_ip",
      "The reporting gateway could not identify this connection.",
    );
  }
  return family === 6 ? new URL(`http://[${address}]`).hostname.slice(1, -1) : address;
}
