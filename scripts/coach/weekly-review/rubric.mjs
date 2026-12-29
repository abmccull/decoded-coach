export const IN_HOME_RUBRIC_KEYS = [
  "rapport",
  "needs_discovery",
  "product_education",
  "measure_quote_walkthrough",
  "objection_handling",
  "close_next_step"
];

export const IN_HOME_RUBRIC_LABELS = {
  rapport: "Rapport",
  needs_discovery: "Needs discovery",
  product_education: "Product education",
  measure_quote_walkthrough: "Measure / quote walkthrough",
  objection_handling: "Objection handling",
  close_next_step: "Close / next step"
};

export const IN_HOME_SELLING_SEQUENCE = [
  "needs_discovery",
  "product_education",
  "measure_quote_walkthrough",
  "objection_handling",
  "close_next_step",
  "rapport"
];

export const IN_HOME_THEMES = {
  rapport: "Open the in-home visit with a warmer, more personal connection before walking rooms.",
  needs_discovery: "Diagnose rooms, lifestyle, timeline, and decision process before presenting product.",
  product_education: "Teach only the flooring options that match the diagnosed rooms and lifestyle.",
  measure_quote_walkthrough: "Walk the homeowner through measurements, scope, and quote line items in the home.",
  objection_handling: "Acknowledge the concern, isolate it, and answer with a specific next step.",
  close_next_step: "Ask for a dated install, deposit, or follow-up decision before leaving the home."
};

export const IN_HOME_NEXT_BEHAVIORS = {
  rapport: "Use the homeowner's name, notice one detail about the home, and confirm who will live with the new floors before measuring.",
  needs_discovery: "Ask which rooms fail today, who uses them, pets or moisture issues, timeline, budget range, and who decides before showing samples.",
  product_education: "Name the diagnosed need first, then show one or two matching products and confirm the homeowner sees the fit.",
  measure_quote_walkthrough: "Measure in front of the homeowner, narrate square footage and transitions, then walk each quote line before discussing price.",
  objection_handling: "Repeat the objection in the homeowner's words, ask what would need to be true to move forward, then answer that specific concern.",
  close_next_step: "End with a direct ask: hold an install date, take a deposit, or book the decision-maker follow-up before leaving."
};

export const IN_HOME_DRILLS = {
  rapport: "Roleplay the first three minutes of an in-home visit: greet by name, comment on one home detail, and confirm household users before any product talk.",
  needs_discovery: "Practice a six-question discovery loop in an empty room: current floor problem, who uses the room, pets/moisture, timeline, budget, and decision makers.",
  product_education: "Pick one diagnosed need, then explain only two matching products and stop to ask which one fits the household better.",
  measure_quote_walkthrough: "Walk a sample measurement and quote: say the square footage, transitions, prep, and each line item out loud before giving a total.",
  objection_handling: "Roleplay 'we need to think about it' and 'another bid is cheaper' using acknowledge, isolate, and a dated next step.",
  close_next_step: "Practice leaving with a calendar ask: 'If the numbers work, can we hold Thursday install or a Friday follow-up with both decision makers?'"
};

export function isInHomeRubricKey(value) {
  return IN_HOME_RUBRIC_KEYS.includes(value);
}

export function labelForDimension(key) {
  return IN_HOME_RUBRIC_LABELS[key] || key;
}
