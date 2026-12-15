import { AGREEMENTS } from "./fta";

/**
 * Starting content for the compliance checklist (editable afterwards in /admin). General guidance for
 * Indian agri exporters, checked against the issuing bodies' sites in Dec 2026. It is not legal advice:
 * the page tells readers to confirm with the authority, and rules change (export bans, new FTAs).
 *
 * hsPrefix "" = every product. country null = every destination.
 */
export type ComplianceSeed = {
  hsPrefix: string; countryIso3: string | null; docName: string; authority: string; link: string | null; notes: string; sortOrder: number;
};

const DGFT = "https://www.dgft.gov.in";
const APEDA = "https://apeda.gov.in";

/** Food products (FSSAI licence, US FDA rules). Excludes oilcake (feed), tobacco and cotton. */
const FOOD = ["02", "03", "04", "07", "08", "09", "10", "11", "12", "1302", "15", "17", "20", "21"];
/** Plant products that importing countries usually want a phytosanitary certificate for. */
const PLANT = ["07", "08", "09", "10", "12", "2401", "5201"];
/** APEDA-scheduled products among the tracked codes (fruit, vegetables, cereals, meat, honey, processed fruit, groundnuts…). */
const APEDA_PRODUCTS = ["0202", "0407", "0409", "07", "0802", "0803", "0804", "0805", "0806", "0807", "0810", "10", "1101", "1202", "2007", "2008"];

const every = (prefixes: string[], row: Omit<ComplianceSeed, "hsPrefix">): ComplianceSeed[] => prefixes.map((hsPrefix) => ({ ...row, hsPrefix }));

