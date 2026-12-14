import { notFound } from "next/navigation";

/** Any path no other route matches: render the localized 404 inside the app shell. */
export default function CatchAll() {
  notFound();
}
