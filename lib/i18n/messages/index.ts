import type { Locale } from "../config";
import en, { type Messages } from "./en";
import hi from "./hi";
import mr from "./mr";
import gu from "./gu";
import ta from "./ta";
import te from "./te";

export type { Messages };
/** Server-side only: the client receives just its own language's messages through I18nProvider. */
export const MESSAGES: Record<Locale, Messages> = { en, hi, mr, gu, ta, te };
