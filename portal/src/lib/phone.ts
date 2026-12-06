/**
 * Phone numbers and CNICs, formatted as people type and stored the same way.
 * Shared by the browser inputs and the server actions, so both agree on one format.
 */

export type Country = { iso: string; name: string; code: string; groups: number[] };

/** Dial codes with how each country groups its numbers. The longest matching code wins. */
export const COUNTRIES: Country[] = [
  { iso: "PK", name: "Pakistan", code: "92", groups: [3, 7] },
  { iso: "AE", name: "United Arab Emirates", code: "971", groups: [2, 3, 4] },
  { iso: "SA", name: "Saudi Arabia", code: "966", groups: [2, 3, 4] },
  { iso: "QA", name: "Qatar", code: "974", groups: [4, 4] },
  { iso: "OM", name: "Oman", code: "968", groups: [4, 4] },
  { iso: "KW", name: "Kuwait", code: "965", groups: [4, 4] },
  { iso: "BH", name: "Bahrain", code: "973", groups: [4, 4] },
  { iso: "JO", name: "Jordan", code: "962", groups: [1, 4, 4] },
  { iso: "LB", name: "Lebanon", code: "961", groups: [2, 3, 3] },
  { iso: "IQ", name: "Iraq", code: "964", groups: [3, 3, 4] },
  { iso: "IR", name: "Iran", code: "98", groups: [3, 3, 4] },
  { iso: "AF", name: "Afghanistan", code: "93", groups: [2, 3, 4] },
  { iso: "TR", name: "Turkey", code: "90", groups: [3, 3, 4] },
  { iso: "EG", name: "Egypt", code: "20", groups: [3, 3, 4] },
  { iso: "IN", name: "India", code: "91", groups: [5, 5] },
  { iso: "BD", name: "Bangladesh", code: "880", groups: [4, 6] },
  { iso: "LK", name: "Sri Lanka", code: "94", groups: [2, 3, 4] },
  { iso: "NP", name: "Nepal", code: "977", groups: [3, 7] },
  { iso: "CN", name: "China", code: "86", groups: [3, 4, 4] },
  { iso: "HK", name: "Hong Kong", code: "852", groups: [4, 4] },
  { iso: "JP", name: "Japan", code: "81", groups: [2, 4, 4] },
  { iso: "KR", name: "South Korea", code: "82", groups: [2, 4, 4] },
  { iso: "MY", name: "Malaysia", code: "60", groups: [2, 4, 4] },
  { iso: "SG", name: "Singapore", code: "65", groups: [4, 4] },
  { iso: "ID", name: "Indonesia", code: "62", groups: [3, 4, 4] },
  { iso: "TH", name: "Thailand", code: "66", groups: [2, 3, 4] },
  { iso: "PH", name: "Philippines", code: "63", groups: [3, 3, 4] },
  { iso: "VN", name: "Vietnam", code: "84", groups: [3, 3, 4] },
  { iso: "AU", name: "Australia", code: "61", groups: [3, 3, 3] },
  { iso: "NZ", name: "New Zealand", code: "64", groups: [2, 3, 4] },
  { iso: "GB", name: "United Kingdom", code: "44", groups: [4, 6] },
  { iso: "IE", name: "Ireland", code: "353", groups: [2, 3, 4] },
  { iso: "DE", name: "Germany", code: "49", groups: [3, 4, 4] },
  { iso: "FR", name: "France", code: "33", groups: [1, 2, 2, 2, 2] },
  { iso: "NL", name: "Netherlands", code: "31", groups: [1, 4, 4] },
  { iso: "BE", name: "Belgium", code: "32", groups: [3, 2, 2, 2] },
  { iso: "IT", name: "Italy", code: "39", groups: [3, 3, 4] },
  { iso: "ES", name: "Spain", code: "34", groups: [3, 3, 3] },
  { iso: "PT", name: "Portugal", code: "351", groups: [3, 3, 3] },
  { iso: "CH", name: "Switzerland", code: "41", groups: [2, 3, 2, 2] },
  { iso: "AT", name: "Austria", code: "43", groups: [3, 3, 4] },
  { iso: "SE", name: "Sweden", code: "46", groups: [2, 3, 2, 2] },
  { iso: "NO", name: "Norway", code: "47", groups: [3, 2, 3] },
  { iso: "DK", name: "Denmark", code: "45", groups: [2, 2, 2, 2] },
  { iso: "FI", name: "Finland", code: "358", groups: [2, 3, 4] },
  { iso: "PL", name: "Poland", code: "48", groups: [3, 3, 3] },
  { iso: "GR", name: "Greece", code: "30", groups: [3, 3, 4] },
  { iso: "RU", name: "Russia", code: "7", groups: [3, 3, 2, 2] },
  { iso: "ZA", name: "South Africa", code: "27", groups: [2, 3, 4] },
  { iso: "NG", name: "Nigeria", code: "234", groups: [3, 3, 4] },
  { iso: "KE", name: "Kenya", code: "254", groups: [3, 6] },
  { iso: "BR", name: "Brazil", code: "55", groups: [2, 5, 4] },
  { iso: "MX", name: "Mexico", code: "52", groups: [2, 4, 4] },
  { iso: "AR", name: "Argentina", code: "54", groups: [2, 4, 4] },
  { iso: "US", name: "United States or Canada", code: "1", groups: [3, 3, 4] },
];

