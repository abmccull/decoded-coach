import { gradeAppointmentMock } from "./mock-grader.mjs";
import { gradeAppointmentOpenAi, gradeAppointmentOpenRouter } from "./llm-grader.mjs";

const SUPPORTED_PROVIDERS = new Set(["mock", "heuristic", "openai", "openrouter"]);

export async function gradeAppointment(appointment, { provider = "mock", companyContext }) {
  if (!SUPPORTED_PROVIDERS.has(provider)) {
    throw new Error(`Unsupported weekly-review grader provider: ${provider}`);
  }

  switch (provider) {
    case "mock":
    case "heuristic":
      return gradeAppointmentMock(appointment, companyContext);
    case "openai":
      return gradeAppointmentOpenAi(appointment, companyContext);
    case "openrouter":
      return gradeAppointmentOpenRouter(appointment, companyContext);
    default: {
      const exhaustive = provider;
      throw new Error(`Unhandled weekly-review grader provider: ${exhaustive}`);
    }
  }
}