export const COMPLIANCE_SEED: ComplianceSeed[] = [
  // ── Every shipment ──────────────────────────────────────────────────────────
  { hsPrefix: "", countryIso3: null, sortOrder: 10, docName: "Importer Exporter Code (IEC)", authority: "DGFT", link: DGFT,
    notes: "Needed for every export. Apply online on the DGFT portal; it is linked to your PAN and must be updated once a year." },
  { hsPrefix: "", countryIso3: null, sortOrder: 15, docName: "Check the export policy (ITC-HS Schedule 2)", authority: "DGFT", link: DGFT,
    notes: "Some farm products are restricted, need a quota or minimum export price, or are banned for a time (rice, wheat, sugar and onion have all been). Check the current policy for your 8-digit code before you sign a contract." },
  { hsPrefix: "", countryIso3: null, sortOrder: 20, docName: "Registration-cum-Membership Certificate (RCMC)", authority: "Export promotion council or commodity board for your product (applied for on the DGFT portal)", link: DGFT,
    notes: "Needed to claim export benefits. Which council issues it depends on the product; where we know it, it is listed below." },
  { hsPrefix: "", countryIso3: null, sortOrder: 60, docName: "Certificate of origin (non-preferential)", authority: "Authorised chambers of commerce / DGFT certificate of origin module", link: DGFT,
    notes: "Many buyers and banks ask for it even when no duty concession applies." },
  { hsPrefix: "", countryIso3: null, sortOrder: 70, docName: "Commercial invoice and packing list", authority: "You (the exporter)", link: null,
    notes: "Must match the shipping bill: HS code, quantity, unit, value and Incoterm." },
  { hsPrefix: "", countryIso3: null, sortOrder: 72, docName: "Bill of lading or air waybill", authority: "Shipping line, airline or freight forwarder", link: null,
    notes: "Issued when the goods are loaded; usually needed by the buyer's bank under a letter of credit." },
  { hsPrefix: "", countryIso3: null, sortOrder: 75, docName: "Shipping bill", authority: "Indian Customs (ICEGATE)", link: "https://www.icegate.gov.in",
    notes: "Filed electronically by you or your customs broker before the goods are cleared for export." },
  { hsPrefix: "", countryIso3: null, sortOrder: 76, docName: "AD code registration at the port", authority: "Indian Customs (ICEGATE) with your bank", link: "https://www.icegate.gov.in",
    notes: "Your bank's Authorised Dealer code must be registered at each port you ship from, so export proceeds can be tracked." },
  { hsPrefix: "", countryIso3: null, sortOrder: 77, docName: "GST Letter of Undertaking (LUT)", authority: "GST portal", link: "https://www.gst.gov.in",
    notes: "Lets you export without paying IGST up front. File it once each financial year." },

  // ── Product registrations ───────────────────────────────────────────────────
  ...every(APEDA_PRODUCTS, { countryIso3: null, sortOrder: 30, docName: "RCMC from APEDA", authority: "APEDA", link: APEDA,
    notes: "APEDA registers exporters of fruit, vegetables, cereals, meat, honey, groundnuts and processed fruit products." }),
  { hsPrefix: "1006", countryIso3: null, sortOrder: 31, docName: "Registration of basmati export contracts (RCAC)", authority: "APEDA", link: APEDA,
    notes: "Basmati rice only: each export contract must be registered with APEDA before shipment." },
  { hsPrefix: "0202", countryIso3: null, sortOrder: 31, docName: "APEDA-registered abattoir and meat processing plant", authority: "APEDA", link: APEDA,
    notes: "Buffalo meat may only be exported from plants registered with APEDA." },
  ...every(["0904", "0908", "0909", "0910"], { countryIso3: null, sortOrder: 30, docName: "Certificate of Registration as Exporter of Spices (CRES)", authority: "Spices Board India", link: "https://www.indianspices.com",
    notes: "Needed by every spice exporter. Some destinations also need Spices Board quality checks (e.g. for aflatoxin and pesticide residues)." }),
  { hsPrefix: "0902", countryIso3: null, sortOrder: 30, docName: "Tea exporter registration", authority: "Tea Board India", link: "https://www.teaboard.gov.in", notes: "Tea exporters must be registered with the Tea Board." },
  ...every(["0901", "210111"], { countryIso3: null, sortOrder: 30, docName: "Coffee exporter registration", authority: "Coffee Board of India", link: "https://coffeeboard.gov.in",
    notes: "Coffee exporters must be registered with the Coffee Board; it also issues the ICO certificate of origin." }),
  ...every(["0303", "0306"], { countryIso3: null, sortOrder: 30, docName: "Registration as seafood exporter", authority: "MPEDA", link: "https://mpeda.gov.in",
    notes: "Seafood exporters and their processing plants must be registered with MPEDA." }),
  { hsPrefix: "0801", countryIso3: null, sortOrder: 30, docName: "RCMC from the Cashew Export Promotion Council (CEPCI)", authority: "CEPCI", link: "http://cashewindia.org",
    notes: "For cashew kernels and cashew nut shell products." },
  { hsPrefix: "2401", countryIso3: null, sortOrder: 30, docName: "Tobacco exporter registration", authority: "Tobacco Board", link: "https://tobaccoboard.in",
    notes: "Exporters of unmanufactured tobacco must be registered with the Tobacco Board." },

  // ── Food safety and plant/animal health ─────────────────────────────────────
  ...every(FOOD, { countryIso3: null, sortOrder: 40, docName: "FSSAI central licence", authority: "FSSAI (FoSCoS portal)", link: "https://foscos.fssai.gov.in",
    notes: "Food exporters need a central FSSAI licence." }),
  ...every(PLANT, { countryIso3: null, sortOrder: 50, docName: "Phytosanitary certificate", authority: "Directorate of Plant Protection, Quarantine & Storage (PQMS portal)", link: "https://pqms.cgg.gov.in",
    notes: "Most importing countries require one for fresh and dried plant products. Apply before shipment; the consignment may be inspected and fumigated." }),
  ...every(["0202", "0303", "0306", "0407", "0409"], { countryIso3: null, sortOrder: 55, docName: "Health certificate", authority: "Export Inspection Council (EIC) or the body the importing country names", link: "https://eicindia.gov.in",
    notes: "Animal products usually need an official health certificate, and some markets (e.g. the EU) only accept plants approved by EIC. Check which body your destination recognises." }),

  // ── Destination-specific ────────────────────────────────────────────────────
  ...every(FOOD, { countryIso3: "USA", sortOrder: 80, docName: "US FDA food facility registration and prior notice", authority: "US Food and Drug Administration", link: "https://www.fda.gov/food",
    notes: "Facilities that make, pack or hold food for the US must be registered with the FDA, and each shipment needs prior notice before it arrives." }),
  ...AGREEMENTS.flatMap((a) => a.members.map((iso3): ComplianceSeed => ({
    hsPrefix: "", countryIso3: iso3, sortOrder: 61, docName: `Preferential certificate of origin (${a.name})`, authority: "DGFT certificate of origin module / designated agencies", link: DGFT,
    notes: "Lets the buyer claim the lower duty under this agreement, if your product meets its rules of origin. Check the agreement's tariff schedule for your HS code.",
  }))),
];

/** Rows that apply to a product page (HS4 or HS6) and destination, most general first. */
export function matchCompliance<T extends { hsPrefix: string; countryIso3: string | null; sortOrder: number; docName: string }>(
  rows: T[], hs: string, iso3: string | null,
): T[] {
  return rows
    .filter((r) => (r.hsPrefix === "" || hs.startsWith(r.hsPrefix) || (hs.length >= 4 && hs.length < r.hsPrefix.length && r.hsPrefix.startsWith(hs)))
      && (r.countryIso3 === null || r.countryIso3 === iso3))
    // An HS4 page can match several HS6 rows with the same document: show it once.
    .filter((r, i, all) => all.findIndex((x) => x.docName === r.docName && x.countryIso3 === r.countryIso3) === i)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.docName.localeCompare(b.docName));
}