const BY_ISO = new Map(COUNTRIES.map((c) => [c.iso, c]));
const PAKISTAN = BY_ISO.get("PK")!;

/** Time zones that tell us where someone probably is, for numbers typed without a country code. */
const ZONE_COUNTRY: [RegExp, string][] = [
  [/Karachi/, "PK"],
  [/Dubai/, "AE"],
  [/Riyadh/, "SA"],
  [/Qatar/, "QA"],
  [/Muscat/, "OM"],
  [/Kuwait/, "KW"],
  [/Bahrain/, "BH"],
  [/London|Belfast/, "GB"],
  [/Dublin/, "IE"],
  [/Berlin/, "DE"],
  [/Paris/, "FR"],
  [/Kolkata|Calcutta/, "IN"],
  [/Dhaka/, "BD"],
  [/Kabul/, "AF"],
  [/Tehran/, "IR"],
  [/Istanbul/, "TR"],
  [/Kuala_Lumpur/, "MY"],
  [/Singapore/, "SG"],
  [/Shanghai/, "CN"],
  [/Tokyo/, "JP"],
  [/Australia\//, "AU"],
  [/Auckland/, "NZ"],
  [/America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Toronto|Vancouver|Edmonton|Winnipeg|Halifax)/, "US"],
];

/** The country to assume for a local number, from the browser's time zone. Pakistan otherwise. */
export function countryFromTimeZone(zone: string | undefined): Country {
  const iso = zone ? ZONE_COUNTRY.find(([re]) => re.test(zone))?.[1] : undefined;
  return (iso && BY_ISO.get(iso)) || PAKISTAN;
}

/** The country whose dial code starts these digits (longest match), if any. */
export function detectCountry(digits: string): Country | null {
  let best: Country | null = null;
  for (const c of COUNTRIES) if (digits.startsWith(c.code) && (!best || c.code.length > best.code.length)) best = c;
  return best;
}

function group(national: string, groups: number[]) {
  const parts: string[] = [];
  let i = 0;
  for (const size of groups) {
    if (i >= national.length) break;
    parts.push(national.slice(i, i + size));
    i += size;
  }
  if (i < national.length) parts[parts.length - 1] += national.slice(i);
  return parts.join(" ");
}

/**
 * "+923005397347", "0300-5397347", "00 92 300 5397347" or "3005397347" all become
 * "+92 300 5397347". A number with no country code takes `fallback` (Pakistan unless the
 * browser says otherwise); a leading 0 is the local trunk prefix and is dropped.
 */
export function formatPhone(raw: string, fallback: Country = PAKISTAN): { value: string; country: Country | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: "", country: null };
  let digits = trimmed.replace(/\D/g, "");
  let international = trimmed.startsWith("+");
  if (!international && digits.startsWith("00")) {
    digits = digits.slice(2);
    international = true;
  }
  if (!international) {
    if (!digits) return { value: "", country: null };
    digits = fallback.code + digits.replace(/^0/, "");
  }
  digits = digits.slice(0, 15);
  const country = detectCountry(digits);
  if (!country) return { value: `+${digits}`, country: null };
  const national = digits.slice(country.code.length);
  return { value: national ? `+${country.code} ${group(national, country.groups)}` : `+${country.code}`, country };
}

/** What gets stored: the formatted number, or null when it can't be a phone number. */
export function cleanPhone(raw: string) {
  const { value } = formatPhone(raw);
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 ? value : null;
}

/** "1234512345671" or "12345 1234567 1" becomes "12345-1234567-1" as it is typed. */
export function formatCnic(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, 13);
  return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join("-");
}

export const CNIC_RE = /^\d{5}-\d{7}-\d$/;
