import fs from "node:fs";
import path from "node:path";
import { ROOT, readJson } from "../shared.mjs";

export const PLANK_AND_GO_PROFILE_PATH = path.join("config", "companies", "plank-and-go.json");

export const FALLBACK_PLANK_AND_GO_CONTEXT = {
  id: "plank-and-go",
  companyName: "Plank & Go",
  source: "fallback",
  profilePath: PLANK_AND_GO_PROFILE_PATH,
  profilePresent: false,
  salesMotion: {
    primaryChannel: "In-home flooring consultations in Utah",
    leadSource: "Homeowner appointments for measure, product selection, and quote",
    targetClosePattern: "Diagnose rooms and lifestyle in the home, educate on matching product, walk the measure and quote, handle objections, and leave with a dated next step."
  },
  offers: [
    "Luxury vinyl plank and waterproof rigid-core floors",
    "Hardwood and engineered hardwood",
    "Carpet for bedrooms and stairs",
    "Measure, quote, and professional installation"
  ],
  discoveryFocus: [
    "Which rooms are failing today",
    "Household use, pets, kids, and moisture",
    "Timeline, budget range, and decision makers",
    "Current floor type and subfloor concerns"
  ],
  objections: [
    "Price or another bid is cheaper",
    "Need to talk to a spouse or partner",
    "Need more time to think",
    "Concern about install disruption or timeline"
  ]
};

function asStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        return item.name || item.objection || item.claim || item.oneLiner || "";
      }
      return "";
    })
    .filter(Boolean);
}

export function loadCompanyContext({ root = ROOT, profilePath = PLANK_AND_GO_PROFILE_PATH } = {}) {
  const absolutePath = path.isAbsolute(profilePath) ? profilePath : path.join(root, profilePath);
  if (!fs.existsSync(absolutePath)) {
    return { ...FALLBACK_PLANK_AND_GO_CONTEXT };
  }

  const profile = readJson(absolutePath, null);
  if (!profile || typeof profile !== "object") {
    return { ...FALLBACK_PLANK_AND_GO_CONTEXT };
  }

  return {
    id: profile.id || "plank-and-go",
    companyName: profile.companyName || "Plank & Go",
    source: "profile",
    profilePath: path.relative(root, absolutePath) || PLANK_AND_GO_PROFILE_PATH,
    profilePresent: true,
    salesMotion: {
      primaryChannel: profile.salesMotion?.primaryChannel || FALLBACK_PLANK_AND_GO_CONTEXT.salesMotion.primaryChannel,
      leadSource: profile.salesMotion?.leadSource || FALLBACK_PLANK_AND_GO_CONTEXT.salesMotion.leadSource,
      targetClosePattern:
        profile.salesMotion?.targetClosePattern || FALLBACK_PLANK_AND_GO_CONTEXT.salesMotion.targetClosePattern
    },
    offers: asStringArray(profile.offers).length ? asStringArray(profile.offers) : FALLBACK_PLANK_AND_GO_CONTEXT.offers,
    discoveryFocus: asStringArray(profile.qualification?.discoveryQuestions).length
      ? asStringArray(profile.qualification.discoveryQuestions)
      : FALLBACK_PLANK_AND_GO_CONTEXT.discoveryFocus,
    objections: asStringArray(profile.objections).length
      ? asStringArray(profile.objections)
      : FALLBACK_PLANK_AND_GO_CONTEXT.objections,
    profile
  };
}
